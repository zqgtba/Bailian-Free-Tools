import test from 'node:test';
import assert from 'node:assert/strict';
import {pool,route,models,endpoint,requestBody} from '../src/router.mjs';
const now=Date.parse('2026-12-19T15:59:59Z');
const [a,b,c,d]=models;
const row=(id,date='2027-01-11',amount='1M',on='已开启')=>[id,'大语言模型',amount,'1M',date,'active',on];
function sample(){return {time:'2026-12-19 23:59:59',rows:[row(a),row(b,'2027-01-11','900K'),row(c,'2027-02-01'),row(d,'2026-12-18'),row(models[4],undefined,'0'),row(models[5],undefined,'1M','已关闭'),row('not-supported')]} }
const state=()=>({now,snapshot:sample(),blocked:new Set()});
const err=(status,code)=>new Response(JSON.stringify({error:{code}}),{status});
const exhausted=()=>err(403,'AllocationQuota.FreeTierOnly');
const req={messages:[{role:'user',content:'test'}],stream:true};
test('preset and endpoint',()=>{assert.equal(models.length,18);assert.equal(endpoint,'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions')});
test('expiry, quota, then preference and conversation affinity',()=>{
 const s=sample();assert.deepEqual(pool(s,{now}),[b,a,c]);assert.deepEqual(pool(s,{now,sticky:c}),[c,b,a]);assert.deepEqual(pool(s,{now,mode:a}),[a,b,c]);
});
test('fail closed on stale, future, seed and missing snapshots',()=>{for(const s of [null,{...sample(),seed:true},{...sample(),time:'2020-01-01 12:00:00'},{...sample(),time:'2035-09-01 09:00:00'}])assert.deepEqual(pool(s,{now}),[])});
test('Beijing midnight',()=>{const s=sample();s.rows=[row(a,'2026-12-19')];assert.deepEqual(pool(s,{now}),[a]);assert.deepEqual(pool(s,{now:now+1000}),[])});
test('free-only explicit failure, once per id and no paid fallback',async()=>{
 let s=state(),ids=[];
 await assert.rejects(route(s,req,x=>{ids.push(x.model);return exhausted()},()=>{}),/未转为付费/);
 assert.deepEqual(ids,[b,a,c]);assert.equal(s.blocked.size,3);
});
test('auth, permission, limit, timeout and server errors do not trigger switching',async()=>{
 for(const status of [401,403,429,500,504]){
  let n=0;await assert.rejects(route(state(),req,()=>{n++;return err(status,'Denied')},()=>{}));assert.equal(n,1);
 }
});
test('a disconnect after a successful header never replays',async()=>{
 let n=0;let response=await route(state(),req,()=>{n++;return new Response(new ReadableStream({start(c){c.error(Error('disconnected'))}}))},()=>{});
 await assert.rejects(response.text());assert.equal(n,1)
});
test('no provider add-ons',()=>{assert.equal(requestBody({...req,enable_search:true},a).enable_search,undefined);assert.throws(()=>requestBody({...req,tools:[{type:'web_search'}]},a))});

test('no candidate means zero provider calls',async()=>{
 for(const snapshot of [null,{...sample(),rows:[]},{...sample(),rows:[row(a,'month'),row(a,'2099-02-31'),row(b,'forever'),row(c,'2099-01-01','0')]}]){
  let calls=0;
  await assert.rejects(route({...state(),snapshot},req,()=>{calls++},()=>{}),/没有可用/);
  assert.equal(calls,0);
 }
});
test('strategy breaks same-date ties only',()=>{
 const ids=['kimi-k2.7-code','qwen3.8-flash','qwen3.8-max'];
 const snapshot={...sample(),rows:ids.map(x=>row(x))};
 for(const [i,mode] of ['code','fast','deep'].entries())assert.equal(pool(snapshot,{now,mode})[0],ids[i]);
 snapshot.rows.push(row(a,'2026-12-20'));
 assert.equal(pool(snapshot,{now,mode:'code'})[0],a);
});
test('keep tool results unchanged when switching',async()=>{
 const messages=[{role:'tool',tool_call_id:'demo',content:'done'}];
 const calls=[];
 await route(state(),{messages},body=>{
  calls.push(structuredClone(body.messages));
  return calls.length===1?exhausted():new Response('ok');
 },()=>{});
 assert.deepEqual(calls,[messages,messages]);
});

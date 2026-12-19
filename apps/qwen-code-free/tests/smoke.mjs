import {start} from '../src/bridge.mjs';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const folder=fs.mkdtempSync(path.join(process.cwd(),'check-'));process.env.LOCALAPPDATA=folder;
process.env.HOME=process.env.USERPROFILE=folder;
process.on('exit',()=>fs.rmSync(folder,{recursive:true,force:true,maxRetries:4}));
const session=randomUUID(),ids=['qwen3.7-plus','qwen3.8-max','qwen3.6-plus'];let calls=0,turn=0,answered=0,received='',events=[];
const server=createServer(async(req,res)=>{
 let buf='';for await(const chunk of req)buf+=chunk;
 const {model,messages,tools,stream}=JSON.parse(buf);
 calls++;assert(stream);if(calls===3||calls===4)assert(messages.some(m=>m.role==='tool'));
 if(calls===1||calls===3){assert.equal(model,ids[calls===1?0:1]);res.writeHead(403);res.end(JSON.stringify({error:{code:'AllocationQuota.FreeTierOnly'}}));return}
 assert.equal(model,ids[calls===2?1:2]);
 if(turn===1)assert(messages.some(m=>JSON.stringify(m).includes('first-test')));
 res.writeHead(200,{'Content-Type':'text/event-stream'});
 const send=(delta,finish_reason=null)=>res.write('data: '+JSON.stringify({id:'chatcmpl-test',object:'chat.completion.chunk',created:1730000000,model,choices:[{index:0,delta,finish_reason}]})+'\n\n');
 send({role:'assistant',content:''});
 if(calls===2){
 const tool=tools.find(t=>/edit/.test(t.function.name));if(!tool)throw Error('no edit');
 send({tool_calls:[{index:0,id:'call_abc',type:'function',function:{name:tool.function.name,arguments:JSON.stringify({file_path:path.join(folder,'hello.txt'),old_string:'',new_string:'verified'})}}]});
 send({},'tool_calls');
 }else{send({content:'answer'+turn});send({},'stop')}
 res.end('data: [DONE]\n\n');
});
server.listen(0,'127.0.0.1',()=>{
 const handle=start(m=>{
 console.log(m.kind);events.push(m.kind);
 if(m.kind==='ready'){
  handle({kind:'config',key:'sk-test-fake',snapshot:{time:new Date(Date.now()+28800000).toISOString().slice(0,19).replace('T',' '),rows:ids.map((id,i)=>[id,'大语言模型','1M','1M','2099-01-0'+(1+i),'active','已开启'])}});
  handle({kind:'send',session,folder,text:'first-test',mode:'auto'});
 }
 if(m.kind==='ask'){assert.equal(m.name,'edit');answered++;setTimeout(()=>handle({kind:'answer',id:m.id,allow:true}),5)}
 if(m.kind==='delta')received+=m.text;
 if(m.kind==='error')process.exit(1);
 if(m.kind==='done'){
 assert.equal(received,'answer'+turn);received='';
 if(turn===0){turn++;setTimeout(()=>handle({kind:'send',session,folder,resume:true,text:'second-test',mode:'auto'}),180)}
 else{assert.equal(answered,1);assert.equal(fs.readFileSync(path.join(folder,'hello.txt'),'utf8'),'verified');assert.equal(calls,5);assert.equal(events.filter(x=>x==='switch').length,2);console.log('PASS');process.exit(0)}
 }
 },'http://127.0.0.1:'+server.address().port+'/v1/chat/completions');
});
setTimeout(()=>{console.error('timeout');process.exit(2)},55000)



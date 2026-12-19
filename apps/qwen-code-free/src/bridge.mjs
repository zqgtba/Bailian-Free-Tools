import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {createInterface} from 'node:readline';
import {join,resolve} from 'node:path';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {pathToFileURL} from 'node:url';
import {query,preset} from '../sdk.mjs';
import {pool,route,endpoint,models} from './router.mjs';
export function start(notify,remote=endpoint){
 let key='',active=null,session='',token='',pending=new Map();
 const state={snapshot:null,sticky:'',blocked:new Set(),mode:'auto'};
 const server=http.createServer(async(req,res)=>{
  if(!active||!token||active.failure||active.cancelled||req.headers.authorization!=='Bearer '+token||req.method!=='POST'||req.url!=='/v1/chat/completions'){
   res.writeHead(403);res.end();return;
  }
  const run=active;
  const c=new AbortController();
  res.on('close',()=>c.abort());
  try{
   const chunks=[];let size=0;
   for await(const part of req){size+=part.length;if(size>33554432)throw Error('请求超过 32 MB');chunks.push(part)}
   const input=JSON.parse(Buffer.concat(chunks).toString());
   const response=await route(state,input,body=>{
    if(run!==active||run.cancelled||c.signal.aborted)throw Error('任务已取消');
    return fetch(remote,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},redirect:'error',body:JSON.stringify(body),signal:AbortSignal.any([c.signal,run.abort.signal,AbortSignal.timeout(600000)])});
   },notify);
   res.writeHead(200,{'Content-Type':response.headers.get('content-type')||'text/event-stream','Cache-Control':'no-store'});
   await pipeline(Readable.fromWeb(response.body),res);
  }catch(err){
   if(!run.cancelled&&!res.destroyed){
    let message=err.message==='fetch failed'?'无法连接北京百炼，请检查网络':String(err.message).slice(0,260);
    run.failure=message;
    if(!res.headersSent){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:{message,code:'free_guard',type:'invalid_request_error'}}))}
    else res.destroy();
   }
  }
 });
 server.listen(0,'127.0.0.1',()=>notify({kind:'ready',models}));
 const approval=(name,input,{signal})=>new Promise(resolve=>{
  const id=randomUUID();
  const finish=allow=>{
   if(!pending.delete(id))return;
   clearTimeout(timer);
   resolve(allow?{behavior:'allow',updatedInput:input}:{behavior:'deny',message:'本次工具调用未获批准。'});
   notify({kind:'dismiss',id})
  };
  const timer=setTimeout(()=>finish(false),295000);pending.set(id,finish);
  signal.addEventListener('abort',()=>finish(false),{once:true});
  notify({kind:'ask',id,name,input});
 });
 async function turn(m){
  if(active)return;
  const run={abort:new AbortController(),failure:'',cancelled:false};
  active=run;
  try{
   if(!key||preset.validateApiKey(key))throw Error('请设置北京地域普通百炼 API Key');
   if(m.session!==session||state.mode!==m.mode)state.sticky='';
   session=m.session;state.mode=m.mode;
   const id=pool(state.snapshot,state)[0];
   if(!id)throw Error('未找到符合条件的免费模型，请先同步额度并检查用完即停开关。');
   token=randomUUID();
   const home=join(process.env.LOCALAPPDATA,'QwenCodeFree','qwen');
   const cli=join(import.meta.dirname,'..','engine','cli.js');
   const opts={pathToQwenExecutable:cli,cwd:m.folder,model:id,authType:'openai',
    env:{OPENAI_API_KEY:token,FREE_ENDPOINT:'http://127.0.0.1:'+server.address().port+'/v1',QWEN_HOME:home,QWEN_RUNTIME_DIR:join(home,'run')},
    includePartialMessages:true,permissionMode:'default',canUseTool:approval,
    timeout:{canUseTool:300000},abortController:run.abort,
    ...(m.resume?{resume:m.session}:{sessionId:m.session})};
   const stream=query({prompt:m.text,options:opts});run.stream=stream;
   let ended=false,part='',hadText=false;
   for await(const e of stream){
    if(run.cancelled)break;
    if(e.type==='stream_event'&&e.event?.delta?.type==='text_delta'){
      const s=e.event.delta.text;part+=s;hadText=true;notify({kind:'delta',text:s});
    }
    if(e.type==='assistant'){
     for(const b of e.message.content){
      if(b.type==='text'&&b.text&&!part){hadText=true;notify({kind:'delta',text:b.text})}
      if(b.type==='tool_use')notify({kind:'tool',name:b.name,detail:JSON.stringify(b.input).slice(0,1800)});
     }part='';
    }
    if(e.type==='result'){
      if(e.is_error||run.failure)throw Error(run.failure||e.error?.message||e.result||'任务未完成');
      if(!hadText&&e.result)notify({kind:'delta',text:e.result});
      ended=true;notify({kind:'usage',usage:e.usage||{},id:state.sticky});break;
    }
   }
   if(!ended&&!run.cancelled)throw Error(run.failure||'引擎提前退出，检查工作目录与会话状态');
  }catch(err){
   if(!run.cancelled)notify({kind:'error',text:String(run.failure||err.message).replaceAll(key||'unused','***').replaceAll(token||'unused','***').slice(0,650)});
  }finally{
   for(const done of pending.values())done(false);
   await run.stream?.close().catch(()=>{});
   active=null;token='';notify({kind:'done',cancelled:run.cancelled});
  }
 }
 return msg=>{
   if(msg.kind==='config'){key=msg.key||'';state.snapshot=msg.snapshot;for(const id of msg.blocked||[])state.blocked.add(id)}
   if(msg.kind==='snapshot')state.snapshot=msg.snapshot;
   if(msg.kind==='send')void turn(msg);
   if(msg.kind==='answer')pending.get(msg.id)?.(msg.allow===true);
   if(msg.kind==='stop'&&active){active.cancelled=true;active.abort.abort();void active.stream?.close().catch(()=>{})}
   if(msg.kind==='exit'){active?.abort.abort();server.close();setTimeout(()=>process.exit(),500)}
 }
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const handle=start(m=>process.stdout.write(JSON.stringify(m)+'\n'));
 const io=createInterface({input:process.stdin});
 io.on('line',line=>{try{handle(JSON.parse(line.replace(/^\uFEFF/,'')))}catch{process.exit(2)}});
 io.on('close',()=>handle({kind:'exit'}));
}

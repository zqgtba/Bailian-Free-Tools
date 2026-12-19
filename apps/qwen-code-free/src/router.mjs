import {preset} from '../sdk.mjs';
export const endpoint=preset.baseUrl.find(x=>x.id==='cn-beijing').url+'/chat/completions';
export const models=preset.models.map(x=>x.id);
const day=t=>new Date(t+28800000).toISOString().slice(0,10);
export function amount(s){
 const m=/^(\d+(?:\.\d+)?)(K|M|B|万|亿)?$/i.exec(s);
 return m?+m[1]*({K:1e3,M:1e6,B:1e9,万:1e4,亿:1e8}[m[2]?.toUpperCase()]||1):0;
}
export function pool(snapshot,{mode='auto',sticky='',blocked=new Set(),now=Date.now()}={}){
 const stamp=Date.parse(snapshot?.time?.replace(' ','T')+'+08:00');
 if(!Number.isFinite(stamp)||!Array.isArray(snapshot.rows)||snapshot.seed||stamp>now+30000||now-stamp>600000) return [];
 const eligible=snapshot.rows.filter(([id,t,a,b,d,g,on])=>models.includes(id)&&g==='active'&&on==='已开启'&&amount(a)>0&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)&&d>=day(now)&&!blocked.has(id));
 const rank=id=>mode===id?-1:mode==='code'?(/code/.test(id)?0:/deepseek|qwen3.8-max/.test(id)?1:2):mode==='fast'?(/flash/.test(id)?0:1):mode==='deep'?(/-max|deepseek-v4-pro|glm-5.3|kimi-k3/.test(id)?0:1):0;
 return eligible.sort((a,b)=>Number(b[0]===sticky)-Number(a[0]===sticky)||
   (mode===b[0]?1:mode===a[0]?-1:0)||a[4].localeCompare(b[4])||rank(a[0])-rank(b[0])||amount(a[2])-amount(b[2])||models.indexOf(a[0])-models.indexOf(b[0])).map(r=>r[0]);
}
export function exhausted(status,body){
 if(status!==403)return false;
 const code=body?.error?.code||body?.code||body?.Code;
 return /^AllocationQuota\.FreeTierOnly\.?$/i.test(code);
}
export function requestBody(input,id){
 const out={model:id};
 for(const k of ['messages','tools','tool_choice','stream','stop','temperature','top_p','max_tokens','max_completion_tokens','response_format','stream_options'])if(input[k]!=null)out[k]=input[k];
 if(out.stream)out.stream_options={include_usage:true};
 if(out.tools?.some(t=>t.type!=='function'))throw Error('只支持本地函数工具');
 if(!Array.isArray(out.messages))throw Error('无效的消息列表');
 return out;
}
export async function route(state,input,request,notify){
 const attempted=new Set();
 while(true){
  const available=pool(state.snapshot,state).filter(x=>!attempted.has(x));
  if(!available.length)throw Error('没有可用的免费模型，或额度数据已过期。请刷新额度并检查「用完即停」。未转为付费。');
  const id=available[0]; attempted.add(id);
  notify({kind:'model',id});
  const result=await request(requestBody(input,id));
  if(result.ok){state.sticky=id;return result;}
  const error=await result.json().catch(()=>null);
  if(exhausted(result.status,error)){
   state.blocked.add(id);state.sticky='';
   notify({kind:'switch',id});continue;
  }
  const code=String(error?.error?.code||error?.code||'').replace(/[^a-z0-9._-]/ig,'').slice(0,80);
  throw Error('百炼 '+result.status+' '+code+' · '+(result.status===401?'请检查北京地域普通 API Key':result.status===429?'请求限流，请稍后再试':'请核对模型权限和当前请求参数'));
 }
}

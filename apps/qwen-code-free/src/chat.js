const app=(kind,props={})=>send('app:'+JSON.stringify({kind,...props}));
let chats=[],active=null,running=false,hasKey=false,catalog=[],blocked=[],dir='',pending=[],chunk=null,timer=0,init=false,notified=false;
function note(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,4800)}
function save(){if(init)app('save',{data:{dir,chats:chats.filter(x=>x.entries.length).slice(0,100)}})}
function tab(meter){
 $('meter').hidden=!meter;$('chat').hidden=meter;$('meterTab').classList.toggle('selected',meter);$('chatTab').classList.toggle('selected',!meter)
}
function statusView(){
 const candidates=items.filter(r=>catalog.includes(r.id)&&!r.old&&r.stop==='已开启'&&num(r.a)>0&&!blocked.includes(r.id));
 const total=candidates.reduce((s,r)=>s+num(r.a),0);
 $('poolInfo').textContent=(msg.state==='ok'?'可用':'上次记录')+' · '+candidates.length+' / '+catalog.length+' 个模型\n约 '+(total/1e4).toFixed(1)+' 万 Token';
 $('poolInfo').title=candidates.map(r=>r.id+'　'+r.a+'　'+r.date).join('\n');
 for(const o of $('policy').options)if(catalog.includes(o.value)){
 const a=candidates.find(r=>r.id===o.value);o.textContent=o.value+' · '+(a?a.a:'不可用')}
 $('api').textContent=hasKey?'密钥已保存':'配置密钥';$('go').textContent=running?'停止':!hasKey?'配置密钥':'发送 ↑';
 $('go').classList.toggle('stop',running);$('waiting').hidden=!running;
 for(const id of ['new','project','file','api','policy','remove'])$(id).disabled=running;
}
function uuid(){
 const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
 return Array.from(b,(v,i)=>([4,6,8,10].includes(i)?'-':'')+v.toString(16).padStart(2,'0')).join('')
}
function fresh(){
 return {id:uuid(),folder:dir,title:'新会话',policy:active?.policy||'auto',entries:[],resume:false,model:''}
}
function sidebar(){
 $('recent').replaceChildren();for(const c of chats){
 let b=document.createElement('button');b.textContent=c.title;b.title=c.folder;b.className=c===active?'current':'';
 b.onclick=()=>{if(!running)choose(c)};$('recent').append(b)}
 $('title').textContent=active.title;$('folder').textContent=active.folder;$('folder').title=active.folder;
 $('model').textContent=active.model||'';$('remove').hidden=!active.entries.length;
}
function choose(c){
 active=c;dir=c.folder;chunk=null;$('messages').replaceChildren();$('prompt').value='';
 $('usage').textContent='';$('policy').value=c.policy;$('welcome').hidden=!!c.entries.length;
 for(const e of c.entries)render(e,false);sidebar();bottom();statusView()
}
function bottom(){$('flow').scrollTop=$('flow').scrollHeight}
function markdown(s){return DOMPurify.sanitize(marked.parse(s,{gfm:true,breaks:true}),{ALLOWED_TAGS:['p','br','code','pre','strong','em','ul','ol','li','blockquote','h1','h2','h3','h4','h5','h6','hr','table','thead','tbody','th','td','tr','del','s','b','i'],ALLOWED_ATTR:[],ALLOW_DATA_ATTR:false})}
function render(e,scroll=true){
 let n=document.createElement('div');n.className=e.type;
 if(e.type==='answer')n.innerHTML=markdown(e.text);
 else if(e.type==='trace'){let d=document.createElement('details'),h=document.createElement('summary'),p=document.createElement('pre');h.textContent='工具 · '+e.name;p.textContent=e.text;d.append(h,p);n.append(d)}
 else n.textContent=e.text;
 $('messages').append(n);if(scroll)bottom();return n;
}
function add(type,text,name){
 chunk=null;const entry={type,text,name};active.entries.push(entry);return render(entry);
}
function delta(s){
 const el=$('flow'),atEnd=el.scrollHeight-el.scrollTop-el.clientHeight<95;
 if(!chunk){const n=add('answer','');chunk={node:n,data:active.entries.at(-1)}}
 const c=chunk;c.data.text+=s;
 if(!c.pending){c.pending=true;setTimeout(()=>{c.pending=false;c.node.innerHTML=markdown(c.data.text);if(atEnd)bottom()},70)}
}
function authorize(){
 const d=$('permission');if(d.open)d.close();if(!pending.length)return;
 const p=pending[0];$('op').textContent=p.name+'　·　'+active.folder;$('args').textContent=JSON.stringify(p.input,null,2);d.showModal();$('deny').focus()
}
function answer(allow){const p=pending.shift();if(p)app('answer',{id:p.id,allow});authorize()}
function agentMessage(m){
 switch(m.kind){
 case 'init':init=true;dir=m.data?.dir||m.folder;chats=m.data?.chats||[];choose(chats[0]||fresh());break;
 case 'ready':catalog=m.models;for(const id of catalog)$('policy').add(new Option(id,id));$('policy').value=active?.policy||'auto';break;
 case 'key':hasKey=m.exists;blocked=m.blocked;break;
 case 'folder':dir=m.folder;choose(fresh());save();break;
 case 'files':$('prompt').value+=m.files.map(s=>' "' +s+'" ').join(' ');$('prompt').focus();break;
 case 'model':if(active.model!==m.id){active.model=m.id;$('model').textContent=m.id;add('meta','使用 '+m.id)}$('waiting').textContent=m.id+' 正在处理…';break;
 case 'switch':blocked.push(m.id);add('warnmsg',m.id+' 的免费额度已用尽，正在切换。');break;
 case 'tool':add('trace',m.detail,m.name);break;
 case 'ask':pending.push(m);authorize();break;
 case 'dismiss':pending=pending.filter(p=>p.id!==m.id);authorize();break;
 case 'delta':delta(m.text);return;
 case 'usage':active.resume=true;$('usage').textContent='本轮 '+((m.usage.input_tokens||0)+(m.usage.output_tokens||0)).toLocaleString()+' Token';break;
 case 'notice':note(m.text);break;
 case 'error':add('warnmsg',m.text);break;
 case 'done':if(m.cancelled)add('meta','已停止');pending=[];authorize();running=false;chunk=null;save();break;
 }
 statusView()
}
function submit(){
 if(running){app('stop');$('waiting').textContent='正在停止…';return}
 if(!hasKey){app('key');return}
 const text=$('prompt').value.trim();if(!text||!active)return;
 if(!active.entries.length)active.title=text.slice(0,40);
 if(!active.resume&&active.entries.length)active.id=uuid();
 active.policy=$('policy').value;chats=[active,...chats.filter(x=>x!==active)].slice(0,100);
 $('welcome').hidden=true;running=true;$('waiting').textContent='正在检查免费额度…';$('prompt').value='';
 add('user',text);sidebar();save();statusView();
 app('send',{folder:active.folder,session:active.id,text,mode:active.policy,resume:active.resume});
}
$('file').onclick=()=>app('file',{folder:dir});
$('go').onclick=submit;$('prompt').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey&&!running){e.preventDefault();submit()}};
$('chatTab').onclick=()=>tab(false);$('meterTab').onclick=()=>tab(true);
$('project').onclick=()=>app('folder',{folder:dir});$('api').onclick=()=>app('key');$('new').onclick=()=>{choose(fresh());$('prompt').focus()};
$('remove').onclick=()=>$('deleteDlg').showModal();$('keep').onclick=()=>$('deleteDlg').close();$('del').onclick=()=>{chats=chats.filter(c=>c!==active);choose(chats[0]||fresh());save();$('deleteDlg').close()};
$('deny').onclick=()=>answer(false);$('allow').onclick=()=>answer(true);$('permission').oncancel=e=>{e.preventDefault();answer(false)};
[...$('suggest').children].forEach((b,i)=>b.onclick=()=>{$('prompt').value=['请阅读当前目录，梳理项目结构、主要入口和运行方式。先只读，不修改任何文件。','请检查当前项目中的代码，按影响程度列出问题、对应文件和修复建议。先不要改动。','请帮我整理下面的研究思路，列出关键假设、验证实验和可能的反例。\n'][$('suggest').children.length?i:0];$('prompt').focus()});
send('ready')

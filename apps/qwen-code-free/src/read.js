(job=>{
 if(location.origin!=='https://bailian.console.aliyun.com'||location.pathname.replace(/\/$/,'')!=='/cn-beijing/costing-balance/free-quota')return null;
 const buttons=[...document.querySelectorAll('button')], tt=e=>e.innerText.replace(/\s/g,'');
 const cards=['有额度模型总数','额度用尽或过期模型'].map(label=>buttons.find(e=>tt(e).startsWith(label)&&/[\d,]+个$/.test(tt(e))));
 if(cards.some(e=>!e))return /您当前处于未登录状态/.test(document.body.innerText)?{login:true}:null;
 const totals=cards.map(e=>Number(tt(e).match(/([\d,]+)个$/)[1].replace(/,/g,'')));
 if(job.mode==='count')return {totals};
 const card=cards[job.group];
 if(job.mode==='switch'){card.click();return {totals}}
 const next=document.querySelector('li[title="下一页"]');
 if(job.mode==='next'){
   if(!next||next.getAttribute('aria-disabled')==='true'||next.className.includes('disabled'))return null;
   next.click();return {totals}
 }
 const pagination=[...document.querySelectorAll('li')].find(e=>/^共[\d,]+条$/.test(tt(e)));
 if(pagination && Number(tt(pagination).replace(/\D/g,''))!==totals[job.group])return null;
 const active=document.querySelector('li[class*="pagination-item-active"]');
 if(active && +tt(active)!==job.page)return null;
 if(document.querySelector('[class*="spin-spinning"]'))return null;
 const rows=[];
 for(const tr of document.querySelectorAll('tr')){
   const cells=Array.from(tr.cells,x=>x.innerText.trim());
   if(cells.length<4||!cells[0]||cells[0].replace(/\s/g,'')==='模型Code')continue;
   const q=cells[2].replace(/[,\s]/g,'').match(/剩(\d+(?:\.\d+)?[KMB万亿]?)\/共(\d+(?:\.\d+)?[KMB万亿]?)/i);
   if(!q)return null;
   const d=cells[3].match(/(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})/);
   const date=d?[d[1],d[2].padStart(2,'0'),d[3].padStart(2,'0')].join('-'):/每月/.test(cells[3])?'month':/长期/.test(cells[3])?'forever':'';
   if(!job.group&&!date)return null;
   rows.push([cells[0],cells[1],q[1],q[2],date,job.group?'old':'active',cells[4]||'']);
 }
 return {totals,rows}
})

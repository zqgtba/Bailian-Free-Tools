import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const js=read('../src/read.js');
const origin='https://bailian.console.aliyun.com',pathname='/cn-beijing/costing-balance/free-quota';
const text=innerText=>({innerText});
function page(quota='剩 1,200 / 共 2K',date='2099/2/3',url={origin,pathname}){
 const tr={cells:['demo','示例',quota,date,'已开启'].map(text)};
 const button=['有额度模型总数 1 个','额度用尽或过期模型 0 个'].map(text);
 const document={querySelector:()=>null,querySelectorAll:s=>({button,tr:[tr],li:[]})[s]};
 return runInNewContext(js,{location:url,document})({mode:'read',group:0,page:1});
}
test('same reader, exact official origin and path',()=>{
 assert.equal(js,read('../../qwen-code-free/src/read.js'));
 for(const url of [{origin:origin+'.invalid',pathname},{origin,pathname:'/'}])assert.equal(page('','',url),null);
});
test('dates, monthly and amount normalization',()=>{
 assert.deepEqual([...page().rows[0]],['demo','示例','1200','2K','2099-02-03','active','已开启']);
 assert.equal(page(undefined,'每月重置').rows[0][4],'month');
 assert.equal(page(undefined,'长期有效').rows[0][4],'forever');
});
test('unknown format fails closed',()=>{
 assert.equal(page('unknown'),null);assert.equal(page(undefined,'unknown'),null);
});

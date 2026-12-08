const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const RealDate=Date,FIX=RealDate.parse('2026-12-08T08:00:00Z');class Clock extends RealDate{constructor(...a){super(...(a.length?a:[FIX]));}static now(){return FIX;}}
async function scenario(failAbsence=false){let exports=[],uploads=[],logs=[],controls;const box={style:{},remove(){},textContent:''};
function row(r){return {querySelectorAll:()=>['',r.type,'Hiền',r.from,r.to,'15:00 08/12/2026'].map(textContent=>({textContent})),querySelector:()=>({getAttribute:()=>r.url})};}
function frame(){controls={'#btn-create-report':{click(){}},'input[name="report_type"][value="absent_request"]':{checked:false,click(){this.checked=true;}},'#report_from_date':{value:'',dispatchEvent(){}},'#report_to_date':{value:'',dispatchEvent(){}},'#report_status':{value:'',dispatchEvent(){}},'#report_school_ids':{options:[],dispatchEvent(){}},'#btn-submit-report':{disabled:false,click(){if(failAbsence)return;exports.push({type:'Báo cáo báo vắng',from:controls['#report_from_date'].value,to:controls['#report_to_date'].value,url:'https://bucket.s3.amazonaws.com/absence'+exports.length+'.xlsx'});}}};return {style:{},remove(){},contentDocument:{readyState:'complete',body:{textContent:failAbsence?'CSRF token mismatch.':''},querySelector:s=>controls[s]}};}
const context={Date:Clock,console,URL,URLSearchParams,Uint8Array,Blob,Set,Map,Promise,AbortSignal,Event:class{},window:{},location:{hostname:'hq.tomia.app',origin:'https://hq.tomia.app'},alert:m=>{throw Error(m)},confirm:()=>false,
 document:{querySelector:()=>({content:'synthetic-test-token'}),createElement:k=>k==='iframe'?frame():box,body:{appendChild(){}}},
 setTimeout(f,ms){if(ms<=300000)f();},DOMParser:class{parseFromString(s){const rows=JSON.parse(s);return{querySelector:k=>k==='table'?{}:null,querySelectorAll:()=>rows.map(row)}}},
 async fetch(url,options={}){url=String(url);if(url.includes('/export-history'))return{ok:true,text:async()=>JSON.stringify(exports)};
 if(url.includes('/sync-metrics'))return{ok:true,text:async()=>'{}'};
 if(url==='/campus/dashboard-all/export'){const p=new URLSearchParams(options.body);exports.push({type:'Báo cáo báo vắng',from:p.get('from_date'),to:p.get('to_date'),url:'https://bucket.s3.amazonaws.com/wrong-type.xlsx'});exports.push({type:'Báo cáo vận hành Dashboard',from:p.get('from_date'),to:p.get('to_date'),url:'https://bucket.s3.amazonaws.com/dashboard.xlsx'});return{ok:true,text:async()=>'{}'};}
 if(url.includes('wrong-type'))throw Error('Wrong export type selected');
 if(url.includes('bucket.s3.amazonaws.com')&&url.includes('.xlsx'))return{ok:true,blob:async()=>new Blob([new Uint8Array([80,75,3,4,1])])};
 if(url.includes('/storage/v1/object/')){uploads.push(url);return{ok:true};}
 if(url.includes('/rest/v1/stg_raw')){logs.push(JSON.parse(options.body));return{ok:true};}throw Error('Unexpected request '+url);}};
await vm.runInNewContext(fs.readFileSync(__dirname+'/../tomia-rolling-30d-v5.js','utf8'),context);
const absence=exports.filter(x=>x.type==='Báo cáo báo vắng'&&!x.url.includes('wrong-type'));
if(!failAbsence){assert.deepEqual(absence.map(r=>[r.from,r.to]),[['2026-10-01','2026-10-31'],['2026-11-01','2026-11-30'],['2026-12-01','2026-12-08']]);assert.equal(uploads.filter(s=>s.includes('tomia-absence/')).length,3);assert(logs.slice(0,3).every(r=>r.nguon==='tomia'&&r.du_lieu.loai==='Báo cáo báo vắng'));}else{assert.equal(absence.length,0);assert.match(box.textContent,/Chưa đủ/);}
assert(uploads.some(s=>s.includes('/tomia/09-11-2026_08-12-2026_')));assert.match(box.textContent,/chưa xác nhận nhập xong/);assert.equal(context.window.__nlbaTomiaFullSync,undefined);
}
(async()=>{await scenario();await scenario(true);console.log('PASS: three monthly absence exports via form UI, all schools/statuses, storage/log trigger, old dashboard 30d preserved, strict export type, CSRF error retains old absence while dashboard continues, honest pending-import status.');})().catch(e=>{console.error(e);process.exitCode=1;});

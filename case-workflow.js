/* Case roles and cleanup classification. Filters never grant authorization. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NLBACaseWorkflow=api;})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const GD='Giám đốc cơ sở',QLCM='Quản lý chuyên môn';
const key=r=>[r.campus_code,r.loai_ca,r.ma_ca,r.ngay_goc||''].map(x=>String(x||'')).join('|');
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().trim();
function defaultRole(r){const kind=normalize(r.case_category||r.nhom_luat);return ['an_toan','an toan','chuyen_mon','chuyen mon','safety','professional'].includes(kind)?QLCM:GD;}
function routeFor(r,routes){const all=(routes||[]).filter(x=>key(x)===key(r));if(!all.length)return null;return {...all[0],daily_override:all.some(x=>x.daily_override)};}
function role(r,routes){const o=routeFor(r,routes);return [GD,QLCM].includes(o?.role_override)?o.role_override:defaultRole(r);}
function openedOn(r){return /^\d{4}-\d{2}-\d{2}$/.test(r.ngay_goc||'')?r.ngay_goc:null;}
function isOld(r,config,routes){const day=openedOn(r);return !!config?.cutoff_date&&!!day&&day<config.cutoff_date&&!routeFor(r,routes)?.daily_override;}
function select(rows,{config,routes,view='daily',campuses=[],onlyMine=false,myRole='',myCampus=''}={}){
 if(onlyMine&&(!myRole||!myCampus))return [];
 return rows.filter(r=>((view==='cleanup')===isOld(r,config,routes))&&(!campuses.length||campuses.includes(r.campus_code))&&(!onlyMine||(r.campus_code===myCampus&&role(r,routes)===myRole)));
}
function totals(rows,config,routes){const out={};for(const r of rows){if(!isOld(r,config,routes))continue;const cp=r.campus_code;const a=out[cp]||(out[cp]={campus_code:cp,total:0,gd:0,qlcm:0,safety:0});a.total++;a[role(r,routes)===QLCM?'qlcm':'gd']++;if(r.nhom_luat==='an_toan')a.safety++;}return Object.values(out).sort((a,b)=>a.campus_code.localeCompare(b.campus_code));}
function vnDay(t){const d=new Date(t);return t&&Number.isFinite(+d)?new Date(+d+7*3600e3).toISOString().slice(0,10):null;}
function sourceState(action,receipt,batch,completion,today){
 if(!batch?.complete||vnDay(batch.captured_at)!==today||!receipt||receipt.batch_id!==batch.id||receipt.ma_ticket!==action.ma_ca||receipt.campus_code!==action.campus_code)return {status:'unconfirmed',label:'Chưa xác nhận'};
 const closed=['đã đóng','hoàn tất','đã hoàn tất','hoàn thành','đã hoàn thành','closed','resolved'].includes(String(receipt.source_status||'').trim().toLowerCase());
 if(closed&&(!/^\d{4}-\d{2}-\d{2}$/.test(receipt.source_closed_on||'')||receipt.source_closed_on>today))return {status:'unconfirmed',label:'Chưa xác nhận thời điểm đóng'};
 if(!closed&&!['yêu cầu mới','đang xử lý','mở lại','đã mở lại','new','open','in progress','reopened'].includes(String(receipt.source_status||'').trim().toLowerCase()))return {status:'unconfirmed',label:'Chưa xác nhận trạng thái nguồn'};
 if(action.trang_thai==='xong'&&!closed)return {status:'mismatch',label:'Chưa khớp nguồn'};
 if(closed&&action.trang_thai==='xong'&&completion?.action_id===action.id&&completion.ma_ticket===action.ma_ca)return {status:'auto_done',label:'Đã xong (tự động từ Tomia)',closedOn:receipt.source_closed_on,syncedAt:receipt.captured_at};
 return {status:closed?'closed':'open',label:closed?'Tomia đã đóng':'Tomia đang mở',closedOn:receipt.source_closed_on,syncedAt:receipt.captured_at};
}
return {GD,QLCM,key,defaultRole,role,openedOn,isOld,select,totals,vnDay,sourceState};
});

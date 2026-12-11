const assert=require('node:assert/strict');
const {save}=require('../absence-save.js');
function snapshot(){return {schema:'tomia_bao_vang_v1',from:'2026-12-01',through:'2026-12-11',month:'2026-12',exported_ui:'2026-12-11 11:00',schools:Array.from({length:15},(_,i)=>'s'+i),all_statuses:true,records:[{school:'s0',request_id:'1'}],total_records:1};}
function client({auth=true,old=null,corrupt=false}={}){let inserted,read=0;const api={writes:0,auth:{getUser:async()=>({data:{user:auth?{id:'test'}:null}})},from(){const q={select(){return q},eq(){return q},order(){return q},limit:async()=>({data:++read===1?(old?[{du_lieu:old}]:[]):[{id:1,du_lieu:corrupt?{}:inserted}]}),insert(row){api.writes++;inserted=structuredClone(row.du_lieu);return q},single:async()=>({data:{id:1}})};return q}};return api;}
(async()=>{
 const p=snapshot(),sb=client();assert.equal((await save(sb,p,p.from,p.through)).total,1);assert.equal(sb.writes,1);
 const invalid=snapshot();invalid.schools.pop();const c=client();await assert.rejects(save(c,invalid,invalid.from,invalid.through),/15/);assert.equal(c.writes,0);
 const noauth=client({auth:false});await assert.rejects(save(noauth,snapshot(),p.from,p.through),/đăng nhập/);assert.equal(noauth.writes,0);
 const stale=client({old:{through:'2026-12-12',exported_ui:'2026-12-12 08:00'}});await assert.rejects(save(stale,snapshot(),p.from,p.through),/mới hơn/);assert.equal(stale.writes,0);
 await assert.rejects(save(client({corrupt:true}),snapshot(),p.from,p.through),/chưa xác minh/);
 console.log('PASS: exact month, 15 schools, authenticated append, stale protection, full read-back verification.');
})();

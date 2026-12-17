const assert=require('node:assert/strict'),WF=require('../case-workflow');
const config={cutoff_date:'2026-12-17',cleanup_due:'2026-12-24'};
const old={campus_code:'LD',loai_ca:'campus',ma_ca:'TEST_1',nhom_luat:'an_toan',ngay_goc:'2026-05-07'};
const daily={...old,ma_ca:'TEST_2',ngay_goc:'2026-12-17'};
assert.equal(WF.defaultRole(old),WF.QLCM);
for(const kind of ['chuyen_mon','chăm sóc phụ huynh hiện hữu','vang_som','coc_cho','nghi_dai_ngay','lang_nghe_nghi_hoc','unknown']){
 assert.equal(WF.defaultRole({nhom_luat:kind}),kind==='chuyen_mon'?WF.QLCM:WF.GD);
}
assert.equal(WF.isOld(old,config,[]),true);assert.equal(WF.isOld(daily,config,[]),false);
const promoted={...old,daily_override:true,role_override:WF.GD};
assert.equal(WF.isOld(old,config,[promoted]),false);assert.equal(WF.role(old,[promoted]),WF.GD);
const newEpisode={...old,ngay_goc:'2026-12-18'};assert.equal(WF.role(newEpisode,[promoted]),WF.QLCM);
const source=[old,daily,{...daily,campus_code:'QA',nhom_luat:'coc_cho'}];const before=JSON.stringify(source);
assert.deepEqual(WF.select(source,{config,view:'daily'}).map(x=>x.ma_ca),['TEST_2','TEST_2']);
assert.equal(WF.select(source,{config,view:'cleanup'}).length,1);
assert.equal(WF.select(source,{config,view:'daily',onlyMine:true,myRole:WF.QLCM,myCampus:'LD'}).length,1);
assert.equal(WF.select(source,{config,view:'daily',onlyMine:true,myRole:WF.QLCM}).length,0);
assert.equal(WF.select(source,{config,view:'daily',campuses:['QA']}).length,1);
assert.equal(WF.totals(source,config,[])[0].safety,1);assert.equal(JSON.stringify(source),before);
const batch={id:'b1',captured_at:'2026-12-17T02:00:00Z',complete:true};
const action={id:3,loai_ca:'campus',campus_code:'LD',ma_ca:'TEST_1',trang_thai:'xong'};
const receipt={batch_id:'b1',captured_at:batch.captured_at,ma_ticket:'TEST_1',campus_code:'LD',source_status:'Đã đóng',source_closed_on:'2026-12-17'};
const done={action_id:3,ma_ticket:'TEST_1'};
assert.equal(WF.sourceState(action,receipt,batch,done,'2026-12-17').status,'auto_done');
assert.equal(WF.sourceState(action,{...receipt,source_status:'Đang xử lý',source_closed_on:null},batch,done,'2026-12-17').status,'mismatch');
for(const [r,b,day] of [[null,batch,'2026-12-17'],[receipt,{...batch,complete:false},'2026-12-17'],[receipt,batch,'2026-12-18'],[{...receipt,batch_id:'old'},batch,'2026-12-17'],[{...receipt,campus_code:'QA'},batch,'2026-12-17'],[{...receipt,source_closed_on:null},batch,'2026-12-17'],[{...receipt,source_closed_on:'2026-12-18'},batch,'2026-12-17'],[{...receipt,source_status:'Chưa hoàn tất'},batch,'2026-12-17']]){
 assert.equal(WF.sourceState(action,r,b,done,day).status,'unconfirmed');
}
assert.equal(WF.vnDay('2026-12-16T18:00:00Z'),'2026-12-17');
console.log('PASS: roles, cutoff, role+campus filter, promotion, episode identity, no source mutation, auto close provenance, mismatch, incomplete/stale/missing source, unsafe status labels.');

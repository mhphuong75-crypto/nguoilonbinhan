const assert=require('node:assert/strict');
const api=require('../tomia-absence.js');
const headers=['STT','ID đơn','Mã trẻ','Họ tên trẻ','Lớp','Nghỉ từ ngày','Nghỉ đến ngày','Số ngày','Thời gian gửi','Trạng thái'];
const caption='Đơn có thời gian nghỉ trong hoặc giao với 01/12/2026 - 08/12/2026  ·  Trạng thái đơn: Tất cả  ·  Xuất lúc 12:06 08/12/2026';
const summary=[['Title'],[caption],['Mã trường','Lớp','Tổng đơn']];
const wb={Sheets:{'Tổng hợp':summary}};
for(const k of Object.keys(api.SCHOOLS)){const records=k==='MELD'?[[1,1,'TEST1','Học sinh Ánh Đào','Lớp kiểm thử','2026-11-30','2026-12-02',3,'2026-11-29 18:00:00','Đã xác nhận']]:[];wb.Sheets[k]=[['Title'],[caption],headers,...records];summary.push([k,'Cả trường',records.length]);}
const XLSX={utils:{sheet_to_json:s=>s}};
const snap=api.parseWorkbook(wb,XLSX);assert.equal(snap.total_records,1);assert.equal(snap.schools.length,15);assert.equal(snap.counts.MEHT,0);assert.equal(snap.records[0].refund_days_month,null);assert.equal(snap.records[0].created_ui,null);
assert.equal(api.findRows(snap,{month:'2026-12',search:'anh dao'}).length,1);assert.equal(api.findRows(snap,{month:'2026-11',school:'MELD',search:'test1'}).length,1);assert.equal(api.findRows(snap,{month:'2026-12',school:'MECC'}).length,0);assert.equal(api.findRows(snap,{month:'2027-01'}).length,0);assert.equal(api.period('2028-02').to,'2028-02-29');assert.throws(()=>api.period('2026-13'));
const missing=structuredClone(wb);delete missing.Sheets.MELD;assert.throws(()=>api.parseWorkbook(missing,XLSX),/15 sheet/);
const duplicate=structuredClone(wb);duplicate.Sheets.MELD.push(duplicate.Sheets.MELD[3]);assert.throws(()=>api.parseWorkbook(duplicate,XLSX),/ID đơn trùng/);
const bad=structuredClone(wb);bad.Sheets['Tổng hợp'][3][2]=99;assert.throws(()=>api.parseWorkbook(bad,XLSX),/không khớp/);
const filtered=structuredClone(wb);filtered.Sheets['Tổng hợp'][1][0]=caption.replace('Tất cả','Đã xác nhận');assert.throws(()=>api.parseWorkbook(filtered,XLSX),/mọi trạng thái/);
const invalid=structuredClone(wb);invalid.Sheets.MELD[3][5]='2026-02-30';assert.throws(()=>api.parseWorkbook(invalid,XLSX),/không hợp lệ/);
console.log('PASS: composite IDs, missing school sheets, duplicate IDs, total reconciliation, zero-order schools, overlap months, accent-insensitive lookup, school filter, date validation, no inferred refund/creation date.');

const missingId=structuredClone(wb);missingId.Sheets.MELD[3][2]=null;
missingId.Sheets.MELD.push([2,2,'','Học sinh khác','Lớp kiểm thử','2026-12-01','2026-12-02',2,'2026-11-28 10:00:00','Đã xác nhận']);
missingId.Sheets['Tổng hợp'].find(r=>r[0]==='MELD'&&r[1]==='Cả trường')[2]=2;
const missingSnap=api.parseWorkbook(missingId,XLSX);
assert.equal(missingSnap.total_records,2);assert.equal(missingSnap.records[0].student_id,null);
assert.equal(missingSnap.data_quality.missing_student_id_rows,2);assert.equal(missingSnap.data_quality.missing_student_id_by_school.MELD,2);
assert.equal(missingSnap.records[0].identity_status,'missing_student_id');
const policy=require('../absence-policy.js');
for(const r of missingSnap.records){const result=policy.assess(r,'2026-12',missingSnap.records);assert.equal(result.total_amount,null);assert.match(result.reason,/Thiếu mã trẻ/);}
const mixed=structuredClone(missingId);mixed.Sheets.MELD[3][2]='KNOWN1';mixed.Sheets.MELD[3][8]='2026-11-26 10:00:00';
const mixedSnap=api.parseWorkbook(mixed,XLSX);assert.equal(mixedSnap.data_quality.missing_student_id_rows,1);
assert.equal(policy.assess(mixedSnap.records[0],'2026-12',mixedSnap.records).total_amount,200000);
const badId=structuredClone(wb);badId.Sheets.MELD[3][1]='';assert.throws(()=>api.parseWorkbook(badId,XLSX),/Sheet MELD · dòng 4: ID đơn/);
const missingName=structuredClone(wb);missingName.Sheets.MELD[3][3]='';assert.throws(()=>api.parseWorkbook(missingName,XLSX),/Thiếu họ tên trẻ/);
console.log('PASS: missing student IDs preserve all requests, report quality by campus, no inferred identity/refund, no false overlap; precise row-level errors.');

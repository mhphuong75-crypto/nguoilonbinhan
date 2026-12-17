const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const c={extractBrief:require('../marketing-brief-parser').extractBrief};
const b='từ 1/1 - 31/1/2027 cần chạy quảng cáo nhận diện cho Quảng An, đối tượng là phụ huynh có con 6 - 24 tháng tuổi, thu về 100 lead với ngân sách khoảng 150k/lead,';const x=c.extractBrief(b,'');
assert.equal(x.campus,'Quảng An');assert.equal(x.timing,'01/01/2027 – 31/01/2027');assert.equal(x.goal,'Tăng nhận diện');assert.equal(x.parents,'Phụ huynh có con 6–24 tháng tuổi');assert.equal(x.results,'100 lead');assert.equal(x.targetCPL,150000);assert.equal(x.estimatedBudget,15000000);assert(!x.totalBudget);assert(!x.message&&!x.offer);assert.equal(x.warnings.length,1);
const y=c.extractBrief('Từ 14–24/12/2026, tôi muốn tăng đăng ký tham quan tại Quảng An. Phụ huynh có con 2–5 tuổi. Thông điệp: tiếng Anh qua vui chơi. Không có ưu đãi. Mong muốn 20 lịch tham quan. Ngân sách 5 triệu.','https://example.sharepoint.com/media');assert.equal(y.timing,'14/12/2026 – 24/12/2026');assert.equal(y.totalBudget,5000000);assert.equal(y.message,'tiếng Anh qua vui chơi');assert.equal(y.offer,'Không có ưu đãi');assert.equal(y.warnings.length,0);
assert.equal(c.extractBrief('Phụ huynh có con 6-24 tháng','').timing,'');assert(c.extractBrief('từ 31/2-3/3/2027','').warnings.length);assert(c.extractBrief('từ 1/1-31/1','').warnings.length);assert.equal(c.extractBrief('Ngân sách 5 triệu, chi phí 150k/lead','').totalBudget,5000000);
console.log('PASS: screenshot, prior example, date vs age, CPL vs total, missing data, invalid date and missing year');
const z=c.extractBrief(b+'\nCampus: Hoàng Văn Thụ; Thời gian: 1/2-28/2/2027; kết quả: 200 lead; chi phí 120k/lead','');assert.equal(z.campus,'Hoàng Văn Thụ');assert.equal(z.timing,'01/02/2027 – 28/02/2027');assert.equal(z.results,'200 lead');assert.equal(z.targetCPL,120000);assert(!z.totalBudget);assert.equal(z.estimatedBudget,24000000);
const m=c.extractBrief(b+'\nThông điệp: Con vui đến trường. Ưu đãi: học thử 2 tuần.','');assert.equal(m.message,'Con vui đến trường');assert.equal(m.offer,'học thử 2 tuần');
assert.equal(c.extractBrief(b+'\nĐổi mục tiêu sang thu hút lead','').goal,'Thu hút lead');
assert.equal(c.extractBrief('Thông điệp: Cũ; Thông điệp: Mới','').message,'Mới');
assert.equal(c.extractBrief('Không có ưu đãi; Ưu đãi: học thử 2 tuần','').offer,'học thử 2 tuần');
assert.equal(c.extractBrief(b+'\nthông điệp con vui đến trường','').message,'con vui đến trường');
console.log('PASS: appended corrections replace old fields, new message/offer with or without colon, CPL recalculation');
{
 const p=c.extractBrief('Chạy sự kiện khai trương 15/1/2027, mục tiêu thu 400 lead khu vực Hà nội, cơ sở Kim Mã, Quốc Tử Giám, chạy từ ngày 15/12/2026 đến 10/1/2027, nội dung chạy quảng cáo là không gian an toàn cho trẻ, ưu đãi 100% phí nhập học, đối tượng Phụ huynh có con 1 -2 tuổi, ngân sách 40 triệu');
 assert.equal(p.campus,'Kim Mã, Quốc Tử Giám');assert.equal(p.message,'không gian an toàn cho trẻ');assert.equal(p.eventDate,'15/01/2027');assert.equal(p.startISO,'2026-12-15');assert.equal(p.endISO,'2027-01-10');assert.equal(p.unparsed.length,0);
 console.log('PASS: actual two-campus brief, advertising message, distinct opening and campaign dates');
}

{const p=c.extractBrief('Mục tiêu quảng cáo:\nSố lead: 200 leads\nKhu vực: campus Quốc Tử Giám, Quảng An\nNgày chạy: từ 17-12-1/1/2027\nThông điệp: Một ngày ở ME của em bé 18-36 tháng\nNgân sách: 20 triệu');assert.equal(p.startISO,'2026-12-17');assert.equal(p.endISO,'2027-01-01');assert.equal(p.goal,'Thu hút lead');assert.equal(p.warnings.length,0);assert(p.dateNote.includes('17/12/2026'));console.log('PASS: screenshot short cross-year dates and empty advertising-goal heading');}

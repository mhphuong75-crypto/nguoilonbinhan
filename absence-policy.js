(function(global){
'use strict';
const CALENDAR={version:'me-calendar-2026-2027-tet04-10feb-v1',from:'2026-05-01',through:'2027-04-30',holidays:[['2026-05-01','2026-05-01'],['2026-06-22','2026-07-03'],['2026-09-01','2026-09-02'],['2026-11-24','2026-11-24'],['2026-12-28','2026-12-31'],['2027-01-01','2027-01-01'],['2027-02-04','2027-02-10'],['2027-04-16','2027-04-16'],['2027-04-30','2027-04-30']]};
// Confirmed by Hien: a whole school day must lie strictly between notice and leave.
const NOTICE_RULE='full_day_between';
const clean=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
function validDay(s){return /^\d{4}-\d{2}-\d{2}$/.test(String(s||''))&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
function nextDay(s){return new Date(Date.parse(s+'T00:00:00Z')+86400000).toISOString().slice(0,10);}
function schoolDay(s){const day=new Date(s+'T00:00:00Z').getUTCDay();return validDay(s)&&s>=CALENDAR.from&&s<=CALENDAR.through&&day!==0&&day!==6&&!CALENDAR.holidays.some(([a,b])=>s>=a&&s<=b);}
function dates(from,to){if(!validDay(from)||!validDay(to)||from>to||from<CALENDAR.from||to>CALENDAR.through)return null;const result=[];for(let d=from;d<=to;d=nextDay(d))if(schoolDay(d))result.push(d);return result;}
function submittedDay(value){const s=String(value||'');if(/T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)){const t=Date.parse(s);return Number.isFinite(t)?new Date(t+7*3600000).toISOString().slice(0,10):null;}const m=s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T]|$)/)||s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:[ T]|$)/);if(!m)return null;const d=s.includes('/')?m[3]+'-'+m[2]+'-'+m[1]:m[1]+'-'+m[2]+'-'+m[3];return validDay(d)?d:null;}
const cancelled=r=>clean(r.status).includes('da huy');
const confirmed=r=>clean(r.status)==='da xac nhan';
const rate=r=>['MEBITIS','MECC'].includes(r.school)?50000:100000;
function adjacentOrOverlap(a,b){if(!a.student_id||!b.student_id||a===b||a.school!==b.school||a.student_id!==b.student_id||cancelled(a)||cancelled(b))return false;if(a.start<=b.end&&b.start<=a.end)return true;const first=a.end<b.start?a:b,second=first===a?b:a;const between=dates(nextDay(first.end),second.start);return between!==null&&between.filter(d=>d<second.start).length===0;}
function assess(r,month,all=[],noticeRule=NOTICE_RULE){
 const work=dates(r.start,r.end),monthly=work?.filter(d=>d.slice(0,7)===month),base={calendar_days:monthly?.length??null,episode_school_days:work?.length??null,refund_days:null,fixed_days:null,full_days:null,fixed_amount:null,total_amount:null,rate:rate(r),brand:rate(r)===50000?'ME Green':'ME School',calendar:CALENDAR.version,eligible_dates:null,state:'review',reason:''};
 const review=reason=>({...base,reason});
 if(!String(r.student_id??'').trim())return review('Thiếu mã trẻ trên báo cáo Tomia; cần đối chiếu danh tính trước khi tính hoàn phí, không gộp theo tên.');
 if(cancelled(r))return {...base,state:'cancelled',refund_days:0,fixed_days:0,full_days:0,fixed_amount:0,total_amount:0,eligible_dates:[],reason:'Đơn đã hủy; không tính hoàn phí.'};
 if(!confirmed(r))return review('Đơn chưa được xác nhận trên Tomia.');
 if(!work)return review('Ngoài phạm vi lịch 01/05/2026–30/04/2027 hoặc ngày nghỉ không hợp lệ.');
 if(all.some(other=>adjacentOrOverlap(r,other)))return review('Có đơn trùng hoặc nghỉ liền nhau của cùng trẻ; cần đối chiếu/gộp đợt trước khi tính.');
 if(r.source_refund_days!==null&&r.source_refund_days!==undefined){const n=r.source_refund_days;if(!Number.isInteger(n)||n<0||n>work.length)return review('Số ngày hoàn phí Tomia chưa khớp phạm vi ngày học.');if(r.start.slice(0,7)!==month||r.end.slice(0,7)!==month)return review('Tomia có '+n+' ngày hoàn phí cho cả đơn; chưa có ngày chi tiết để phân bổ theo tháng.');return {...base,state:'source',refund_days:n,fixed_days:work.length<20?n:null,full_days:work.length<20?0:null,fixed_amount:work.length<20?n*rate(r):null,total_amount:work.length<20?n*rate(r):null,reason:'Số ngày do Tomia cung cấp; tiền chỉ tạm tính với đợt dưới 20 ngày học.'};}
 const notice=submittedDay(r.submitted_ui);if(!notice)return review('Thiếu thời gian gửi đơn hợp lệ.');
 const future=work.filter(d=>d>notice),inMonth=ds=>ds.filter(d=>d.slice(0,7)===month);
 if(!work.length||!future.length)return {...base,state:'calculated',refund_days:0,fixed_days:0,full_days:0,fixed_amount:0,total_amount:0,eligible_dates:[],reason:'Không có ngày học nghỉ sau ngày thông báo trong đơn.'};
 if(work.length===40)return review('Đợt đúng 40 ngày học: chính sách chưa quy định nhóm áp dụng.');
 let advance=false;
 if(notice<r.start){const gap=dates(nextDay(notice),r.start);if(gap===null)return review('Ngày thông báo ngoài phạm vi lịch đã xác nhận.');const between=gap.filter(d=>d<r.start).length;if(between>=1)advance=true;else if(noticeRule==='previous_school_day')advance=true;else if(noticeRule==='full_day_between')advance=false;else return review('Báo trước ngày nghỉ nhưng chưa có một ngày học nằm giữa; chờ chốt quy tắc báo trước 1 ngày học.');}
 if(work.length<20){if(!advance&&work.length===1)return {...base,state:'calculated',refund_days:0,fixed_days:0,full_days:0,fixed_amount:0,total_amount:0,eligible_dates:[],reason:'Đơn nghỉ 1 ngày không có một ngày học trọn vẹn nằm giữa ngày gửi và ngày nghỉ; không hoàn phí.'};if(!advance)return review('Nghỉ dưới 20 ngày học nhưng chưa đủ điều kiện báo trước; cần xác nhận cách xử lý.');const eligible=inMonth(future),amount=eligible.length*rate(r);return {...base,state:'calculated',refund_days:eligible.length,fixed_days:eligible.length,full_days:0,fixed_amount:amount,total_amount:amount,eligible_dates:eligible,reason:'Tạm tính: đã xác nhận, báo trước đủ điều kiện; loại ngày thông báo, cuối tuần và ngày nghỉ theo lịch.'};}
 const fixed=future.filter(d=>work.indexOf(d)<10),full=future.filter(d=>work.indexOf(d)>=10),fixedMonth=inMonth(fixed),fullMonth=inMonth(full);
 if(advance&&fixedMonth.length)return review('Nghỉ dài ngày đã báo trước: cách hoàn 10 ngày đầu chưa được xác nhận.');
 const eligible=[...fixedMonth,...fullMonth];return {...base,state:'calculated',refund_days:eligible.length,fixed_days:fixedMonth.length,full_days:fullMonth.length,fixed_amount:fixedMonth.length*rate(r),total_amount:fullMonth.length?null:fixedMonth.length*rate(r),eligible_dates:eligible,reason:fullMonth.length?'Từ ngày học nghỉ thứ 11: hoàn 100% học phí + CSVC; chưa có đơn giá để tính tiền.':'Tạm tính mức theo ngày cho 10 ngày học nghỉ đầu khi chưa báo trước.'};
}
function aggregate(rows,month,all=rows){const results=rows.map(r=>({record:r,result:assess(r,month,all)})),unknown=results.filter(x=>x.result.refund_days===null).length;return {results,review:unknown,known_refund_days:results.reduce((n,x)=>n+(x.result.refund_days??0),0),refund_days:unknown?null:results.reduce((n,x)=>n+x.result.refund_days,0),fixed_amount:unknown||results.some(x=>x.result.fixed_amount===null)?null:results.reduce((n,x)=>n+(x.result.fixed_amount||0),0),total_amount:unknown||results.some(x=>x.result.total_amount===null)?null:results.reduce((n,x)=>n+x.result.total_amount,0)};}
const api={CALENDAR,NOTICE_RULE,schoolDay,dates,assess,aggregate,submittedDay};if(typeof module!=='undefined')module.exports=api;else global.NLBATomiaAbsencePolicy=api;
})(typeof window!=='undefined'?window:globalThis);


export function aggregate(p, now=Date.now()){
 const fail=m=>{throw Error(m)}, validMonth=/^20\d{2}-(0[1-9]|1[0-2])$/;
 if(p?.schema!=='registration-ui-v1'||!validMonth.test(p.month)||!Number.isFinite(Date.parse(p.captured_at))||Math.abs(now-Date.parse(p.captured_at))>1800000)fail('Bản đọc không hợp lệ hoặc quá 30 phút');
 const clean=s=>String(s||'').normalize('NFC').replace(/^Campus\s+/i,'').trim().toLocaleUpperCase('vi');
 const date=s=>{if(!s||s==='-')return null;const m=String(s).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(!m)fail('Ngày CRM không hợp lệ');const v=m[3]+'-'+m[2]+'-'+m[1];if(new Date(v+'T00:00:00Z').toISOString().slice(0,10)!==v)fail('Ngày CRM không tồn tại');return v;};
 const campuses=['BITIS','CỦ CHI','HOÀNG VĂN THỤ','HỒ TÂY','KIM MÃ','LINH ĐÀM','NGUYỄN TRỌNG TUYỂN','PHAN CHU TRINH','QUẢNG AN','QUỐC TỬ GIÁM','TÂN ĐỊNH','TÂN THUẬN','THẢO ĐIỀN','VSIP','VƯỜN ĐÀO'];
 const union=new Map(), groups=new Map(), stats={};
 for(const [key,field] of [['deposit','deposit_ui'],['expected','expected_ui']]){
  const list=p[key];if(!list||!Array.isArray(list.records)||list.records.length>20000||list.complete_pagination!==true||!Number.isSafeInteger(list.total)||list.total<0||list.total!==list.records.length||list.filter_key!==(key==='deposit'?'CustomField86':'CustomField58')||list.filter_month!==p.month||list.all_campuses!==true||list.all_stages!==true)fail('Chưa đọc đủ danh sách '+key);
  const seen=new Set();
  for(const raw of list.records){if(!/^\d+$/.test(String(raw.id))||seen.has(String(raw.id)))fail('Thiếu hoặc trùng ID');seen.add(String(raw.id));
   const r={id:String(raw.id),campus:clean(raw.campus),deposit:date(raw.deposit_ui),expected:date(raw.expected_ui),stage:String(raw.stage||'').trim()};
   if(!campuses.includes(r.campus)||!r.stage||!r[key]?.startsWith(p.month+'-'))fail('Campus, trạng thái hoặc tháng không khớp danh sách');
   const old=union.get(r.id);if(old&&JSON.stringify(old)!==JSON.stringify(r))fail('Hồ sơ thay đổi giữa hai lần đọc');union.set(r.id,r);
   const ngay=r[key],gk=r.campus+'|'+ngay,g=groups.get(gk)||{campus:r.campus,ngay,dat_coc:0,lich_tat_ca:0,du_kien_co_coc:0,du_kien_chua_coc:0};
   if(key==='deposit')g.dat_coc++;else{g.lich_tat_ca++;if(!['Kết thúc thành công','Kết thúc thất bại','Không có nhu cầu'].includes(r.stage))g[r.deposit?'du_kien_co_coc':'du_kien_chua_coc']++;}
   groups.set(gk,g);
  }stats[key]={total:list.total,read:seen.size,pages:list.pages,complete_pagination:true};
 }
 const data=[...groups.values()].sort((a,b)=>a.campus.localeCompare(b.campus,'vi')||a.ngay.localeCompare(b.ngay));
 return {snapshot_ts:p.captured_at,source:JSON.stringify({schema:'tuyen-sinh-month-audit-v1',scope_month:p.month,source:'AMIS CRM UI bookmark registration-v1',coverage:stats,union_unique_ids:union.size,all_campuses:15,complete_pagination:true,timezone:'Giữ ngày trên giao diện CRM; chưa xác minh múi giờ tài khoản',definition:'Đăng ký theo Ngày đặt cọc, không lọc ngày tạo. Lịch còn mở loại thành công/thất bại/không có nhu cầu.'}),deposit_rows:p.deposit.total,expected_rows:p.expected.total,union_rows:union.size,data};
}
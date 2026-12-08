(async function () {
  'use strict';
  if (location.hostname !== 'hq.tomia.app') {
    alert('Mở Tomia tại hq.tomia.app rồi bấm bookmark.');
    return;
  }
  if (window.__nlbaTomiaFullSync) {
    alert('Bookmark Tomia đang chạy. Chờ thông báo kết quả.');
    return;
  }
  const vnNow = new Date(Date.now() + 7 * 3600000);
  const today = vnNow.toISOString().slice(0, 10);
  const startDate = new Date(Date.parse(today + 'T00:00:00Z') - 29 * 86400000).toISOString().slice(0, 10);
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(startDate) || startDate > today ||
      new Date(startDate + 'T00:00:00Z').toISOString().slice(0, 10) !== startDate) {
    alert('Ngày bắt đầu trong bookmark không hợp lệ.');
    return;
  }
  const token = document.querySelector('meta[name="csrf-token"]')?.content ||
    document.querySelector('input[name="_token"]')?.value ||
    (document.documentElement.innerHTML.match(/["']?_token["']?\s*[:=]\s*["']([A-Za-z0-9]{20,})["']/) || [])[1];
  if (!token) {
    if (confirm('Cần mở Tổng quan các trường. Bấm OK để mở rồi bấm lại bookmark.')) {
      location.href = '/campus/dashboard-all';
    }
    return;
  }
  window.__nlbaTomiaFullSync = true;
  const api = 'https://fxxgfihjirxbfmhwarkl.supabase.co';
  const key = 'sb_publishable_nDc9MwY0OHuWCBXhc7XqqQ_4_kRsR-T';
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;z-index:2147483647;right:18px;bottom:18px;background:#111827;color:#fff;padding:16px;border-radius:12px;font:14px/1.5 system-ui;max-width:420px;white-space:pre-line';
  document.body.appendChild(box);
  const show = message => { box.textContent = message; };
  const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
  async function post(path, fields) {
    const response = await fetch(path, {
      method: 'POST', credentials: 'include',
      headers: {'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest'},
      body: new URLSearchParams(fields).toString(), signal: AbortSignal.timeout(600000)
    });
    if (!response.ok || (response.redirected && new URL(response.url).origin !== location.origin)) throw Error('Tomia chưa hoàn tất yêu cầu tại ' + path + ' (HTTP ' + response.status + ').' + ([401, 403, 419].includes(response.status) ? ' Kiểm tra phiên đăng nhập.' : response.status >= 500 ? ' Máy chủ Tomia gặp lỗi; không đồng nghĩa hết phiên đăng nhập.' : ''));
    const text = await response.text();
    if (/^\s*[{[]/.test(text)) {
      let result;
      try { result = JSON.parse(text); } catch { throw Error('Tomia trả kết quả không đọc được.'); }
      if (result.success === false || result.status === false || result.error) throw Error('Tomia báo yêu cầu chưa thành công.');
    } else if (/type=["']password|name=["']password/i.test(text)) {
      throw Error('Phiên Tomia đã hết hạn. Đăng nhập lại rồi chạy bookmark.');
    }
  }
  function dateOf(text) {
    const value = String(text || '').trim();
    const iso = value.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
    if (iso) return iso[0];
    const local = value.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
    return local ? local[3] + '-' + local[2].padStart(2, '0') + '-' + local[1].padStart(2, '0') : null;
  }
  async function history(queryFrom=startDate, queryTo=today, firstPageOnly=false) {
    const entries = [];
    const visited = new Set();
    let url = new URL('/campus/export-history', location.origin);
    if(queryFrom)url.searchParams.set('from_date', queryFrom);
    if(queryTo)url.searchParams.set('to_date', queryTo);
    for (let page = 0; page < 100; page++) {
      if (visited.has(url.href)) throw Error('Lịch sử xuất bị lặp trang.');
      visited.add(url.href);
      const response = await fetch(url.href, {credentials: 'include', signal: AbortSignal.timeout(45000)});
      if (!response.ok || (response.redirected && new URL(response.url).origin !== location.origin)) throw Error('Không đọc được lịch sử xuất Tomia.');
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (!doc.querySelector('table') || doc.querySelector('input[type="password"]')) throw Error('Lịch sử xuất Tomia chưa sẵn sàng hoặc phiên đăng nhập đã hết hạn.');
      for (const tr of doc.querySelectorAll('table tbody tr')) {
        const cells = [...tr.querySelectorAll('td')].map(td => td.textContent.trim().replace(/\s+/g, ' '));
        const a = tr.querySelector('a[href*="amazonaws.com"]');
        if (!a) continue;
        const download = new URL(a.getAttribute('href'), location.origin);
        if (download.protocol !== 'https:' || !download.hostname.endsWith('.amazonaws.com')) throw Error('Đường dẫn tải file Tomia không hợp lệ.');
        entries.push({type: cells[1],user: cells[2],from: dateOf(cells[3]),to: dateOf(cells[4]),created: cells[5],url: download.href,
          id: download.origin + download.pathname + '|' + cells[1] + '|' + cells[2] + '|' + cells[3] + '|' + cells[4] + '|' + cells[5]});
      }
      if(firstPageOnly)return entries;
      const next = doc.querySelector('a[rel="next"], .pagination a[aria-label="Next »"], .pagination a[aria-label="Next"]');
      if (!next) return entries;
      const nextUrl = new URL(next.getAttribute('href'), url);
      if (nextUrl.origin !== location.origin || nextUrl.pathname !== url.pathname) throw Error('Trang tiếp theo của lịch sử xuất không hợp lệ.');
      url = nextUrl;
    }
    throw Error('Lịch sử xuất vượt giới hạn 100 trang. Chưa chọn file để gửi.');
  }
async function syncAbsenceReports(){
 const months=[];const current=new Date(today.slice(0,7)+'-01T00:00:00Z');
 for(let offset=-2;offset<=0;offset++){const d=new Date(current);d.setUTCMonth(d.getUTCMonth()+offset);const from=d.toISOString().slice(0,10),end=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).toISOString().slice(0,10);months.push({from,to:end<today?end:today});}
 let finished=0;
 for(const range of months){
  show('Báo vắng '+(finished+1)+'/3 · '+range.from+' → '+range.to+'\nĐọc trực tiếp đơn hiện tại; giữ tab Tomia mở.');
  const before=new Set((await history(null,null,true)).map(x=>x.id));
  const frame=document.createElement('iframe');frame.style.cssText='position:fixed;width:1100px;height:700px;left:-12000px;top:0';frame.src='/campus/export-history';document.body.appendChild(frame);
  let report;
  try{
   let doc;for(let i=0;i<120;i++){await pause(250);try{doc=frame.contentDocument;}catch{}if(doc?.readyState==='complete'&&doc.querySelector('#btn-create-report'))break;}
   if(!doc?.querySelector('#btn-create-report'))throw Error('Chưa mở được form xuất báo vắng. Kiểm tra phiên Tomia.');
   await pause(300);doc.querySelector('#btn-create-report').click();await pause(500);
   const radio=doc.querySelector('input[name="report_type"][value="absent_request"]');if(!radio)throw Error('Form Tomia chưa có loại Báo cáo báo vắng.');radio.click();if(!radio.checked)throw Error('Chưa chọn được loại Báo cáo báo vắng.');
   const set=(id,value)=>{const el=doc.querySelector(id);if(!el)throw Error('Thiếu trường trong form báo vắng: '+id);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));};
   set('#report_from_date',range.from);set('#report_to_date',range.to);set('#report_status','');
   const schools=doc.querySelector('#report_school_ids');if(!schools)throw Error('Chưa xác minh bộ lọc tất cả trường.');for(const option of schools.options)option.selected=false;schools.dispatchEvent(new Event('change',{bubbles:true}));
   const submit=doc.querySelector('#btn-submit-report');if(!submit||submit.disabled)throw Error('Nút xuất báo vắng chưa sẵn sàng.');
   const submitted=Date.now();submit.click();
   for(let attempt=0;attempt<120;attempt++){
    await pause(5000);
    if(frame.contentDocument?.body?.textContent.includes('CSRF token mismatch'))throw Error('Tomia báo CSRF token mismatch. Tải lại trang Tomia rồi chạy lại; chưa xác nhận xuất xong.');
    const rows=(await history(null,null,true)).filter(x=>x.type==='Báo cáo báo vắng'&&x.from===range.from&&x.to===range.to&&!before.has(x.id)&&exportMinute(x.created)>=Math.floor(submitted/60000)*60000);
    const unique=[...new Map(rows.map(x=>[x.id,x])).values()];
    if(unique.length>1)throw Error('Nhiều file báo vắng mới cùng kỳ; chưa chọn file để tránh nhầm.');
    if(unique.length===1){report=unique[0];break;}
    show('Báo vắng '+(finished+1)+'/3 · Tomia đang tạo file\n'+range.from+' → '+range.to+' · chờ '+((attempt+1)*5)+' giây.');
   }
   if(!report)throw Error('Sau 10 phút chưa có file báo vắng mới khớp kỳ. Đã gửi '+finished+'/3 tháng.');
  }finally{frame.remove();}
  const response=await fetch(report.url,{credentials:'omit',signal:AbortSignal.timeout(180000)});if(!response.ok)throw Error('Chưa tải được Excel báo vắng (HTTP '+response.status+').');
  const blob=await response.blob(),bytes=new Uint8Array(await blob.slice(0,4).arrayBuffer());if(bytes[0]!==80||bytes[1]!==75||bytes[2]!==3||bytes[3]!==4)throw Error('Báo vắng chưa phải file Excel hợp lệ.');
  const path='tomia-absence/'+range.from+'_'+range.to+'_'+Date.now()+'.xlsx';
  const upload=await fetch(api+'/storage/v1/object/kho-tho/'+path,{method:'POST',headers:{apikey:key,'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'},body:blob,signal:AbortSignal.timeout(180000)});if(!upload.ok)throw Error('Chưa gửi được báo vắng vào kho (HTTP '+upload.status+').');
  const log=await fetch(api+'/rest/v1/stg_raw',{method:'POST',headers:{apikey:key,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({nguon:'tomia',du_lieu:{loai:'Báo cáo báo vắng',tep:path,tu:range.from,den:range.to,tao:report.created,bookmark_version:'tomia-with-absence-v5'},ts:new Date().toISOString()}),signal:AbortSignal.timeout(45000)});if(!log.ok)throw Error('Báo vắng đã vào kho nhưng chưa kích hoạt bước nhập (HTTP '+log.status+').');finished++;
 }
 return finished;
}
function exportMinute(value){const m=String(value||'').match(/(\d{2}):(\d{2})\s+(\d{2})\/(\d{2})\/(\d{4})/);return m?Date.parse(m[5]+'-'+m[4]+'-'+m[3]+'T'+m[1]+':'+m[2]+':00+07:00'):NaN;}

  try {
    let absenceResult;
    try{absenceResult=await syncAbsenceReports();}
    catch(error){absenceResult='Chưa đủ: '+error.message;show('Báo vắng chưa hoàn tất: '+error.message+'\nTiếp tục phần vận hành; dữ liệu báo vắng cũ được giữ.');await pause(5000);}
    const months = [];
    for (let cursor = new Date(startDate.slice(0, 7) + '-01T00:00:00Z'); cursor.toISOString().slice(0, 7) <= today.slice(0, 7); cursor.setUTCMonth(cursor.getUTCMonth() + 1)) months.push(cursor.toISOString().slice(0, 7));
    for (const month of months) {
      show('1/3 · Đồng bộ số liệu Tomia tháng ' + month + '\nCó thể mất vài phút.');
      await post('/campus/sync-metrics', {_token: token, type: 'all', month});
      await pause(10000);
    }
    show('1/3 · Đã gửi yêu cầu tính lại ' + months.length + ' tháng.\nTomia xử lý dưới nền; chờ 5 phút trước khi xuất. Giữ trang này mở.');
    await pause(300000);
    const ranges = [];
    for (let from = startDate; from <= today;) {
      const end = new Date(Date.parse(from + 'T00:00:00Z') + 179 * 86400000).toISOString().slice(0, 10);
      const to = end < today ? end : today;
      ranges.push({from, to});
      from = new Date(Date.parse(to + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
    }
    let completed = 0;
    for (const range of ranges) {
    show('2/3 · Xuất phần ' + (completed + 1) + '/' + ranges.length + '\n' + range.from + ' → ' + range.to);
    const before = new Set((await history()).map(entry => entry.id));
    let exportError;
    try { await post('/campus/dashboard-all/export', {_token: token, from_date: range.from, to_date: range.to}); }
    catch (error) { exportError = error; }
    let report;
    for (let attempt = 0; attempt < 120; attempt++) {
      await pause(5000);
      show('2/3 · Tomia đang tạo file ' + range.from + ' → ' + range.to + '\nĐã chờ ' + (attempt + 1) * 5 + ' giây.');
      const candidates = (await history()).filter(entry => entry.type === 'Báo cáo vận hành Dashboard' && !before.has(entry.id) && entry.from === range.from && entry.to === range.to);
      const unique = [...new Map(candidates.map(entry => [entry.id, entry])).values()];
      if (unique.length > 1) throw Error('Có nhiều file mới cùng kỳ. Chạy lại khi các yêu cầu xuất khác đã xong.');
      if (unique.length === 1) { report = unique[0]; break; }
    }
    if (!report) throw Error('Sau 10 phút chưa có file mới khớp kỳ xuất. Đã gửi ' + completed + '/' + ranges.length + ' phần. Kiểm tra Lịch sử xuất trên Tomia.' + (exportError ? '\n' + exportError.message : ''));
    show('3/3 · Đang tải và gửi phần ' + (completed + 1) + '/' + ranges.length + '\n' + range.from + ' → ' + range.to);
    const response = await fetch(report.url, {credentials: 'omit', signal: AbortSignal.timeout(180000)});
    if (!response.ok) throw Error('Tải file Tomia thất bại (HTTP ' + response.status + ').');
    const blob = await response.blob();
    const bytes = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
    if (bytes[0] !== 80 || bytes[1] !== 75 || bytes[2] !== 3 || bytes[3] !== 4) throw Error('Tomia chưa trả file Excel hợp lệ.');
    const path = 'tomia/' + range.from.split('-').reverse().join('-') + '_' + range.to.split('-').reverse().join('-') + '_' + Date.now() + '.xlsx';
    const upload = await fetch(api + '/storage/v1/object/kho-tho/' + path, {
      method: 'POST', headers: {apikey: key, 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'},
      body: blob, signal: AbortSignal.timeout(180000)
    });
    if (!upload.ok) throw Error('Gửi file vào kho thất bại (HTTP ' + upload.status + ').');
    const log = await fetch(api + '/rest/v1/stg_raw', {
      method: 'POST', headers: {apikey: key, 'Content-Type': 'application/json', Prefer: 'return=minimal'},
      body: JSON.stringify([{nguon: 'tomia', du_lieu: {loai: report.type, nguoi_xuat: report.user, tu: range.from, den: range.to,
        tao: report.created, tep: path, kb: Math.round(blob.size / 1024), bookmark_version: 'tomia-with-absence-v5', sync_months: months}, ts: new Date().toISOString()}]),
      signal: AbortSignal.timeout(45000)
    });
    if (!log.ok) throw Error('File đã vào kho nhưng chưa ghi được nhật ký (HTTP ' + log.status + ').');
    completed++;
    }
    show('Báo vắng: '+absenceResult+' tháng đã gửi vào kho (chưa xác nhận nhập xong).\nVận hành: Đã gửi đủ ' + completed + ' phần báo cáo Tomia vào kho NLBA\n' + startDate + ' → ' + today + '\n\nĐang chờ bước nhập dữ liệu. Thông báo này xác nhận tải file, chưa xác nhận đã nhập đủ sự cố.');
    setTimeout(() => box.remove(), 120000);
  } catch (error) {
    show('Chưa hoàn tất\n' + error.message);
  } finally {
    delete window.__nlbaTomiaFullSync;
  }
})();

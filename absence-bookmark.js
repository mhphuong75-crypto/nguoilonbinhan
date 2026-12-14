(async function(){
'use strict';
if(location.hostname!=='hq.tomia.app'){alert('Mở Tomia rồi bấm dấu trang Báo vắng Tomia.');return;}
if(window.__nlbaAbsenceRunning){alert('Báo vắng đang chạy. Giữ tab Tomia mở và chờ kết quả.');return;}
window.__nlbaAbsenceRunning=true;
const box=document.createElement('div');box.style.cssText='position:fixed;z-index:2147483647;right:16px;bottom:16px;max-width:440px;padding:20px;background:#164e3c;color:white;border-radius:12px;font:16px/1.5 system-ui;white-space:pre-line';document.body.appendChild(box);
const show=s=>box.textContent=s,pause=ms=>new Promise(r=>setTimeout(r,ms));
let frame,receiver,listener;
const target='https://mhphuong75-crypto.github.io';
const channel=crypto.randomUUID();let receiverReady=false,saveResult=null,receiverError=null;
listener=e=>{if(e.origin!==target||e.source!==receiver||e.data?.channel!==channel)return;
 if(e.data.type==='ready')receiverReady=true;
 if(e.data.type==='saved')saveResult=e.data;
 if(e.data.type==='error')receiverError=e.data.message||'NLBA chưa lưu được báo cáo.';
};
window.addEventListener('message',listener);
// Open synchronously while the bookmark click still carries user activation.
receiver=window.open(target+'/nguoilonbinhan/sync-bao-vang.html#'+channel,'nlba-absence-'+channel);

function dateOf(s){const m=String(s).match(/(\d{2})\/(\d{2})\/(\d{4})/);return m?m[3]+'-'+m[2]+'-'+m[1]:null;}
async function history(){
 const response=await fetch('/campus/export-history',{credentials:'include',signal:AbortSignal.timeout(45000)});if(!response.ok)throw Error('Chưa đọc được lịch sử xuất Tomia.');
 const doc=new DOMParser().parseFromString(await response.text(),'text/html');if(!doc.querySelector('table')||doc.querySelector('input[type="password"]'))throw Error('Cần đăng nhập lại Tomia.');
 return Array.from(doc.querySelectorAll('table tbody tr')).map(tr=>{const c=Array.from(tr.querySelectorAll('td')).map(e=>e.textContent.trim().replace(/\s+/g,' ')),a=tr.querySelector('a[href*="amazonaws.com"]');return {type:c[1],from:dateOf(c[3]),to:dateOf(c[4]),created:c[5],status:c[6],url:a?.href};}).filter(r=>r.url);
}
try{
 if(!receiver)throw Error('Chrome đang chặn cửa sổ NLBA. Cho phép cửa sổ bật lên cho Tomia rồi bấm lại bookmark.');
 show('Đang kết nối NLBA… Không cần tải hoặc chọn file.');
 for(let i=0;i<120&&!receiverReady;i++){if(receiver.closed)throw Error('Tab nhận NLBA đã đóng.');if(receiverError)throw Error(receiverError);receiver.postMessage({type:'hello',channel},target);await pause(500);}
 if(!receiverReady)throw Error(receiverError||'Chưa kết nối được tab nhận NLBA. Kiểm tra đăng nhập và chạy lại bookmark.');
 const today=new Date(Date.now()+7*3600000).toISOString().slice(0,10),from=today.slice(0,7)+'-01';
 const before=new Set((await history()).map(r=>r.url));
 show('Đang tạo báo vắng '+from+' → '+today+'\n15 cơ sở · mọi trạng thái.');
 frame=document.createElement('iframe');frame.style.cssText='position:fixed;z-index:2147483646;left:16px;bottom:16px;width:650px;height:450px;border:2px solid #164e3c;background:white';frame.src='/campus/export-history';document.body.appendChild(frame);
 let doc;for(let i=0;i<120;i++){await pause(250);doc=frame.contentDocument;if(doc?.readyState==='complete'&&doc.querySelector('#btn-create-report'))break;}
 if(!doc?.querySelector('#btn-create-report'))throw Error('Chưa mở được form Tomia. Kiểm tra đăng nhập.');
 await pause(500);doc.querySelector('#btn-create-report').click();await pause(500);
 const radio=doc.querySelector('input[name="report_type"][value="absent_request"]');if(!radio)throw Error('Không tìm thấy loại Báo cáo báo vắng.');radio.click();
 const set=(id,value)=>{const e=doc.querySelector(id);if(!e)throw Error('Form Tomia đã thay đổi: '+id);e.value=value;e.dispatchEvent(new frame.contentWindow.Event('change',{bubbles:true}));};
 set('#report_from_date',from);set('#report_to_date',today);set('#report_status','');
 const schools=doc.querySelector('#report_school_ids');if(!schools||schools.options.length!==15)throw Error('Chưa xác minh đủ 15 cơ sở.');
 for(const o of schools.options)o.selected=false;schools.dispatchEvent(new frame.contentWindow.Event('change',{bubbles:true}));
 const submit=doc.querySelector('#btn-submit-report');if(!radio.checked||!submit||submit.disabled)throw Error('Form báo vắng chưa sẵn sàng.');
 const started=Date.now();submit.click();let report;
 for(let i=0;i<120;i++){
  await pause(5000);
  if(/CSRF token mismatch|419 Page Expired/i.test(frame.contentDocument?.body?.textContent||''))throw Error('Tomia yêu cầu tải lại trang (CSRF/419). Chưa có bản mới được lưu.');
  const candidates=(await history()).filter(r=>r.type==='Báo cáo báo vắng'&&r.status==='Hoàn thành'&&r.from===from&&r.to===today&&!before.has(r.url));
  if(candidates.length>1)throw Error('Có nhiều báo cáo mới cùng kỳ; chưa chọn file để tránh nhầm.');
  if(candidates.length===1){const m=candidates[0].created.match(/(\d{2}):(\d{2}) (\d{2})\/(\d{2})\/(\d{4})/);if(!m||Date.parse(m[5]+'-'+m[4]+'-'+m[3]+'T'+m[1]+':'+m[2]+':00+07:00')<Math.floor(started/60000)*60000)throw Error('Mốc tạo báo cáo không khớp lần chạy.');report=candidates[0];break;}
  show('Tomia đang xuất '+from+' → '+today+'\nĐã chờ '+((i+1)*5)+' giây. Giữ tab Tomia mở.');
 }
 if(!report)throw Error('Sau 10 phút chưa thấy báo cáo hoàn thành. Dữ liệu NLBA cũ được giữ.');
 const url=new URL(report.url);if(url.protocol!=='https:'||url.hostname!=='tomia-prod.s3.ap-southeast-1.amazonaws.com'||!url.pathname.includes('/exports/campus-dashboard/CampusAbsentRequests_'))throw Error('Đường dẫn báo vắng không hợp lệ.');
 show('Đang chuyển báo vắng '+from+' → '+today+' sang NLBA…\nKhông cần tải hoặc chọn file.');
 const response=await fetch(url.href,{credentials:'omit',signal:AbortSignal.timeout(60000)});
 if(!response.ok)throw Error('Chưa đọc được file báo vắng Tomia ('+response.status+').');
 const buffer=await response.arrayBuffer();if(!buffer.byteLength||buffer.byteLength>10*1024*1024)throw Error('File báo vắng trống hoặc lớn hơn 10 MB.');
 receiver.postMessage({type:'report',channel,buffer,from,through:today},target,[buffer]);
 for(let i=0;i<240&&!saveResult;i++){if(receiverError)throw Error(receiverError);if(receiver.closed)throw Error('Tab NLBA đã đóng trước khi xác minh bản lưu.');await pause(500);}
 if(!saveResult)throw Error('Chưa nhận được xác nhận lưu từ NLBA. Kiểm tra tab nhận trước khi chạy lại.');
 show('Đã đồng bộ báo vắng lên NLBA\n'+from+' → '+today+'\n'+saveResult.total+' đơn · đủ 15 cơ sở.\nĐã lưu và đọc lại đối chiếu. NLBA tự đọc lại khi quay về tab.');

}catch(e){show('Chưa hoàn tất báo vắng\n'+e.message+'\nKhông coi thông báo này là đã đồng bộ.');}
finally{window.removeEventListener('message',listener);if(frame)frame.remove();delete window.__nlbaAbsenceRunning;}
})();

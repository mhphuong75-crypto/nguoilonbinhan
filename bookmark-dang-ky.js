(async function(){'use strict';
const CRM='https://amisapp.misa.vn',ORIGIN='https://mhphuong75-crypto.github.io';
if(location.origin!==CRM||!location.pathname.startsWith('/crm/opportunity')){alert('Mở CRM → Tuyển sinh → Tất cả tuyển sinh rồi bấm bookmark.');return;}
if(window.__NLBA_REG_UI){alert('Đang đọc đăng ký.');return;}window.__NLBA_REG_UI=true;
const popup=window.open(ORIGIN+'/nguoilonbinhan/sync-dang-ky.html?v=1','_blank');
if(!popup){delete window.__NLBA_REG_UI;alert('Cho phép cửa sổ bật lên cho CRM.');return;}
const nonce=crypto.randomUUID(),box=document.createElement('div');box.style.cssText='position:fixed;top:16px;right:16px;z-index:2147483647;padding:22px;background:#174e3c;color:white;max-width:480px;font:16px/1.6 system-ui;white-space:pre-wrap';document.body.append(box);
const say=s=>box.textContent=s,wait=ms=>new Promise(r=>setTimeout(r,ms)),start=Date.now();let ready=false,result=null;
const receive=e=>{if(e.origin!==ORIGIN||e.source!==popup||e.data?.nonce!==nonce)return;if(e.data.type==='NLBA_REG_READY')ready=true;if(e.data.type==='NLBA_REG_RESULT')result=e.data;};window.addEventListener('message',receive);
const timer=setInterval(()=>{if(!popup.closed)popup.postMessage({type:'NLBA_REG_HELLO',nonce},ORIGIN);},1000);
const monthParts=new Intl.DateTimeFormat('en',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit'}).formatToParts(new Date()),month=monthParts.find(x=>x.type==='year').value+'-'+monthParts.find(x=>x.type==='month').value;
const date=s=>{const m=s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);return m?m[3]+'-'+m[2]+'-'+m[1]:null;};
const visible=e=>e&&e.getClientRects().length>0;
const button=name=>[...document.querySelectorAll('button')].find(e=>visible(e)&&e.textContent.trim()===name);
function pager(){return [...document.querySelectorAll('[id$="_pager_toolbar"]')].find(visible);}
function read(field){const h={};for(const e of document.querySelectorAll('.title-index[key]'))h[e.getAttribute('key')]=[...e.closest('tr').children].indexOf(e.closest('th'));
 for(const k of ['OpportunityCode','CustomField17Text','StageIDText','CustomField86','CustomField58'])if(!(k in h))throw Error('Cần hiển thị cột '+k);
 const pg=pager();if(!pg)return null;const total=Number(pg.querySelector('.total-count')?.textContent.replace(/\D/g,'')),range=pg.querySelector('.pager-range-text')?.textContent.trim();
 const rr=[...document.querySelectorAll('tr.jsgrid-row,tr.jsgrid-alt-row')].filter(e=>e.querySelector('a[href*="/crm/opportunity/view-new/"]')).map(e=>{const f=k=>e.children[h[k]]?.textContent.trim()||'',href=e.querySelector('a[href*="/crm/opportunity/view-new/"]').getAttribute('href'),id=href.match(/view-new\/(\d+)\//)?.[1];return {id,campus:f('CustomField17Text'),stage:f('StageIDText'),deposit_ui:f('CustomField86'),expected_ui:f('CustomField58')};});
 if(!Number.isSafeInteger(total)||total>20000||rr.some(r=>!r.id||!date(r[field])?.startsWith(month+'-')))return null;
 const m=String(range).match(/^(\d+)\s*[-–]\s*(\d+)$/);if(total===0&&rr.length===0)return {total,range:'0',first:0,last:0,records:rr};
 if(!m||rr.length!==+m[2]-+m[1]+1)return null;
 return {total,range,first:+m[1],last:+m[2],records:rr};
}
async function settled(field,first){let prior='',same=0;for(let n=0;n<240;n++){if(popup.closed||Date.now()-start>15*60000)throw Error('Đã dừng; chưa xác nhận lưu.');await wait(250);const s=read(field);if(s&&(s.total===0||s.first===first)){const key=JSON.stringify(s);same=key===prior?same+1:0;prior=key;if(same>=6)return s;}else same=0;}throw Error('Bảng CRM chưa tải đủ hoặc ngày không khớp bộ lọc.');}
async function filter(key){
 const filters=()=>[...document.querySelectorAll('li.item-filter')];if(!filters().length)throw Error('Mở bảng Bộ lọc CRM trước khi chạy bookmark.');
 for(let n=0;n<35;n++){const li=filters().find(e=>e.querySelector('input[type="checkbox"]')?.checked);if(!li)break;const label=li.querySelector('span[type="label"]');if(!label)throw Error('Không tắt được bộ lọc cũ');label.click();await wait(200);}
 const li=filters().find(e=>e.querySelector('input[data-pld="'+key+'"]'));if(!li)throw Error('Không thấy bộ lọc '+key);
 li.querySelector('span[type="label"]')?.click();await wait(200);
 const current=filters().find(e=>e.querySelector('input[data-pld="'+key+'"]'));
 const combo=[...current.querySelectorAll('[role="combobox"]')].find(visible);if(!combo)throw Error('Không thấy chọn ngày');combo.click();await wait(150);
 const opt=[...document.querySelectorAll('[role="treeitem"]')].find(e=>visible(e)&&e.textContent.trim()==='Tháng này');if(!opt)throw Error('Không thấy tùy chọn Tháng này');opt.click();await wait(150);
 const active=[...document.querySelectorAll('li.item-filter')].filter(e=>e.querySelector('input[type="checkbox"]')?.checked);
 if(active.length!==1||active[0].querySelector('input[type="checkbox"]').getAttribute('data-pld')!==key)throw Error('Còn bộ lọc khác; chưa đọc');
 const apply=button('Áp dụng');if(!apply||apply.disabled)throw Error('Chưa áp dụng được bộ lọc ngày');apply.click();await wait(1000);
}
async function list(key,field){await filter(key);let s=await settled(field,1),total=s.total;
 if(total>0&&s.first!==1){pager().querySelector('a[title="Trang đầu"]')?.click();s=await settled(field,1);}
 const records=[],ids=new Set();let pages=0;
 for(;;){if(s.total!==total)throw Error('Tổng CRM thay đổi khi đang đọc');
 for(const r of s.records){if(ids.has(r.id))throw Error('Trùng ID; chưa lưu');ids.add(r.id);records.push(r);}pages++;say('Đang đọc '+(key==='CustomField86'?'Ngày đặt cọc':'Lịch nhập học')+': '+records.length+'/'+total+' hồ sơ. Không đổi bộ lọc.');
 if(records.length===total)break;if(records.length>total||!s.records.length)throw Error('Số hồ sơ không khớp');
 const first=s.last+1,next=pager().querySelector('a[title="Trang sau"]');if(!next)throw Error('Thiếu nút trang sau');next.click();s=await settled(field,first);
 }
 return {records,total,pages,complete_pagination:true,filter_key:key,filter_month:month,all_campuses:true,all_stages:true};
}
try{
 say('Đăng nhập NLBA ở cửa sổ mới nếu cần. Bookmark chỉ đọc CRM; tự đổi bộ lọc để đọc đăng ký và lịch trong tháng.');
 while(!ready){if(popup.closed||Date.now()-start>180000)throw Error('Chưa kết nối được NLBA');await wait(300);}
 if(!document.querySelector('h1')?.textContent.includes('Tất cả tuyển sinh'))throw Error('Chọn danh sách Tất cả tuyển sinh để đọc đủ cơ sở/trạng thái');
 const deposit=await list('CustomField86','deposit_ui'),expected=await list('CustomField58','expected_ui');
 const payload={schema:'registration-ui-v1',month,captured_at:new Date().toISOString(),deposit,expected};
 popup.postMessage({type:'NLBA_REG_DATA',nonce,payload},ORIGIN);say('Đã đọc đủ hai danh sách. Đang chờ NLBA lưu và kiểm tra lại…');
 const sent=Date.now();while(!result){if(popup.closed||Date.now()-sent>120000)throw Error('Chưa nhận xác nhận lưu. Xem cửa sổ NLBA trước khi chạy lại.');await wait(300);}
 if(!result.ok)throw Error(result.message);say('ĐÃ CẬP NHẬT ĐĂNG KÝ NLBA\n'+result.message);
}catch(e){say('CHƯA HOÀN TẤT\n'+e.message+'\nKhông coi đây là đã đồng bộ.');}
finally{clearInterval(timer);window.removeEventListener('message',receive);delete window.__NLBA_REG_UI;const b=document.createElement('button');b.textContent='Đóng';b.onclick=()=>box.remove();box.append(document.createElement('br'),b);}
})();
/* Browser-local extraction. No model or remote requests. */
function normalizeBriefDates(raw){return String(raw||'').replace(/\b(\d{1,2})-(\d{1,2})-(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g,(_,d1,m1,d2,m2,y2)=>{const y1=Number(y2)-(Number(m1)*100+Number(d1)>Number(m2)*100+Number(d2)?1:0);return d1+'/'+m1+'/'+y1+' - '+d2+'/'+m2+'/'+y2;});}
function parseBriefPart(raw,folder){
 raw=normalizeBriefDates(raw);
 const lastMatch=(re)=>Array.from(text.matchAll(new RegExp(re.source,re.flags.replace('g','')+'g'))).at(-1)||null;
 const text=raw.normalize('NFC').replace(/[\u2010-\u2015]/g,'-').replace(/\s+/g,' ').trim();
 const out=Object.fromEntries(['goal','campus','parents','message','offer','timing','results','budget','resources'].map(k=>[k,'']));
 out.warnings=[];out.evidence={};
 const set=(key,value,source)=>{out[key]=value;out.evidence[key]=source||value};
 const labelled=(labels)=>{const m=lastMatch(new RegExp('(?:^|[;,.]|\\s)(?:'+labels+')\\s*(?:[:：]|là|sang|thành)?\\s+([^;.!?]+)','i'));return m?m[1].replace(/,\s*(?:campus|cơ sở|đối tượng|thông điệp|ưu đãi|thời gian|mục tiêu|ngân sách|kết quả|tài nguyên).*$/i,'').trim():''};
 const campusNames=['Quảng An','Hoàng Văn Thụ','Thảo Điền','Linh Đàm','Kim Mã','Củ Chi','Tân Thuận','Nguyễn Trọng Tuyển','VSIP Hải Phòng','VSIP HP','VSIP','Phan Chu Trinh','Quang Trung','Quảng Trung','Quốc Tử Giám'];
 const campuses=campusNames.filter(n=>new RegExp(n,'i').test(text)).filter(n=>!(n==='VSIP'&&/VSIP (?:Hải Phòng|HP)/i.test(text)));
 const campusLabel=labelled('campus|cơ sở');if(campuses.length)set('campus',campuses.join(', '));else if(campusLabel)set('campus',campusLabel);
 const event=text.match(/khai trương\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/i);if(event)out.eventDate=event[1].padStart(2,'0')+'/'+event[2].padStart(2,'0')+'/'+event[3];
 const goals=[];for(const [re,value] of [[/thu hút lead|tạo lead|tìm kiếm khách hàng/i,'Thu hút lead'],[/nhận diện/i,'Tăng nhận diện'],[/tương tác/i,'Tăng tương tác'],[/tin nhắn|cuộc trò chuyện/i,'Tăng tin nhắn'],[/tăng\s*(?:đăng ký\s*)?tham quan|mục tiêu\s*[:：]?\s*(?:tăng\s*)?(?:đăng ký\s*)?tham quan/i,'Tăng đăng ký tham quan'],[/mục tiêu\s*[:：]?\s*(?:tăng\s*)?nhập học/i,'Tăng nhập học']])if(re.test(text))goals.push(value);
 const leads=lastMatch(/(?:thu\s*(?:về|hút)|đạt|mong muốn|mục tiêu|kết quả(?: mong muốn)?\s*[:：]?)?\s*(\d[\d.,]*)\s*(lead|lịch\s*(?:hẹn|tham quan)|cuộc trò chuyện|đăng ký tham quan|nhập học|lượt xem)/i);
 if(goals.length)set('goal',goals.join('; '));else if(labelled('mục tiêu')&&!/^quảng cáo\s*:?$/i.test(labelled('mục tiêu')))set('goal',labelled('mục tiêu'));else if(leads)set('goal',/lead/i.test(leads[2])?'Thu hút lead':'Tăng '+leads[2]);
 const age=lastMatch(/(?:con|trẻ|bé)?\s*(?:từ\s*)?(\d+(?:[.,]\d+)?)\s*(?:-|đến|tới)\s*(\d+(?:[.,]\d+)?)\s*(tháng|tuổi|năm)(?:\s*tuổi)?/i);
 if(age)set('parents','Phụ huynh có con '+age[1]+'–'+age[2]+' '+(/tháng/i.test(age[3])?'tháng tuổi':'tuổi'),age[0]);
 else {const oneAge=lastMatch(/(?:con|trẻ|bé)\s*(\d+)\s*(tháng|tuổi)/i);if(oneAge)set('parents','Phụ huynh có con '+oneAge[1]+' '+oneAge[2]);else if(labelled('đối tượng(?: phụ huynh)?'))set('parents',labelled('đối tượng(?: phụ huynh)?'));}
 const concern=lastMatch(/(?:quan tâm|lo ngại|băn khoăn|sợ)\s+([^;.!?]+?)(?=,\s*(?:thu về|ngân sách|thông điệp|mong muốn)|$|[;.!?])/i);if(concern&&out.parents)out.parents+='; '+concern[0];
 const dates=lastMatch(/(?:từ\s*)?(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{4}))?\s*(?:-|đến|tới)\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{4}))?/i);
 const sharedMonth=lastMatch(/(?:từ\s*)?(\d{1,2})\s*(?:-|đến|tới)\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{4}))?/i);
 const pad=v=>String(v).padStart(2,'0');
 const valid=(d,m,y)=>Number(m)>=1&&Number(m)<=12&&Number(d)>=1&&Number(d)<=new Date(Date.UTC(Number(y)||2000,Number(m),0)).getUTCDate();
 if(dates||sharedMonth){let d1,m1,y1,d2,m2,y2;if(dates){[,d1,m1,y1,d2,m2,y2]=dates;y1=y1||y2;y2=y2||y1}else{[,d1,d2,m1,y1]=sharedMonth;m2=m1;y2=y1}
 if(!valid(d1,m1,y1)||!valid(d2,m2,y2))out.warnings.push('Ngày trong brief không hợp lệ; cần sửa trước khi duyệt.');
 else {set('timing',pad(d1)+'/'+pad(m1)+(y1?'/'+y1:'')+' – '+pad(d2)+'/'+pad(m2)+(y2?'/'+y2:''),(dates||sharedMonth)[0]);if(!y1)out.warnings.push('Thời gian chưa có năm; cần xác nhận năm triển khai.');else {out.startISO=y1+'-'+pad(m1)+'-'+pad(d1);out.endISO=y2+'-'+pad(m2)+'-'+pad(d2);if(out.endISO<out.startISO)out.warnings.push('Ngày kết thúc trước ngày bắt đầu; cần xác nhận lại.');}}}
 else if(labelled('thời gian'))set('timing',labelled('thời gian'));
 if(leads)set('results',leads[1]+' '+leads[2].toLowerCase(),leads[0]);else if(labelled('kết quả(?: mong muốn)?'))set('results',labelled('kết quả(?: mong muốn)?'));
 set('message',labelled('thông điệp|nội dung(?: chạy)? quảng cáo'));if(/không\s*(?:có\s*)?ưu đãi/i.test(text))set('offer','Không có ưu đãi');else set('offer',labelled('ưu đãi(?: và điều kiện áp dụng)?'));
 const moneyValue=(n,u)=>Number(n.replace(/\.(?=\d{3}(?:\D|$))/g,'').replace(/,(?=\d{3}(?:\D|$))/g,'').replace(',','.'))*(/triệu|tr/i.test(u)?1000000:/nghìn|ngàn|k/i.test(u)?1000:1);
 const fmt=n=>new Intl.NumberFormat('vi-VN').format(n);
 const cpl=lastMatch(/(\d+(?:[.,]\d+)*)\s*(triệu|nghìn|ngàn|k|tr|đồng|vnd|đ)?\s*(?:\/|mỗi|cho\s*(?:mỗi|1))\s*(lead)/i);
 const total=lastMatch(/(?:tổng ngân sách|ngân sách(?:\s*(?:đề nghị|tổng|khoảng|là))?)\s*[:：]?\s*(\d+(?:[.,]\d+)*)\s*(triệu|nghìn|ngàn|k|tr|đồng|vnd|đ)(?!\w)/i);
 let budget=[];if(cpl){out.targetCPL=moneyValue(cpl[1],cpl[2]||'đ');budget.push('Chi phí mục tiêu: '+fmt(out.targetCPL)+'đ/lead');}
 if(total&&!/^\s*(?:\/|mỗi|cho\s*(?:mỗi|1))\s*lead/i.test(text.slice(total.index+total[0].length))&&!(cpl&&total.index+total[0].length>cpl.index&&total.index<cpl.index+cpl[0].length)){out.totalBudget=moneyValue(total[1],total[2]);budget.push('Tổng ngân sách đề nghị: '+fmt(out.totalBudget)+'đ');}
 if(cpl&&!out.totalBudget){budget.push('Tổng ngân sách: chưa cung cấp');if(leads&&/lead/i.test(leads[2])){out.estimatedBudget=out.targetCPL*Number(leads[1].replace(/[.,]/g,''));budget.push('Quy đổi theo mục tiêu: '+fmt(out.estimatedBudget)+'đ ('+leads[1]+' lead × '+fmt(out.targetCPL)+'đ/lead), chưa phải ngân sách được duyệt');}}
 if(budget.length)set('budget',budget.join('\n'));else set('budget',labelled('ngân sách(?: đề nghị)?'));
 out.resources=folder||((text.match(/https:\/\/[^\s,;]+/i)||[])[0]||'');
 if(/nhận diện/i.test(text)&&leads&&/lead/i.test(leads[2]))out.warnings.push('Brief nêu mục tiêu nhận diện đồng thời yêu cầu '+out.results+'. Cần chốt mục tiêu quảng cáo trước khi lập kế hoạch; chưa tự chọn.');
 return out;
}
// Sequential clauses let a later correction replace just its relevant fields.
function extractBrief(raw,folder){
 const originalDateText=String(raw||'');raw=normalizeBriefDates(raw);
 const out=parseBriefPart(raw,folder);delete out.targetCPL;delete out.totalBudget;delete out.estimatedBudget;
 const pieces=raw.normalize('NFC').split(/\n+|[;]+|[.!?](?=\s+[^\d])|,(?!\d)/).map(x=>x.trim()).filter(Boolean);
 let timingWarnings=[],recognized=[];
 for(let clause of pieces){
  const correction=clause.match(/(?:đổi|sửa|cập nhật|điều chỉnh|thay)(?:\s+[^:;,]*?)?\s+(?:sang|thành|là)\s+(.+)$/i);
  const original=clause;
  if(correction)clause=clause.slice(0,correction.index)+' '+correction[1];
  const p=parseBriefPart(clause,'');const fields=[];
  if(p.campus){if(!/campus|cơ sở|đổi|chỉ|thay|sang|thành/i.test(original)&&clause===p.campus)p.campus=[...new Set([...(out.campus||'').split(', ').filter(Boolean),p.campus])].join(', ');fields.push('campus');}if(p.eventDate)fields.push('eventDate');
  if(p.parents)fields.push('parents');
  if(/mục tiêu|nhận diện|chạy quảng cáo|tương tác|tăng\s+(?:đăng ký\s*)?tham quan|thu hút lead/i.test(clause)&&p.goal)fields.push('goal');
  for(const k of ['message','offer','results'])if(p[k])fields.push(k);
  if(p.timing||/\d\s*\/\s*\d|thời gian/i.test(clause)){
   out.timing=p.timing;out.startISO=p.startISO;out.endISO=p.endISO;
   timingWarnings=p.warnings.filter(x=>/Ngày|Thời gian/i.test(x));fields.push('timing');
  }
  if(p.targetCPL!==undefined){out.targetCPL=p.targetCPL;fields.push('budget');}
  if(p.totalBudget!==undefined){out.totalBudget=p.totalBudget;fields.push('budget');}
  if(p.budget&&!p.targetCPL&&!p.totalBudget){out.budget=p.budget;fields.push('budget');}
  if(p.resources&&!folder){out.resources=p.resources;fields.push('resources');}
  for(const k of fields)if(!['timing','budget','resources'].includes(k)){out[k]=p[k];out.evidence[k]=original;}
  if(fields.length)recognized.push(original);
 }
 const fmt=n=>new Intl.NumberFormat('vi-VN').format(n);const budget=[];
 if(out.targetCPL!==undefined)budget.push('Chi phí mục tiêu: '+fmt(out.targetCPL)+'đ/lead');
 if(out.totalBudget!==undefined)budget.push('Tổng ngân sách đề nghị: '+fmt(out.totalBudget)+'đ');
 delete out.estimatedBudget;
 if(out.targetCPL!==undefined&&out.totalBudget===undefined){budget.push('Tổng ngân sách: chưa cung cấp');const n=out.results.match(/^(\d[\d.,]*)\s+lead$/i);if(n){out.estimatedBudget=out.targetCPL*Number(n[1].replace(/[.,]/g,''));budget.push('Quy đổi theo mục tiêu: '+fmt(out.estimatedBudget)+'đ ('+n[1]+' lead × '+fmt(out.targetCPL)+'đ/lead), chưa phải ngân sách được duyệt');}}
 if(budget.length)out.budget=budget.join('\n');
 out.warnings=timingWarnings;
 if(/nhận diện/i.test(out.goal)&&/lead/i.test(out.results))out.warnings.push('Brief nêu mục tiêu nhận diện đồng thời yêu cầu '+out.results+'. Cần chốt mục tiêu quảng cáo trước khi lập kế hoạch; chưa tự chọn.');
 out.unparsed=pieces.filter(x=>!recognized.includes(x)&&!/^https?:/i.test(x)&&x.length>8);
 if(/^quảng cáo\s*:/i.test(out.goal))out.goal='';if(!out.goal&&/lead/i.test(out.results))out.goal='Thu hút lead';
 out.dateNote=originalDateText!==raw?'Ngày viết gọn được hiểu là '+out.timing+'. Kiểm tra trước khi duyệt.':'';
 out.resources=folder||out.resources;
 return out;
}
if(typeof module==='object'&&module.exports)module.exports={extractBrief};

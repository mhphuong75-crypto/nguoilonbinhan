(function(g){'use strict';g.NLBAReadDesign=async function(sb,id,revision){
 if(!/^[0-9a-f-]{36}$/.test(String(id)))throw Error('Mã poster không hợp lệ.');
 const m=await sb.from('marketing_designs').select('id,mime_type,part_count,source_revision,ready').eq('id',id).single();
 if(m.error||!m.data?.ready)throw Error('Chưa mở được poster hoặc tài khoản chưa có quyền xem.');
 if(revision!=null&&m.data.source_revision!==revision)throw Error('Poster thuộc phiên bản brief cũ.');
 if(!['image/png','image/jpeg','image/webp'].includes(m.data.mime_type))throw Error('Định dạng poster không hợp lệ.');
 const c=await sb.from('marketing_design_chunks').select('part,payload').eq('design_id',id).order('part').limit(200);
 if(c.error||c.data?.length!==m.data.part_count||c.data.some((p,i)=>p.part!==i||!/^([A-Za-z0-9+/=]+)$/.test(p.payload)))throw Error('Poster chưa tải đủ dữ liệu.');
 return 'data:'+m.data.mime_type+';base64,'+c.data.map(p=>p.payload).join('');
};})(typeof window!=='undefined'?window:globalThis);

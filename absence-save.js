(function(g){
'use strict';
const SOURCE='tomia_bao_vang_v1';
const canonical=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
async function save(sb,p,from,through){
 if(p.schema!==SOURCE||p.from!==from||p.through!==through||p.month!==from.slice(0,7)||p.schools.length!==15||new Set(p.schools).size!==15||!p.all_statuses||p.records.length!==p.total_records||new Set(p.records.map(r=>r.school+':'+r.request_id)).size!==p.total_records)throw Error('Báo cáo chưa khớp kỳ hoặc chưa đủ mã đơn/15 cơ sở.');
 const auth=await sb.auth.getUser();if(auth.error||!auth.data?.user||auth.data.user.is_anonymous)throw Error('Cần đăng nhập NLBA rồi chạy lại bookmark.');
 const latest=await sb.from('stg_raw').select('du_lieu').eq('nguon',SOURCE).eq('du_lieu->>month',p.month).order('ts',{ascending:false}).limit(1);if(latest.error)throw latest.error;
 const old=latest.data?.[0]?.du_lieu;if(old&&(old.through>p.through||old.exported_ui>p.exported_ui))throw Error('Bản đang dùng mới hơn file này. Giữ dữ liệu cũ.');
 p.import_method='absence_bookmark_v1';
 const inserted=await sb.from('stg_raw').insert({nguon:SOURCE,du_lieu:p}).select('id').single();if(inserted.error)throw inserted.error;
 const check=await sb.from('stg_raw').select('id,du_lieu').eq('nguon',SOURCE).eq('du_lieu->>month',p.month).order('ts',{ascending:false}).limit(1);if(check.error)throw check.error;
 if(check.data?.[0]?.id!==inserted.data.id||canonical(check.data?.[0]?.du_lieu)!==canonical(p))throw Error('Đã gửi bản lưu nhưng chưa xác minh được bản mới nhất. Kiểm tra NLBA trước khi chạy lại.');
 return {id:inserted.data.id,total:p.total_records};
}
if(typeof module!=='undefined')module.exports={save,canonical};else g.NLBAAbsenceSave={save};
})(typeof window!=='undefined'?window:globalThis);

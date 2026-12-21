import {createClient} from 'npm:@supabase/supabase-js@2.57.4';
import {aggregate} from './registration-core.js';
const origin='https://mhphuong75-crypto.github.io';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS','Vary':'Origin','Content-Type':'application/json'};
Deno.serve(async req=>{
 if(req.headers.get('origin')!==origin)return new Response('Forbidden',{status:403});
 if(req.method==='OPTIONS')return new Response('ok',{headers});
 if(req.method!=='POST')return new Response('Method not allowed',{status:405,headers});
 try{
 const auth=req.headers.get('authorization')||'';
 const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await sb.auth.getUser(auth.replace(/^Bearer\s+/i,''));
 if(error||data.user?.id!=='698aa1a6-85a5-486d-a59b-d9d5d8293efc'||data.user.is_anonymous)return Response.json({error:'Chỉ tài khoản Hiền được đồng bộ nguồn đăng ký'},{status:403,headers});
 const text=await req.text();if(text.length>8000000)throw Error('Bản đọc quá lớn');
 const row=aggregate(JSON.parse(text));
 const existing=await sb.from('nlba_tuyen_sinh_daily_snapshot').select('*').eq('snapshot_ts',row.snapshot_ts).maybeSingle();
 if(existing.error)throw existing.error;
 if(existing.data){if(JSON.stringify(existing.data.data)!==JSON.stringify(row.data)||existing.data.source!==row.source)throw Error('Mốc đồng bộ đã tồn tại với dữ liệu khác');}
 else{const saved=await sb.from('nlba_tuyen_sinh_daily_snapshot').insert(row);if(saved.error)throw saved.error;}
 const check=await sb.from('nlba_tuyen_sinh_daily_snapshot').select('snapshot_ts,source,deposit_rows,expected_rows,union_rows,data').eq('snapshot_ts',row.snapshot_ts).single();
 if(check.error||JSON.stringify(check.data)!==JSON.stringify(row)){
 // JSONB key order is not stable; compare canonical fields and normalized rows.
 if(check.error||check.data.deposit_rows!==row.deposit_rows||check.data.expected_rows!==row.expected_rows||check.data.union_rows!==row.union_rows||check.data.source!==row.source||JSON.stringify(check.data.data.map(x=>[x.campus,x.ngay,x.dat_coc,x.lich_tat_ca,x.du_kien_co_coc,x.du_kien_chua_coc]))!==JSON.stringify(row.data.map(x=>[x.campus,x.ngay,x.dat_coc,x.lich_tat_ca,x.du_kien_co_coc,x.du_kien_chua_coc])))throw Error('Chưa xác minh được bản lưu');
 }
 return Response.json({ok:true,snapshot_ts:row.snapshot_ts,registrations:row.deposit_rows,expected:row.expected_rows},{headers});
 }catch(e){return Response.json({error:e.message||'Chưa lưu được dữ liệu'},{status:400,headers});}
});
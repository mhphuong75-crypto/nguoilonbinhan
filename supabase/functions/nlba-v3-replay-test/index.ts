const env=(n:string)=>Deno.env.get(n)||'';
const base=env('SUPABASE_URL'),legacy=env('SUPABASE_SERVICE_ROLE_KEY');
let keys:string[]=[];try{keys=Object.values(JSON.parse(env('SUPABASE_SECRET_KEYS')||'{}')).filter((x):x is string=>typeof x==='string'&&!!x);}catch{}
const server=keys[0]||legacy,bucket='nlba-video-html5-test',prefix='full15-20261223-03',out='nlba-v3-replay-20261223';
const response=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
async function storage(path:string,body?:unknown,method='GET',upsert=false){return fetch(base+'/storage/v1/'+path,{method,headers:{apikey:server,Authorization:'Bearer '+server,...(body!==undefined?{'Content-Type':'application/json'}:{}),...(upsert?{'x-upsert':'true'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});}
async function state(){const r=await storage('object/'+bucket+'/'+out+'/state.json');if(r.status===404||r.status===400)return null;if(!r.ok)throw Error('state_read_failed');return r.json();}
async function save(v:unknown,overwrite=true){const r=await storage('object/'+bucket+'/'+out+'/state.json',v,'POST',overwrite);if(!r.ok)throw Error('state_write_failed');}
async function sign(name:string){const r=await storage('object/sign/'+bucket+'/'+name,{expiresIn:7200},'POST');if(!r.ok)throw Error('source_sign_failed');const d=await r.json(),s=d.signedURL||d.signedUrl;const u=new URL(s.startsWith('/object/')?'/storage/v1'+s:s,base);if(u.origin!==new URL(base).origin)throw Error('invalid_source_url');return u.href;}
Deno.serve(async req=>{
 if(req.method!=='POST')return response({error:'method_not_allowed'},405);
 const bearer=(req.headers.get('Authorization')||'').match(/^Bearer[ \t]+([^\s]+)[ \t]*$/i)?.[1]||'';
 const credential=req.headers.get('x-nlba-service-key')||bearer;
 if(!credential||![legacy,...keys].some(k=>k&&k===credential))return response({error:'service_authorization_required'},403);
 let b;try{b=await req.json();}catch{return response({error:'invalid_json'},400);}
 try{
 if(!['start','poll','status'].includes(b.action))return response({error:'unsupported_action'},400);
 let st=await state();
 if(b.action==='status')return response({test_only:true,state:st,source:'V3 prepared scenes',sandbox:true});
 const key=env('SHOTSTACK_SANDBOX_API_KEY');if(!key)return response({error:'sandbox_key_missing'},503);
 if(b.action==='start'){
 if(st)return response({test_only:true,state:st,duplicate_prevented:true});
 const r=await storage('object/'+bucket+'/'+prefix+'/render-spec.json');if(!r.ok)throw Error('v3_spec_missing');const spec=await r.json();
 if(spec.output?.size?.width!==1080||spec.output?.size?.height!==1920||spec.timeline?.tracks?.length!==10)throw Error('unexpected_v3_spec');
 const urls:Record<string,string>={};for(let i=1;i<=8;i++)urls['__shot'+i+'__']=await sign(prefix+'/input-shot'+i+'.mp4');urls.__music__=await sign(prefix+'/input-music.mp3');urls.__matte__=await sign(prefix+'/input-matte.mp4');
 function replace(v:any):any{if(Array.isArray(v))return v.map(replace);if(v&&typeof v==='object'){const o:any={};for(const [k,x]of Object.entries(v)){if(k==='src'&&typeof x==='string'){const m=x.match(/input-(shot[1-8]|music|matte)\.(mp4|mp3)/);const token=m?'__'+m[1]+'__':x;if(!urls[token])throw Error('unknown_asset_source');o[k]=urls[token];}else o[k]=replace(x);}return o;}return v;}
 const payload=replace(spec);
 st={phase:'submission_started',created_at:new Date().toISOString(),sandbox:true,source_prefix:prefix};await save(st,false);
 let r2;try{r2=await fetch('https://api.shotstack.io/edit/stage/render',{method:'POST',headers:{'x-api-key':key,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});}catch{return response({error:'submission_uncertain_no_retry'},503);}
 if(!r2.ok){await save({...st,phase:'rejected',http_status:r2.status});return response({error:'sandbox_render_rejected',http_status:r2.status},503);}
 const id=(await r2.json()).response?.id;if(!/^[-a-f0-9]{36}$/.test(id||''))return response({error:'submission_uncertain_no_retry'},503);
 st={...st,phase:'submitted',render_id:id};await save(st);return response({test_only:true,state:st});
 }
 if(!st?.render_id)return response({error:'no_submitted_render'},409);
 if(st.phase==='done')return response({test_only:true,state:st,download_url:await sign(out+'/ME_V3_server_replay.mp4')});
 const r=await fetch('https://api.shotstack.io/edit/stage/render/'+st.render_id,{headers:{'x-api-key':key},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('sandbox_poll_failed');const d=(await r.json()).response;
 if(d.status!=='done'){await save({...st,provider_status:d.status});return response({test_only:true,provider_status:d.status});}
 const u=new URL(d.url);if(u.protocol!=='https:'||!['shotstack-api-stage-output.s3-ap-southeast-2.amazonaws.com','cdn.shotstack.io'].includes(u.hostname))throw Error('untrusted_output');
 const download=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000)});if(!download.ok)throw Error('download_failed');
 const data=new Uint8Array(await download.arrayBuffer());if(data.length>52428800||String.fromCharCode(...data.slice(4,8))!=='ftyp')throw Error('invalid_output');
 const put=await fetch(base+'/storage/v1/object/'+bucket+'/'+out+'/ME_V3_server_replay.mp4',{method:'POST',headers:{apikey:server,Authorization:'Bearer '+server,'Content-Type':'video/mp4','x-upsert':'true'},body:data,signal:AbortSignal.timeout(15000)});if(!put.ok)throw Error('output_save_failed');
 st={...st,phase:'done',bytes:data.length,completed_at:new Date().toISOString()};await save(st);return response({test_only:true,state:st,download_url:await sign(out+'/ME_V3_server_replay.mp4')});
 }catch(e){const code=/^[a-z0-9_]+$/.test(e.message)?e.message:'replay_error';return response({error:code},503);}
});
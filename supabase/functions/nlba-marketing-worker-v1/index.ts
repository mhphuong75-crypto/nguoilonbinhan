import {authorize,safeError,requestFor,validateDirection,renderSpec,readBounded} from './core.js';
const env=(n)=>Deno.env.get(n)||'';
const URL_BASE=env('SUPABASE_URL');
let keys=[];try{keys=Object.values(JSON.parse(env('SUPABASE_SECRET_KEYS')||'{}')).filter(x=>typeof x==='string'&&x.length>0);}catch{}
const LEGACY=env('SUPABASE_SERVICE_ROLE_KEY'),SERVER=keys[0]||LEGACY;
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
async function db(path,body,method='POST'){
 const r=await fetch(URL_BASE+path,{method,headers:{apikey:SERVER,Authorization:'Bearer '+SERVER,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});
 if(!r.ok){let detail;try{detail=await r.json();}catch{}const sqlCode=/^[A-Za-z0-9]{5,12}$/.test(detail?.code||'')?detail.code.toLowerCase():'unknown';throw safeError('database_http_'+r.status+'_'+sqlCode,true);}return r.status===204?null:await r.json();
}
const rpc=(name,body={})=>db('/rest/v1/rpc/'+name,body);
async function ai(step,context){
 if(!env('OPENAI_API_KEY'))throw safeError('openai_key_missing');
 let r;try{r=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+env('OPENAI_API_KEY'),'Content-Type':'application/json'},body:JSON.stringify(requestFor(step,context)),signal:AbortSignal.timeout(45000)});}catch{throw safeError('openai_timeout',true);}
 if(!r.ok)throw safeError('openai_http_'+r.status,r.status===429||r.status>=500);
 const d=await r.json();if(d.status!=='completed')throw safeError('openai_incomplete');
 const text=(d.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('');
 let proposal;try{proposal=JSON.parse(text);}catch{throw safeError('openai_invalid_json');}
 if(!proposal.summary||typeof proposal.proposal!=='string'||!Array.isArray(proposal.questions))throw safeError('openai_invalid_output');
 return {...proposal,...(step==='b_direction'?{media_reading:'metadata_only',production_spec_verified:false}:{}),source_revision:context.brief.revision,model:d.model,usage:d.usage,generated_at:new Date().toISOString(),requires_human_approval:true};
}
async function checkpoint(job,progress){if(!await rpc('marketing_ai_checkpoint',{p_job:job.id,p_lease:job.lease_token,p_progress:progress}))throw safeError('stale_job');}
async function signedMedia(f,brief){
 if(f.consent!==true||f.path.split('/')[1]!==brief.id||!/^[-a-f0-9]{36}\/[-a-f0-9]{36}\/[-a-f0-9]{36}\.(jpg|png|webp|mp4|mov|webm)$/.test(f.path))throw safeError('invalid_media_path');
 const rows=await db('/rest/v1/marketing_briefs?id=eq.'+brief.id+'&revision=eq.'+brief.revision+'&select=id',undefined,'GET');if(rows.length!==1)throw safeError('stale_job');
 const data=await db('/storage/v1/object/sign/marketing-media/'+f.path,{expiresIn:3600});
 const signed=data.signedURL||data.signedUrl;const url=new URL(signed.startsWith('/object/')?'/storage/v1'+signed:signed,URL_BASE);if(url.origin!==new URL(URL_BASE).origin)throw safeError('invalid_media_url');
 return {...f,url:url.href};
}
async function produce(ctx){
 // A detailed B0 storyboard must be grounded in inspected media and supported by
 // the renderer before production is released. Metadata-only drafts cannot render.
 if(ctx.run.outputs.b_direction?.production_spec_verified!==true)throw safeError('storyboard_media_review_required');
 if(!env('SHOTSTACK_API_KEY'))throw safeError('shotstack_key_missing');
 // Default to sandbox until a server operator explicitly configures production.
 const stage=env('SHOTSTACK_ENV')==='production'?'v1':'stage';
 const direction=validateDirection(ctx.run.outputs.b_direction,ctx.brief.media_files||[]);
 const outputs=[...direction.posters.map((p,i)=>({...p,key:'poster_'+(i+1),kind:'image',source_paths:[p.source_path]})),{...direction.video,key:'video',kind:'video'}];
 const progress=ctx.job.progress||{};progress.renders=progress.renders||{};
 for(const output of outputs){
  let saved=progress.renders[output.key];
  if(saved?.path)continue;
  if(saved?.submission_started&&!saved.id)throw safeError('render_submission_uncertain');
  if(!saved?.id){
   const sources=[];for(const path of output.source_paths){const f=ctx.brief.media_files.find(x=>x.path===path);sources.push(await signedMedia(f,ctx.brief));}
   saved={submission_started:true,environment:stage,started_at:new Date().toISOString()};progress.renders[output.key]=saved;
   // Persist before sending: a crash/timeout must never silently bill a duplicate.
   await checkpoint(ctx.job,progress);
   let response;try{response=await fetch('https://api.shotstack.io/edit/'+stage+'/render',{method:'POST',headers:{'x-api-key':env('SHOTSTACK_API_KEY'),'Content-Type':'application/json'},body:JSON.stringify(renderSpec(output.kind,output.headline,sources)),signal:AbortSignal.timeout(15000)});}catch{throw safeError('render_submission_uncertain');}
   if(!response.ok)throw safeError('shotstack_http_'+response.status);
   const data=await response.json();if(!data.response?.id||!/^[-a-f0-9]{36}$/.test(data.response.id))throw safeError('render_submission_uncertain');
   saved.id=data.response.id;await checkpoint(ctx.job,progress);
  }
  if(Date.now()-Date.parse(saved.started_at)>3600000)throw safeError('render_timed_out');
  const response=await fetch('https://api.shotstack.io/edit/'+saved.environment+'/render/'+saved.id,{headers:{'x-api-key':env('SHOTSTACK_API_KEY')},signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw safeError('shotstack_poll_failed',true);
  const status=(await response.json()).response;
  if(status?.status==='failed')throw safeError('shotstack_render_failed');
  if(status?.status!=='done')return null;
  const url=new URL(status.url);if(url.protocol!=='https:'||!['shotstack-api-v1-output.s3-ap-southeast-2.amazonaws.com','cdn.shotstack.io'].includes(url.hostname))throw safeError('untrusted_artifact_host');
  const download=await fetch(url.href,{redirect:'error',signal:AbortSignal.timeout(15000)});if(!download.ok)throw safeError('artifact_download_failed',true);
  const bytes=await readBounded(download);const type=output.kind==='video'?'video/mp4':'image/jpeg';
  if(output.kind==='image'&&!(bytes[0]===255&&bytes[1]===216)||output.kind==='video'&&String.fromCharCode(...bytes.slice(4,8))!=='ftyp')throw safeError('invalid_artifact_content');
  const path=ctx.run.id+'/'+ctx.run.cycle+'/'+output.key+(output.kind==='video'?'.mp4':'.jpg');
  const upload=await fetch(URL_BASE+'/storage/v1/object/marketing-ai-artifacts/'+path,{method:'POST',headers:{apikey:SERVER,Authorization:'Bearer '+SERVER,'Content-Type':type,'x-upsert':'true'},body:bytes,signal:AbortSignal.timeout(15000)});
  if(!upload.ok)throw safeError('artifact_upload_failed',true);
  saved.path=path;saved.type=type;saved.headline=output.headline;saved.caption=output.caption;saved.source_paths=output.source_paths;await checkpoint(ctx.job,progress);
 }
 return {artifacts:Object.values(progress.renders).map(x=>({path:x.path,type:x.type,headline:x.headline,caption:x.caption,source_paths:x.source_paths,environment:x.environment})),source_revision:ctx.brief.revision,rendered_at:new Date().toISOString(),note:'Tư liệu thật, giữ toàn khung, không thêm âm thanh. Chờ Hiền kiểm chất lượng và An Vũ duyệt sản phẩm.'};
}
Deno.serve(async req=>{
 if(req.method!=='POST')return reply({error:'method_not_allowed'},405);
 if(!authorize(req.headers,[LEGACY,...keys]))return reply({error:'service_authorization_required'},403);
 let body;try{body=await req.json();}catch{return reply({error:'invalid_json'},400);}
 try{
  if(body.action==='status')return reply({openai_secret_present:!!env('OPENAI_API_KEY'),shotstack_secret_present:!!env('SHOTSTACK_API_KEY'),shotstack_environment:env('SHOTSTACK_ENV')==='production'?'production':'sandbox',gateway_credential_is_jwt:LEGACY.startsWith('eyJ'),worker_ready:true});
  if(body.action==='configure_cron'){
   // Some hosted projects map the deprecated SERVICE_ROLE env name to sb_secret.
   // A current project anon JWT supplies only the gateway layer; SERVER still authorizes work.
   const gateway=LEGACY.startsWith('eyJ')?LEGACY:(typeof body.gateway_jwt==='string'?body.gateway_jwt:'');
   if(!/^eyJ[A-Za-z0-9_.-]+$/.test(gateway))return reply({error:'gateway_jwt_required'},400);
   const check=await fetch(URL_BASE+'/functions/v1/nlba-marketing-worker-v1',{method:'POST',headers:{Authorization:'Bearer '+gateway,'x-nlba-service-key':SERVER,'Content-Type':'application/json'},body:'{"action":"status"}',signal:AbortSignal.timeout(15000)});
   if(!check.ok)return reply({error:'gateway_verification_failed'},403);
   await rpc('marketing_ai_configure_cron',{p_gateway:gateway,p_server:SERVER});return reply({cron_configured:true});
  }
  if(body.action!=='drain')return reply({error:'unsupported_action'},400);
  const ctx=await rpc('marketing_ai_claim');if(!ctx)return reply({claimed:false});
  const {job,run,brief}=ctx;
  try{
   let result;
   if(job.step==='b_produce')result=await produce(ctx);
   else if(job.step==='d_report')result={summary:'Kế hoạch đã được Đức Anh duyệt. Chờ Đức Anh bật quảng cáo và có dữ liệu kết quả.',source_revision:brief.revision,data_window:null,sources:[],synced_at:null,missing_data:['Chưa ghi nhận quảng cáo đã bật','Chưa có nguồn kết quả gắn đúng chiến dịch và kỳ dữ liệu'],generated_at:new Date().toISOString(),ad_activation:'manual_only',metrics:null};
   else result=await ai(job.step,{brief,previous_outputs:run.outputs,feedback:run.feedback});
   const persisted=await rpc('marketing_ai_finish',{p_job:job.id,p_lease:job.lease_token,p_result:result,p_wait:result===null});
   return reply({claimed:true,step:job.step,persisted,waiting_for_render:result===null});
  }catch(e){
   const code=/^[a-z0-9_]{1,100}$/.test(e.code||'')?e.code:'worker_error';
   await rpc('marketing_ai_finish',{p_job:job.id,p_lease:job.lease_token,p_error:code,p_retry:e.retry===true});
   return reply({claimed:true,step:job.step,error:code},200);
  }
 }catch(e){return reply({error:/^[a-z0-9_]{1,100}$/.test(e.code||'')?e.code:'worker_database_or_config_error'},503);}
});

import {b0PromptVersion,meVideoReferencePack} from './creative-reference.js';
import {authorize,safeError,requestFor,readBounded} from './core.js';
import {storyboardSchema,evidenceSheetSpec,validateStoryboard,storyboardRenderSpec} from './storyboard.js';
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
 context={...context,reference_date:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),timezone:'Asia/Ho_Chi_Minh'};
 const request=requestFor(step,context);
 if(step==='b_direction'){
  request.text.format.schema=storyboardSchema;request.max_output_tokens=6000;
  request.instructions+='\nQuy cách mặc định đã chốt: poster 1080×1350, video 1080×1920, font Open Sans, hai palette xanh/hồng. Dùng chữ ME SCHOOL, chưa giả định có logo chính thức; chỉ hỏi thiếu logo nếu brief bắt buộc logo. Không hỏi lại các lựa chọn kỹ thuật này nếu brief không yêu cầu thay. Bộ dựng hiện chỉ hỗ trợ hai bố cục poster, Open Sans và cắt/fade/dissolve 0.5/1 giây, không âm thanh mới. Nếu brief bắt buộc kỹ thuật khác chưa được hỗ trợ, nêu rõ phần cần bổ sung và ready_for_approval=false, không hứa bộ dựng đã làm được. ready_for_approval nghĩa là đủ bản đề xuất để An Vũ xem và duyệt, không có nghĩa AI đã duyệt hoặc đã xem toàn bộ video. An Vũ là bước quyết định tiếp theo; không lấy việc An Vũ chưa duyệt làm lý do đặt cờ false. Bạn được cung cấp ảnh thật hoặc contact sheet các khung hình của video. Mỗi sheet video có tối đa 6 ô, hàng trên từ trái sang phải rồi hàng dưới, ứng với sample_times theo đúng thứ tự. Chỉ nêu hành động/đồ vật quan sát được; không đoán danh tính, cảm xúc hay lời nói. Không nghe âm thanh. Ghi rõ chỉ xem các khung mẫu, không phải toàn bộ clip. Nếu chưa có đủ tư liệu hoặc brief yêu cầu giọng/âm thanh chưa xác minh, ready_for_approval=false. Không để phần tưởng tượng trở thành observation. Poster dùng ảnh gốc source_time=0 hoặc khung video source_time đúng một sample_time. Chọn headline_top/headline_bottom và palette green/pink; ME SCHOOL là chữ, chưa phải logo chính thức. Video 15 giây, 2–6 cảnh, mỗi cảnh 2–8 giây, tối đa 3 file. source_in và duration phải trong thời lượng gốc; evidence_time đúng một sample_time nằm trong đoạn chọn. timeline_start cảnh đầu=0. Cắt thẳng/cut: transition_seconds=0, cảnh sau bắt đầu khi cảnh trước kết thúc. Fade về nền: transition_seconds=0.5 hoặc 1, không chồng cảnh. Dissolve: chồng hai cảnh đúng transition_seconds=0.5 hoặc 1, nên cảnh sau bắt đầu sớm bấy nhiêu. Cảnh cuối không dissolve; mốc cuối chính xác 15 giây. Trong proposal giải thích từng cảnh và lý do chuyển, dòng chữ, bố cục; không bắt An Vũ viết hướng dẫn kỹ thuật.';
  const {image_inputs,...plain}=context;
  request.input=[{role:'user',content:[{type:'input_text',text:JSON.stringify(plain)},...(image_inputs||[]).map(x=>({type:'input_image',image_url:x.url,detail:'high'}))]}];
 }
 let r;try{r=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+env('OPENAI_API_KEY'),'Content-Type':'application/json'},body:JSON.stringify(request),signal:AbortSignal.timeout(45000)});}catch{throw safeError('openai_timeout',true);}
 if(!r.ok)throw safeError('openai_http_'+r.status,r.status===429||r.status>=500);
 const d=await r.json();if(d.status!=='completed')throw safeError('openai_incomplete');
 const text=(d.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('');
 let proposal;try{proposal=JSON.parse(text);}catch{throw safeError('openai_invalid_json');}
 if(!proposal.summary||typeof proposal.proposal!=='string'||!Array.isArray(proposal.questions))throw safeError('openai_invalid_output');
 return {...proposal,source_revision:context.brief.revision,model:d.model,usage:d.usage,generated_at:new Date().toISOString(),requires_human_approval:true,...(step==='b_direction'?{b0_prompt_version:b0PromptVersion,reference_pack_version:meVideoReferencePack.version,reference_ids:meVideoReferencePack.references.map(x=>x.id)}:{})};
}
async function checkpoint(job,progress){if(!await rpc('marketing_ai_checkpoint',{p_job:job.id,p_lease:job.lease_token,p_progress:progress}))throw safeError('stale_job');}
async function signedMedia(f,brief){
 if(f.consent!==true||f.path.split('/')[1]!==brief.id||!/^[-a-f0-9]{36}\/[-a-f0-9]{36}\/[-a-f0-9]{36}\.(jpg|png|webp|mp4|mov|webm)$/.test(f.path))throw safeError('invalid_media_path');
 const rows=await db('/rest/v1/marketing_briefs?id=eq.'+brief.id+'&revision=eq.'+brief.revision+'&select=id',undefined,'GET');if(rows.length!==1)throw safeError('stale_job');
 const data=await db('/storage/v1/object/sign/marketing-media/'+f.path,{expiresIn:3600});
 const signed=data.signedURL||data.signedUrl;const url=new URL(signed.startsWith('/object/')?'/storage/v1'+signed:signed,URL_BASE);if(url.origin!==new URL(URL_BASE).origin)throw safeError('invalid_media_url');
 return {...f,url:url.href};
}
async function privateArtifact(url,path,type){
 const u=new URL(url);if(u.protocol!=='https:'||!['shotstack-api-v1-output.s3-ap-southeast-2.amazonaws.com','shotstack-api-stage-output.s3-ap-southeast-2.amazonaws.com','cdn.shotstack.io'].includes(u.hostname))throw safeError('untrusted_artifact_host');
 const response=await fetch(u.href,{redirect:'error',signal:AbortSignal.timeout(15000)});if(!response.ok)throw safeError('artifact_download_failed',true);
 const bytes=await readBounded(response);if(type==='image/jpeg'&&!(bytes[0]===255&&bytes[1]===216))throw safeError('invalid_artifact_content');
 const up=await fetch(URL_BASE+'/storage/v1/object/marketing-ai-artifacts/'+path,{method:'POST',headers:{apikey:SERVER,Authorization:'Bearer '+SERVER,'Content-Type':type,'x-upsert':'true'},body:bytes,signal:AbortSignal.timeout(15000)});if(!up.ok)throw safeError('artifact_upload_failed',true);
}
async function inspectSources(ctx){
 const files=ctx.brief.media_files||[],progress=ctx.job.progress||{};progress.inspection=progress.inspection||{};
 if(!files.length)return {manifest:{},images:[]};
 const key=env('SHOTSTACK_SANDBOX_API_KEY');
 for(let i=0;i<files.length;i++){
  const f=files[i];let item=progress.inspection[f.path];if(item?.artifact_path)continue;
  const signed=await signedMedia(f,ctx.brief);
  if(f.type.startsWith('image/')&&f.size<=10000000&&files.filter(x=>x.type.startsWith('image/')).reduce((n,x)=>n+Number(x.size||0),0)<=30000000){progress.inspection[f.path]={name:f.name,type:f.type,bucket:'marketing-media',artifact_path:f.path,duration:null,sample_times:[0],coverage:'Đã gửi ảnh gốc, không suy đoán danh tính/cảm xúc'};await checkpoint(ctx.job,progress);return null;}
  if(!key)throw safeError('shotstack_key_missing');
  if(!item){
   let duration=0,width=0,height=0;
   if(f.type.startsWith('video/')){
    const probe=await fetch('https://api.shotstack.io/edit/stage/probe/'+encodeURIComponent(signed.url),{headers:{'x-api-key':key},signal:AbortSignal.timeout(15000)});if(!probe.ok)throw safeError('media_probe_failed',true);
    const metadata=(await probe.json()).response?.metadata;const stream=metadata?.streams?.find(x=>x.codec_type==='video');duration=Number(stream?.duration||metadata?.format?.duration);width=Number(stream?.width)||0;height=Number(stream?.height)||0;if(!Number.isFinite(duration)||duration<1.05)throw safeError('media_too_short');
   }
   const sheet=evidenceSheetSpec(f,signed.url,duration);
   item={name:f.name,type:f.type,duration,width,height,sample_times:sheet.times,submission_started:true,started_at:new Date().toISOString()};progress.inspection[f.path]=item;await checkpoint(ctx.job,progress);
   let r;try{r=await fetch('https://api.shotstack.io/edit/stage/render',{method:'POST',headers:{'x-api-key':key,'Content-Type':'application/json'},body:JSON.stringify(sheet.spec),signal:AbortSignal.timeout(15000)});}catch{throw safeError('render_submission_uncertain');}
   if(!r.ok){if(r.status<500){delete progress.inspection[f.path];await checkpoint(ctx.job,progress);}throw safeError('inspection_render_http_'+r.status,r.status===429);}
   const id=(await r.json()).response?.id;if(!/^[-a-f0-9]{36}$/.test(id||''))throw safeError('render_submission_uncertain');item.id=id;await checkpoint(ctx.job,progress);return null;
  }
  if(item.submission_started&&!item.id)throw safeError('render_submission_uncertain');
  if(Date.now()-Date.parse(item.started_at)>3600000)throw safeError('render_timed_out');
  const r=await fetch('https://api.shotstack.io/edit/stage/render/'+item.id,{headers:{'x-api-key':key},signal:AbortSignal.timeout(15000)});if(!r.ok)throw safeError('inspection_poll_failed',true);
  const data=(await r.json()).response;if(data?.status==='failed')throw safeError('inspection_render_failed');if(data?.status!=='done')return null;
  const path=ctx.run.id+'/'+ctx.run.cycle+'/inspection-'+i+'.jpg';await privateArtifact(data.url,path,'image/jpeg');
  item.bucket='marketing-ai-artifacts';item.artifact_path=path;item.coverage='Chỉ xem các khung lấy mẫu theo sample_times, chưa xem toàn bộ video, chưa nghe âm thanh';await checkpoint(ctx.job,progress);return null;
 }
 const images=[];for(const item of Object.values(progress.inspection)){
  const d=await db('/storage/v1/object/sign/'+item.bucket+'/'+item.artifact_path,{expiresIn:600});const s=d.signedURL||d.signedUrl;const u=new URL(s.startsWith('/object/')?'/storage/v1'+s:s,URL_BASE);if(u.origin!==new URL(URL_BASE).origin)throw safeError('invalid_media_url');images.push({url:u.href});
 }
 return {manifest:progress.inspection,images};
}
async function developStoryboard(ctx){
 const inspected=await inspectSources(ctx);if(!inspected)return null;
 const result=await ai('b_direction',{brief:ctx.brief,previous_outputs:ctx.run.outputs,feedback:ctx.run.feedback,source_manifest:inspected.manifest,image_inputs:inspected.images,validation_feedback:ctx.job.progress?.storyboard_validation_error||null});
 let valid=false;
 if(result.ready_for_approval){try{validateStoryboard(result,ctx.brief.media_files||[],inspected.manifest);valid=true;}catch(e){
  const progress=ctx.job.progress||{};progress.storyboard_validation_error=e.code||'invalid_storyboard';progress.storyboard_validation_attempts=(progress.storyboard_validation_attempts||0)+1;await checkpoint(ctx.job,progress);
  if(progress.storyboard_validation_attempts<3)throw safeError('storyboard_validation_retry',true);
  result.questions.push('Bản hướng dẫn dựng chưa qua đối chiếu kỹ thuật: '+progress.storyboard_validation_error+'. Cần chỉnh bản B0.');
 }}
 return {...result,source_manifest:inspected.manifest,media_reading:inspected.images.length?'sampled_frames':'metadata_only',audio_reviewed:false,production_spec_verified:valid,reading_scope:'Ảnh thật và các khung mẫu có timecode; chưa xem toàn bộ video, chưa nghe âm thanh. An Vũ cần đối chiếu trước khi duyệt.'};
}
async function produce(ctx){
 // A detailed B0 storyboard must be grounded in inspected media and supported by
 // the renderer before production is released. Metadata-only drafts cannot render.
 if(ctx.run.outputs.b_direction?.production_spec_verified!==true)throw safeError('storyboard_media_review_required');
 const mode=await rpc('marketing_ai_runtime_mode');
 const shotKey=mode==='production'?env('SHOTSTACK_API_KEY'):env('SHOTSTACK_SANDBOX_API_KEY');
 if(mode==='production'){const decisions=await db('/rest/v1/marketing_ai_decisions?run_id=eq.'+ctx.run.id+'&cycle=eq.'+ctx.run.cycle+'&action=eq.production_budget&select=id',undefined,'GET');if(!decisions.length)throw safeError('production_approval_required');}
 if(!shotKey)throw safeError('shotstack_key_missing');
 // Default to sandbox until a server operator explicitly configures production.
 const stage=mode==='production'?'v1':'stage';
 const direction=validateStoryboard(ctx.run.outputs.b_direction,ctx.brief.media_files||[],ctx.run.outputs.b_direction.source_manifest||{});
 const outputs=[...direction.posters.map((p,i)=>({...p,spec:p,key:'poster_'+(i+1),kind:'image',source_paths:[p.source_path]})),{...direction.video,spec:direction.video,key:'video',kind:'video'}];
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
   let response;try{response=await fetch('https://api.shotstack.io/edit/'+stage+'/render',{method:'POST',headers:{'x-api-key':shotKey,'Content-Type':'application/json'},body:JSON.stringify(storyboardRenderSpec(output,sources)),signal:AbortSignal.timeout(15000)});}catch{throw safeError('render_submission_uncertain');}
   if(!response.ok){if(response.status<500){delete progress.renders[output.key];await checkpoint(ctx.job,progress);}throw safeError('shotstack_http_'+response.status,response.status===429);}
   const data=await response.json();if(!data.response?.id||!/^[-a-f0-9]{36}$/.test(data.response.id))throw safeError('render_submission_uncertain');
   saved.id=data.response.id;await checkpoint(ctx.job,progress);
  }
  if(Date.now()-Date.parse(saved.started_at)>3600000)throw safeError('render_timed_out');
  const response=await fetch('https://api.shotstack.io/edit/'+saved.environment+'/render/'+saved.id,{headers:{'x-api-key':shotKey},signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw safeError('shotstack_poll_failed',true);
  const status=(await response.json()).response;
  if(status?.status==='failed')throw safeError('shotstack_render_failed');
  if(status?.status!=='done')return null;
  const url=new URL(status.url);if(url.protocol!=='https:'||!['shotstack-api-v1-output.s3-ap-southeast-2.amazonaws.com','shotstack-api-stage-output.s3-ap-southeast-2.amazonaws.com','cdn.shotstack.io'].includes(url.hostname))throw safeError('untrusted_artifact_host');
  const download=await fetch(url.href,{redirect:'error',signal:AbortSignal.timeout(15000)});if(!download.ok)throw safeError('artifact_download_failed',true);
  const bytes=await readBounded(download);const type=output.kind==='video'?'video/mp4':'image/jpeg';
  if(output.kind==='image'&&!(bytes[0]===255&&bytes[1]===216)||output.kind==='video'&&String.fromCharCode(...bytes.slice(4,8))!=='ftyp')throw safeError('invalid_artifact_content');
  const path=ctx.run.id+'/'+ctx.run.cycle+'/'+output.key+(output.kind==='video'?'.mp4':'.jpg');
  const upload=await fetch(URL_BASE+'/storage/v1/object/marketing-ai-artifacts/'+path,{method:'POST',headers:{apikey:SERVER,Authorization:'Bearer '+SERVER,'Content-Type':type,'x-upsert':'true'},body:bytes,signal:AbortSignal.timeout(15000)});
  if(!upload.ok)throw safeError('artifact_upload_failed',true);
  saved.path=path;saved.type=type;saved.headline=output.headline;saved.caption=output.caption;saved.source_paths=output.source_paths;await checkpoint(ctx.job,progress);
 }
 return {artifacts:Object.values(progress.renders).map(x=>({path:x.path,type:x.type,headline:x.headline,caption:x.caption,source_paths:x.source_paths,environment:x.environment})),source_revision:ctx.brief.revision,rendered_at:new Date().toISOString(),note:'Tư liệu thật, giữ toàn khung, không thêm âm thanh. Chờ An Vũ kiểm tra toàn bộ chất lượng và duyệt sản phẩm.'};
}
Deno.serve(async req=>{
 if(req.method!=='POST')return reply({error:'method_not_allowed'},405);
 if(!authorize(req.headers,[LEGACY,...keys]))return reply({error:'service_authorization_required'},403);
 let body;try{body=await req.json();}catch{return reply({error:'invalid_json'},400);}
 try{
  if(body.action==='status')return reply({openai_secret_present:!!env('OPENAI_API_KEY'),shotstack_secret_present:!!env('SHOTSTACK_API_KEY')||!!env('SHOTSTACK_SANDBOX_API_KEY'),shotstack_sandbox_secret_present:!!env('SHOTSTACK_SANDBOX_API_KEY'),shotstack_production_secret_present:!!env('SHOTSTACK_API_KEY'),shotstack_environment:await rpc('marketing_ai_runtime_mode'),gateway_credential_is_jwt:LEGACY.startsWith('eyJ'),worker_ready:true,b0_prompt_version:b0PromptVersion,reference_pack_version:meVideoReferencePack.version,reference_count:meVideoReferencePack.references.length});
  if(body.action==='configure_cron'){
   // Some hosted projects map the deprecated SERVICE_ROLE env name to sb_secret.
   // A current project anon JWT supplies only the gateway layer; SERVER still authorizes work.
   const gateway=LEGACY.startsWith('eyJ')?LEGACY:(typeof body.gateway_jwt==='string'?body.gateway_jwt:'');
   if(!/^eyJ[A-Za-z0-9_.-]+$/.test(gateway))return reply({error:'gateway_jwt_required'},400);
   const check=await fetch(URL_BASE+'/functions/v1/nlba-marketing-worker-v1',{method:'POST',headers:{Authorization:'Bearer '+gateway,'x-nlba-service-key':SERVER,'Content-Type':'application/json'},body:'{"action":"status"}',signal:AbortSignal.timeout(15000)});
   if(!check.ok)return reply({error:'gateway_verification_failed'},403);
   await rpc('marketing_ai_configure_cron',{p_gateway:gateway,p_server:SERVER});return reply({cron_configured:true});
  }
  if(body.action==='probe_b0_synthetic'){
   // One isolated functional check. Fixed non-sensitive title card, no campaign writes.
   const path='synthetic-title-card';
   const brief={id:'synthetic-check',revision:1,raw_brief:'BÀI THỬ KỸ THUẬT, không phải chiến dịch thật. Tạo 2 poster thẻ chữ từ khung có sẵn và video chữ 15 giây. Nguồn là video thẻ chữ 3 giây; không có trẻ, không cần người hoặc ảnh trường, không thêm âm thanh. Có thể lặp lại đúng đoạn 0–3 giây năm lần để đủ 15 giây, cắt thẳng tại 3/6/9/12 giây; evidence_time=0. Hai poster lấy khung 0 giây, một bố cục câu chính trên, một dưới. Quy cách đã chốt: Open Sans, poster 1080x1350, video 1080x1920, nền hồng/chữ xanh, chữ ME SCHOOL thay logo chính thức; không cần hỏi lại các lựa chọn này. Hãy quan sát ảnh kèm theo rồi mô tả màu nền và chữ thật nhìn thấy. Không cần hỏi thêm về ngân sách/kế hoạch vì đây chỉ là bản dựng Sandbox thử kỹ thuật.',media_files:[{path,name:'Thẻ chữ thử tiếng Việt',type:'video/mp4',size:1000,consent:true}]};
   const manifest={[path]:{name:'Thẻ chữ thử tiếng Việt',type:'video/mp4',duration:3,sample_times:[0],artifact_path:'synthetic-only',coverage:'Một thẻ chữ không chứa dữ liệu cá nhân, dùng cho bài thử kỹ thuật'}};
   const result=await ai('b_direction',{brief,source_manifest:manifest,image_inputs:[{url:'https://shotstack-api-stage-output.s3-ap-southeast-2.amazonaws.com/io6t7v16i5/2d561e85-d02e-4393-b047-45051b83cd95.jpg'}],feedback:'Đề nghị đủ 5 cảnh 3 giây, source_in=0, evidence_time=0, source_paths chỉ synthetic-title-card, transition cut 0.',previous_outputs:{}});
   let valid=false;try{validateStoryboard(result,brief.media_files,manifest);valid=true;}catch{}
   return reply({test_only:true,campaign_written:false,storyboard_valid:valid,result});
  }
  if(body.action==='probe_private_storage'){
   const rows=await db('/rest/v1/marketing_ai_runs?brief_id=eq.aaaaaaaa-0000-4000-8000-000000000021&source_revision=eq.1&select=id',undefined,'GET');if(rows.length!==1)return reply({error:'test_run_missing'},400);
   const path=rows[0].id+'/1/connection-check.jpg';await privateArtifact('https://shotstack-api-stage-output.s3-ap-southeast-2.amazonaws.com/io6t7v16i5/2d561e85-d02e-4393-b047-45051b83cd95.jpg',path,'image/jpeg');
   const d=await db('/storage/v1/object/sign/marketing-ai-artifacts/'+path,{expiresIn:120});const s=d.signedURL||d.signedUrl;const url=new URL(s.startsWith('/object/')?'/storage/v1'+s:s,URL_BASE);
   if(url.origin!==new URL(URL_BASE).origin)return reply({error:'invalid_media_url'},503);
   const r=await fetch(url.href,{signal:AbortSignal.timeout(15000)});return reply({test_only:true,private_upload_ok:true,signed_read_ok:r.ok,content_type:r.headers.get('content-type')});
  }
  if(body.action!=='drain')return reply({error:'unsupported_action'},400);
  const ctx=await rpc('marketing_ai_claim');if(!ctx)return reply({claimed:false});
  const {job,run,brief}=ctx;
  try{
   let result;
   if(job.step==='b_produce')result=await produce(ctx);
   else if(job.step==='b_direction')result=await developStoryboard(ctx);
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

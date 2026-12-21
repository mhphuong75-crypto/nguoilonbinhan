// Fixed Vietnamese glyph check only. Sandbox rendering, no AI assets or child media.
import {evidenceSheetSpec,validateStoryboard,storyboardRenderSpec,sampleTimes} from '../nlba-marketing-worker-v1/storyboard.js';
const env=n=>Deno.env.get(n)||'';
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const sentence='NGƯỜI LỚN BÌNH AN\nBa mẹ cùng con đến trường\nĂ Â Đ Ê Ô Ơ Ư\nắ ằ ẵ ặ · ế ề ễ ệ\nớ ờ ỡ ợ · ứ ừ ữ ự';
const spec=format=>({timeline:{background:'#f8e8eb',fonts:[{src:'https://shotstack-assets.s3-ap-southeast-2.amazonaws.com/fonts/OpenSans-Regular.ttf'}],tracks:[{clips:[{asset:{type:'rich-text',text:sentence,font:{family:'Open Sans',size:38,color:'#18443c'},align:{horizontal:'center',vertical:'middle'}},start:0,length:format==='mp4'?3:1,width:650,height:650,position:'center'}]}]},output:{format,size:{width:720,height:900},fps:24}});
Deno.serve(async req=>{
 if(req.method!=='POST')return json({error:'method_not_allowed'},405);
 let keys=[];try{keys=Object.values(JSON.parse(env('SUPABASE_SECRET_KEYS')||'{}'));}catch{}
 const credential=req.headers.get('x-nlba-service-key')||(req.headers.get('Authorization')||'').match(/^Bearer[ \t]+([^\s]+)[ \t]*$/i)?.[1]||'';
 if(!credential||![env('SUPABASE_SERVICE_ROLE_KEY'),...keys].includes(credential))return json({error:'service_authorization_required'},403);
 const key=env('SHOTSTACK_SANDBOX_API_KEY');if(!key)return json({error:'sandbox_key_missing'},503);
 let body;try{body=await req.json();}catch{return json({error:'invalid_json'},400);}
 try{
  const sourceUrl='https://shotstack-api-stage-output.s3-ap-southeast-2.amazonaws.com/io6t7v16i5/9ddc45e7-5f79-47b5-8967-096f9ee55ff9.mp4';
  if(body.action==='inspect_sample'){
   const probe=await fetch('https://api.shotstack.io/edit/stage/probe/'+encodeURIComponent(sourceUrl),{headers:{'x-api-key':key},signal:AbortSignal.timeout(15000)});if(!probe.ok)return json({error:'probe_http_'+probe.status},502);
   const metadata=(await probe.json()).response?.metadata;const duration=Number(metadata?.format?.duration);const sheet=evidenceSheetSpec({type:'video/mp4'},sourceUrl,duration);
   const r=await fetch('https://api.shotstack.io/edit/stage/render',{method:'POST',headers:{'x-api-key':key,'Content-Type':'application/json'},body:JSON.stringify(sheet.spec),signal:AbortSignal.timeout(15000)});if(!r.ok)return json({error:'sheet_http_'+r.status,details:(await r.text()).replaceAll(key,'[redacted]').slice(0,2000)},502);
   return json({render_id:(await r.json()).response?.id,duration,sample_times:sheet.times});
  }
  if(body.action==='render_b0_sample'&&['poster_1','poster_2','video'].includes(body.kind)){
   const files=[{path:'synthetic-title-card',type:'video/mp4',consent:true}];const manifest={'synthetic-title-card':{artifact_path:'synthetic-only',duration:3,sample_times:sampleTimes(3)}};
   try{validateStoryboard(body.storyboard,files,manifest);}catch{return json({error:'invalid_synthetic_storyboard'},400);}
   const output=body.kind==='video'?{kind:'video',spec:body.storyboard.video}:{kind:'image',spec:body.storyboard.posters[body.kind==='poster_1'?0:1]};
   const r=await fetch('https://api.shotstack.io/edit/stage/render',{method:'POST',headers:{'x-api-key':key,'Content-Type':'application/json'},body:JSON.stringify(storyboardRenderSpec(output,[{...files[0],url:sourceUrl}])),signal:AbortSignal.timeout(15000)});if(!r.ok)return json({error:'storyboard_render_http_'+r.status,details:(await r.text()).replaceAll(key,'[redacted]').slice(0,2000)},502);
   return json({render_id:(await r.json()).response?.id,kind:body.kind});
  }
  if(body.action==='create'&&['jpg','mp4'].includes(body.format)){
   const r=await fetch('https://api.shotstack.io/edit/stage/render',{method:'POST',headers:{'x-api-key':key,'Content-Type':'application/json'},body:JSON.stringify(spec(body.format)),signal:AbortSignal.timeout(20000)});
   if(!r.ok)return json({error:'shotstack_http_'+r.status,details:(await r.text()).replaceAll(key,'[redacted]').slice(0,6000)},502);
   const d=await r.json();return json({environment:'sandbox',format:body.format,render_id:d.response?.id||null,text:sentence});
  }
  if(body.action==='status'&&/^[-a-f0-9]{36}$/.test(body.render_id||'')){
   const r=await fetch('https://api.shotstack.io/edit/stage/render/'+body.render_id,{headers:{'x-api-key':key},signal:AbortSignal.timeout(15000)});
   if(!r.ok)return json({error:'shotstack_http_'+r.status},502);
   const d=(await r.json()).response;return json({environment:'sandbox',render_id:body.render_id,status:d?.status||null,url:d?.status==='done'?d.url:null});
  }
  return json({error:'unsupported_action'},400);
 }catch{return json({error:'provider_timeout_do_not_resubmit_automatically'},502);}
});

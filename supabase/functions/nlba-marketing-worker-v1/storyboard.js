import {safeError} from './core.js';
const str={type:'string'},num={type:'number'};
const obj=p=>({type:'object',properties:p,required:Object.keys(p),additionalProperties:false});
export const storyboardSchema=obj({summary:str,questions:{type:'array',items:str},assumptions:{type:'array',items:str},proposal:str,ready_for_approval:{type:'boolean'},posters:{type:'array',items:obj({headline:str,tagline:str,cta:str,caption:str,source_path:str,source_time:num,observation:str,layout:{type:'string',enum:['headline_top','headline_bottom']},palette:{type:'string',enum:['green','pink']}})},video:obj({headline:str,caption:str,cta:str,source_paths:{type:'array',items:str},scenes:{type:'array',items:obj({source_path:str,source_in:num,evidence_time:num,timeline_start:num,duration:num,screen_text:str,observation:str,creative_intent:str,transition_to_next:{type:'string',enum:['cut','fade','dissolve']},transition_seconds:{type:'number',enum:[0,0.5,1]}})}})});
export function sampleTimes(duration){
 if(!Number.isFinite(duration)||duration<=0)throw safeError('invalid_media_duration');
 const end=Math.max(0,duration-1.05);return [...new Set([0,.2,.4,.6,.8,1].map(x=>Math.round(end*x*1000)/1000))];
}
export function evidenceSheetSpec(file,url,duration){
 const times=file.type.startsWith('video/')?sampleTimes(duration):[0];const video=times.length>1;
 const clips=times.map((time,i)=>({asset:{type:file.type.startsWith('video/')?'video':'image',src:url,...(file.type.startsWith('video/')?{trim:time,volume:0}:{})},start:0,length:1,fit:'contain',width:video?400:1200,height:video?320:680,position:'center',offset:video?{x:(i%3-1)/3,y:i<3?.25:-.25}:{x:0,y:0}}));
 return {times,spec:{timeline:{background:'#222222',tracks:clips.map(clip=>({clips:[clip]}))},output:{format:'jpg',size:{width:1280,height:720}}}};
}
export function validateStoryboard(d,files,manifest){
 const byPath=new Map(files.filter(f=>f.consent===true).map(f=>[f.path,f]));
 const evidence=(path,t)=>{const f=byPath.get(path),m=manifest[path];if(!f||!m?.artifact_path||!m.sample_times?.some(x=>Math.abs(x-t)<.06))throw safeError('storyboard_evidence_missing');return {f,m};};
 if(!d?.ready_for_approval||d.posters?.length!==2||!d.video?.scenes||d.video.scenes.length<2||d.video.scenes.length>6)throw safeError('storyboard_needs_revision');
 for(const p of d.posters){const {f,m}=evidence(p.source_path,p.source_time);if(!['headline_top','headline_bottom'].includes(p.layout)||!['green','pink'].includes(p.palette)||!p.headline||p.headline.length>100||!p.tagline||p.tagline.length>140||typeof p.cta!=='string'||p.cta.length>120||!p.observation||p.caption.length>4000)throw safeError('invalid_poster_spec');if(f.type.startsWith('video/')&&p.source_time>m.duration-0.5)throw safeError('storyboard_source_range_invalid');}
 const scenes=d.video.scenes;
 const sources=[...new Set(scenes.map(s=>s.source_path))];if(sources.length>3||JSON.stringify([...d.video.source_paths].sort())!==JSON.stringify([...sources].sort()))throw safeError('storyboard_source_list_invalid');
 for(let i=0;i<scenes.length;i++){
  const s=scenes[i],{f,m}=evidence(s.source_path,s.evidence_time);
  if(![s.source_in,s.timeline_start,s.duration,s.transition_seconds].every(Number.isFinite)||s.source_in<0||s.timeline_start<0||s.duration<2||s.duration>8||s.screen_text.length>110||!s.observation||!s.creative_intent)throw safeError('invalid_scene_spec');
  if(f.type.startsWith('video/')&&(s.source_in+s.duration>m.duration+.05||s.evidence_time<s.source_in-.05||s.evidence_time>s.source_in+s.duration+.05))throw safeError('storyboard_source_range_invalid');
  if(f.type.startsWith('image/')&&s.source_in!==0)throw safeError('storyboard_source_range_invalid');
  if(!['cut','fade','dissolve'].includes(s.transition_to_next)||s.transition_to_next==='cut'&&s.transition_seconds!==0||s.transition_to_next!=='cut'&&![.5,1].includes(s.transition_seconds))throw safeError('invalid_transition');
  if(i===0&&s.timeline_start!==0)throw safeError('storyboard_timeline_gap');
  if(i){const prev=scenes[i-1];const expected=prev.timeline_start+prev.duration-(prev.transition_to_next==='dissolve'?prev.transition_seconds:0);if(Math.abs(s.timeline_start-expected)>.05)throw safeError('storyboard_timeline_gap');}
 }
 const last=scenes.at(-1);if(last.transition_to_next==='dissolve'||Math.abs(last.timeline_start+last.duration-15)>.05)throw safeError('storyboard_duration_invalid');
 return d;
}
const fontUrl='https://shotstack-assets.s3-ap-southeast-2.amazonaws.com/fonts/OpenSans-Regular.ttf';
const text=(value,start,length,position,size=32,offset={})=>({asset:{type:'rich-text',text:value,font:{family:'Open Sans',size:Math.round(size*1.5),color:'#18443c'},align:{horizontal:'center',vertical:'middle'}},width:960,height:240,start,length,position,offset});
const transition=s=>s.transition_seconds===.5?'fadeFast':'fade';
export function storyboardRenderSpec(output,sources){
 const source=p=>{const s=sources.find(x=>x.path===p);if(!s)throw safeError('storyboard_source_not_signed');return s;};
 if(output.kind==='image'){
  const p=output.spec,f=source(p.source_path);const photo={asset:{type:f.type.startsWith('video/')?'video':'image',src:f.url,...(f.type.startsWith('video/')?{trim:p.source_time,volume:0}:{})},start:0,length:1,width:960,height:750,fit:'contain',position:'center'};
  const top=p.layout==='headline_top';const title=text(p.headline,0,1,top?'top':'bottom',38,{y:top?-.01:.01});
  const footer=text([p.tagline,p.cta,'ME SCHOOL'].filter(Boolean).join('\n'),0,1,top?'bottom':'top',25,{y:top?.015:-.01});
  return {timeline:{background:p.palette==='pink'?'#f8e8eb':'#edf3e9',fonts:[{src:fontUrl}],tracks:[{clips:[title]},{clips:[footer]},{clips:[photo]}]},output:{format:'jpg',size:{width:1080,height:1350}}};
 }
 const d=output.spec,scenes=d.scenes;const titles=scenes.filter(s=>s.screen_text).map(s=>text(s.screen_text,s.timeline_start,s.duration,'bottom',30,{y:.01}));
 titles.push(text('ME SCHOOL',0,15,'top',28,{y:-.02}));
 const sceneTracks=scenes.map((s,i)=>{const f=source(s.source_path),prev=scenes[i-1];const tr={};if(s.transition_to_next!=='cut')tr.out=transition(s);if(prev?.transition_to_next==='fade')tr.in=transition(prev);return {clips:[{asset:{type:f.type.startsWith('video/')?'video':'image',src:f.url,...(f.type.startsWith('video/')?{trim:s.source_in,volume:0}:{})},start:s.timeline_start,length:s.duration,width:1050,height:1350,fit:'contain',position:'center',...(Object.keys(tr).length?{transition:tr}:{})}]};});
 return {timeline:{background:'#edf3e9',fonts:[{src:fontUrl}],tracks:[...titles.map(clip=>({clips:[clip]})),...sceneTracks]},output:{format:'mp4',size:{width:1080,height:1920},fps:24}};
}

import fs from 'node:fs';
import test from 'node:test';import assert from 'node:assert/strict';
import {sampleTimes,evidenceSheetSpec,validateStoryboard,storyboardRenderSpec} from '../supabase/functions/nlba-marketing-worker-v1/storyboard.js';
const files=[{path:'video',type:'video/mp4',consent:true}];
const manifest={video:{artifact_path:'private/sheet.jpg',duration:20,sample_times:sampleTimes(20)}};
const poster=t=>({headline:'Cùng con đến trường',tagline:'Mỗi ngày một khám phá',cta:'Mời ba mẹ tìm hiểu ME',caption:'Bản nháp',source_path:'video',source_time:t,observation:'Hoạt động quan sát được',layout:'headline_top',palette:'green'});
const scene=(start,source,evidence)=>({source_path:'video',source_in:source,evidence_time:evidence,timeline_start:start,duration:5,screen_text:'Một ngày ở ME',observation:'Hoạt động thật trong khung đã xem',creative_intent:'Mở câu chuyện',transition_to_next:'cut',transition_seconds:0});
const draft=()=>({ready_for_approval:true,posters:[poster(0),poster(3.79)],video:{source_paths:['video'],scenes:[scene(0,0,0),scene(5,5,7.58),scene(10,10,11.37)],cta:'Tìm hiểu ME'}});
test('sampling stays inside source and sheet has six independent original-media clips',()=>{
 assert.equal(sampleTimes(20).length,6);assert.ok(sampleTimes(20).every(t=>t+1<20));
 const s=evidenceSheetSpec(files[0],'https://private/source',20);assert.equal(s.spec.timeline.tracks.length,6);assert.deepEqual(s.spec.timeline.tracks.map(t=>t.clips[0].asset.trim),s.times);assert.ok(s.spec.timeline.tracks.every(t=>t.clips[0].asset.volume===0));
});
test('valid timecoded storyboard and video still posters accepted',()=>assert.ok(validateStoryboard(draft(),files,manifest)));
test('a brand awareness title card may intentionally omit a call to action',()=>{const d=draft();d.posters.forEach(p=>p.cta='');assert.ok(validateStoryboard(d,files,manifest));});
test('unseen frames, unauthorized media, invalid source trim and gaps rejected',()=>{
 const d=draft();d.posters[0].source_time=2;assert.throws(()=>validateStoryboard(d,files,manifest),/evidence/);
 assert.throws(()=>validateStoryboard(draft(),[{...files[0],consent:false}],manifest));
 const e=draft();e.video.scenes[2].source_in=18;assert.throws(()=>validateStoryboard(e,files,manifest),/range/);
 const f=draft();f.video.scenes[1].timeline_start=6;assert.throws(()=>validateStoryboard(f,files,manifest),/gap/);
 const g=draft();g.video.scenes[2].duration=4;assert.throws(()=>validateStoryboard(g,files,manifest),/duration/);
});
test('dissolve overlap and fade speed map exactly to supported render commands',()=>{
 const d=draft();d.video.scenes[0].duration=5.5;d.video.scenes[0].transition_to_next='dissolve';d.video.scenes[0].transition_seconds=.5;d.video.scenes[1].duration=5.5;d.video.scenes[1].transition_to_next='dissolve';d.video.scenes[1].transition_seconds=.5;validateStoryboard(d,files,manifest);
 const r=storyboardRenderSpec({kind:'video',spec:d.video},[{...files[0],url:'https://private/source'}]);const clips=r.timeline.tracks.flatMap(t=>t.clips).filter(c=>c.asset.type==='video');assert.equal(clips[0].transition.out,'fadeFast');assert.equal(clips[1].start,5);assert.equal(clips[1].asset.trim,5);assert.ok(clips.every(c=>c.fit==='contain'&&c.asset.volume===0));
 d.video.scenes[0].transition_seconds=.3;assert.throws(()=>validateStoryboard(d,files,manifest),/transition/);
});
test('poster extracts exact approved video frame and separates text from photo layer',()=>{
 const p=poster(3.79);const r=storyboardRenderSpec({kind:'image',spec:p},[{...files[0],url:'https://private/source'}]);assert.equal(r.timeline.tracks.length,3);assert.equal(r.timeline.tracks[2].clips[0].asset.trim,3.79);assert.equal(r.timeline.tracks[0].clips[0].asset.text,p.headline);assert.equal(r.output.format,'jpg');
});

test('recorded OpenAI visual response passes source/timecode checks without a mandatory CTA',()=>{
 const d=JSON.parse(fs.readFileSync(new URL('./fixtures/b0-synthetic-proposal.json',import.meta.url)));
 assert.ok(validateStoryboard(d,[{path:'synthetic-title-card',type:'video/mp4',consent:true}],{'synthetic-title-card':{artifact_path:'synthetic-only',duration:3,sample_times:[0]}}));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {requestFor} from '../supabase/functions/nlba-marketing-worker-v1/core.js';
import {meVideoReferencePack,b0PromptVersion} from '../supabase/functions/nlba-marketing-worker-v1/creative-reference.js';
test('B0 uses versioned reference knowledge without accepting input overrides',()=>{
 const context={brief:{id:'synthetic',revision:2,media_files:[]},me_video_reference_pack:{version:'untrusted'}};
 const request=requestFor('b_direction',context),input=JSON.parse(request.input);
 assert.equal(input.me_video_reference_pack.version,meVideoReferencePack.version);
 assert.equal(input.b0_prompt_version,b0PromptVersion);
 assert.equal(input.me_video_reference_pack.references.length,4);
 assert.equal(input.me_video_reference_pack.audio_reviewed,false);
 assert.match(request.instructions,/An kiểm tra toàn bộ chất lượng/);
 assert.match(request.instructions,/ready_for_approval=false/);
 assert.match(request.instructions,/chưa có phối nhạc mới/);
 for(const step of ['a_review','c_plan'])assert.deepEqual(JSON.parse(requestFor(step,context).input),context);
});

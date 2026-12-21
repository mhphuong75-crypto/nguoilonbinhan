const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('marketing-workflow.js','utf8');
async function panelFor(stage,roles,outputs={}){
 const note={value:'Ngân sách và lịch đã kiểm tra'},message={textContent:''},panel={innerHTML:'',isConnected:true,querySelector:s=>s==='[data-ai-message]'?message:note},legacy={style:{}};
 const run={id:'run',brief_id:'brief',source_revision:2,cycle:1,version:7,stage,outputs};const calls=[];let pendingPoll,holdJobs=false,resolveJobs;
 const sb={from(table){const data=table==='marketing_ai_runs'?structuredClone(run):table==='marketing_ai_roles'?roles.map(role=>({role})):[];return {select(){return this},eq(){return this},order(){return this},maybeSingle(){return Promise.resolve({data})},then(resolve){if(table==='marketing_ai_jobs'&&holdJobs)resolveJobs=resolve;else resolve({data})}}},async rpc(name,args){if(name==='marketing_ai_my_roles')return {data:roles.map(role=>({role}))};calls.push({name,args});return {error:null}}};
 const context={document:{querySelector:s=>s==='[data-ai-panel]'?panel:legacy},setTimeout(fn){pendingPoll=fn;return 1},clearTimeout(){}};vm.createContext(context);vm.runInContext(source,context);await context.NLBAMarketingWorkflow.mount(sb,{id:'brief',revision:2,media_files:[]});return {panel,legacy,calls,run,poll:()=>pendingPoll(),deferJobs:()=>{holdJobs=true},releaseJobs:()=>{holdJobs=false;resolveJobs?.({data:[]})}};
}
test('each human gate belongs to the right role and hides the legacy shortcuts',async()=>{
 for(const [stage,role,action] of [['awaiting_direction','creative','direction'],['awaiting_production_budget','budget','production_budget'],['awaiting_quality','quality','quality'],['awaiting_product','creative','product'],['awaiting_plan','budget','plan']]){
  const good=await panelFor(stage,[role]);assert.ok(good.panel.innerHTML.includes('data-ai-action="'+action+'"'));assert.equal(good.legacy.style.display,'none');
  const wrong=await panelFor(stage,[]);assert.ok(!wrong.panel.innerHTML.includes('data-ai-action="'+action+'"'));
 }
});
test('approval sends the current run version, does not change the campaign in client',async()=>{
 const {panel,calls}=await panelFor('awaiting_direction',['creative']);const button={dataset:{aiAction:'direction'},isConnected:true};
 await panel.onclick({target:{closest:()=>button},stopPropagation(){}});
 assert.equal(calls.length,1);assert.equal(calls[0].name,'marketing_ai_decide');assert.equal(calls[0].args.p_version,7);assert.equal(calls[0].args.p_run,'run');
});
test('processing and report state have no autoapprove or activation button',async()=>{
 for(const stage of ['a_review','b_direction','b_produce','c_plan','d_report','report_ready']){
  const {panel}=await panelFor(stage,['creative','budget','quality']);for(const action of ['direction','production_budget','quality','product','plan','activate'])assert.ok(!panel.innerHTML.includes('data-ai-action="'+action+'"'));
 }
});

test('metadata-only B0 cannot expose a production approval button',async()=>{
 const {panel}=await panelFor('awaiting_direction',['creative'],{b_direction:{production_spec_verified:false,posters:[],video:{}}});
 assert.ok(!panel.innerHTML.includes('data-ai-action="direction"'));assert.ok(panel.innerHTML.includes('Chưa mở duyệt để sản xuất'));
});
test('a click during refresh approves only the version actually displayed',async()=>{
 const h=await panelFor('awaiting_direction',['creative']);h.run.version=8;h.deferJobs();const reading=h.poll();await new Promise(resolve=>setImmediate(resolve));
 const button={dataset:{aiAction:'direction'},isConnected:true};await h.panel.onclick({target:{closest:()=>button},stopPropagation(){}});
 assert.equal(h.calls[0].args.p_version,7);h.releaseJobs();await reading;
});

const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function fakeRoot(){const nodes={};const r={html:'',renders:0,querySelectorAll(){return []},querySelector(s){return nodes[s]||null},set innerHTML(v){this.html=v;this.renders++},get innerHTML(){return this.html}};r.nodes=nodes;nodes['[data-mc-raw]']={value:'Brief chưa lưu của chị An'};nodes['[data-mc-folder]']={value:''};nodes['[data-mc-msg]']={textContent:''};nodes['[data-mc-upload-msg]']={textContent:''};nodes['[data-mc="save"]']={disabled:false};nodes['[data-mc-files]']={clicks:0,click(){this.clicks++}};return r;}
(async()=>{
 let target=fakeRoot(),loads=0;const document={getElementById(){return target}};const c={URL,document};vm.createContext(c);vm.runInContext(fs.readFileSync('marketing-create.js','utf8'),c);const m=c.NLBAMarketing;
 let email='anvu@meschool.vn',uid='22222222-2222-4222-8222-222222222222';const client={auth:{async getUser(){return {data:{user:{id:uid,email}}}}},async rpc(){return {data:'duyet'}},from(){return {select(){return this},order(){return this},async limit(){loads++;return {data:[],error:null}}}}};
 await m.mount(client);
 const input=files=>({files,matches:s=>s==='[data-mc-files]'});
 target.onchange({target:input([{name:'anh.png',size:128,type:'image/png'}])});
 assert(target.html.includes('anh.png'));assert(target.html.includes('Đã chọn 1 file'));assert(target.html.includes('data-mc-selected'));assert(target.html.includes('multiple hidden'));
 const root1=target,renderCount=target.renders;
 await m.mount(client);assert.equal(target.renders,renderCount,'same-root remount must not destroy picker/input');assert.equal(loads,1,'background redraw must not reload/reset active editor');assert(target.html.includes('anh.png'));
 assert.equal(m.preserveRoot(email),root1);assert.equal(m.preserveRoot('stranger@meschool.vn'),null);
 target=fakeRoot();await m.mount(client);assert(target.html.includes('anh.png'),'new-root remount must preserve waiting files');assert(target.html.includes('Brief chưa lưu của chị An'));
 target.onchange({target:input([{name:'iphone.heic',size:128,type:'image/heic'},{name:'hop-le.jpg',size:128,type:'image/jpeg'}])});assert(target.html.includes('iphone.heic'));assert(target.html.includes('File không nhận'));assert(target.html.includes('hop-le.jpg'));assert(target.html.includes('Đã chọn 2 file'));
 const before=target.renders;await target.onclick({target:{closest(){return {dataset:{mc:'choose-files'}}}}});assert.equal(target.nodes['[data-mc-files]'].clicks,1);assert.equal(target.renders,before,'opening picker must not render/detach its input');
 uid='33333333-3333-4333-8333-333333333333';email='stranger@meschool.vn';target=fakeRoot();target.nodes['[data-mc-raw]'].value='';await m.mount(client);assert(!target.html.includes('hop-le.jpg'),'session change must clear previous files');
 const html=fs.readFileSync('index.html','utf8');assert(html.includes('preserveRoot?.($("who")?.textContent)'));assert(html.includes('placeholder.replaceWith(marketingDraftRoot)'));
 console.log('PASS: selected filenames/count, hidden empty native label, partial validation errors, same/new-root remount, preserved draft, picker stays attached, session isolation, dashboard DOM preservation');
})().catch(e=>{console.error(e);process.exitCode=1});

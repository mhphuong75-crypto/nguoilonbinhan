const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync(__dirname + '/../tomia-rolling-30d.js', 'utf8').replace('__START_DATE__', '2026-01-01');
const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
let historyReads = 0;
let uploaded = false;
let logged = false;
let requested = [];
let synced = [];
let waits = [];
const box = {style: {}, remove() {}, textContent: ''};
function row(from, to, name) {
  return {querySelectorAll() {return ['', 'Báo cáo tổng', 'Hiền', from, to, '11/11/2026 21:00'].map(textContent => ({textContent}));},
    querySelector() {return {getAttribute() {return 'https://bucket.s3.amazonaws.com/' + name + '.xlsx?signature=one';}};}};
}
const context = {console, URL, URLSearchParams, Uint8Array, Blob, Date, Set, Map, Promise,
  AbortSignal, window: {}, location: {hostname: 'hq.tomia.app', origin: 'https://hq.tomia.app'},
  alert(message) {throw Error(message);}, confirm() {return false;},
  document: {querySelector() {return {content: 'test-token'};}, createElement() {return box;}, body: {appendChild() {}}},
  setTimeout(fn, milliseconds) {if (milliseconds <= 300000) { waits.push(milliseconds); fn(); }},
  DOMParser: class {parseFromString(value) {return {querySelector(selector) {return selector === 'table' ? {} : null;},
    querySelectorAll() {return value === 'before' ? [] : [row('2025-01-01', today, 'unrelated'), ...requested.map((r,i)=>row(r.from,r.to,'correct'+i))];}};}},
  async fetch(url, options = {}) {
    if (String(url).includes('/export-history')) {historyReads++; return {ok: true, redirected: false, text: async () => historyReads === 1 ? 'before' : 'after'};}
    if (String(url).includes('/sync-metrics')) {synced.push(new URLSearchParams(options.body).get('month')); return {ok:true,text:async()=>'{}'};}
    if (String(url) === '/campus/dashboard-all/export') {
      const body=new URLSearchParams(options.body); const from=body.get('from_date'),to=body.get('to_date'); assert.ok((Date.parse(to)-Date.parse(from))/86400000<180); requested.push({from,to});
      return {ok: true, text: async () => '{}'};
    }
    if (/\/correct\d+\.xlsx/.test(String(url))) return {ok: true, blob: async () => new Blob([new Uint8Array([80, 75, 3, 4, 1])])};
    if (String(url).includes('/unrelated.xlsx')) throw Error('Selected wrong period');
    if (String(url).includes('/storage/v1/object/')) {uploaded = true; return {ok: true};}
    if (String(url).includes('/rest/v1/stg_raw')) {logged = true; return {ok: true};}
    throw Error('Unexpected request: ' + url);
  }
};
(async () => {
  await vm.runInNewContext(source, context);
  assert.equal(requested[0].from,new Date(Date.parse(today+'T00:00:00Z')-29*86400000).toISOString().slice(0,10)); assert.equal(requested.at(-1).to,today); for(let i=1;i<requested.length;i++) assert.equal(Date.parse(requested[i].from)-Date.parse(requested[i-1].to),86400000); assert.equal(synced.length, new Set([requested[0].from.slice(0,7),today.slice(0,7)]).size); assert.ok(waits.includes(300000)); assert.equal(uploaded, true, box.textContent);
  assert.equal(logged, true);
  assert.match(box.textContent, /chưa xác nhận đã nhập đủ sự cố/);
  assert.equal(context.window.__nlbaTomiaFullSync, undefined);
  console.log('PASS: full period, reject unrelated export, Excel signature, upload/log, honest pending-import result');
})();

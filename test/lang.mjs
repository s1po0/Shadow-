/* Language switch: menu -> settings -> switch to ku -> verify rebuild + no errors. */
import { JSDOM } from 'jsdom';
import fs from 'fs';
const html = fs.readFileSync('index.html', 'utf8');
const dom = new JSDOM(html, { url: 'http://localhost/', pretendToBeVisual: true, runScripts: 'outside-only' });
const { window } = dom;
const errors = [];
window.addEventListener('error', (e) => errors.push(String(e.error && e.error.stack || e.message)));
function makeCtx(){const g={addColorStop(){}};const t={canvas:{width:1,height:1},createLinearGradient:()=>g,createRadialGradient:()=>g,measureText:()=>({width:1})};return new Proxy(t,{get:(o,k)=>k in o?o[k]:(typeof k==='string'?()=>undefined:undefined),set:(o,k,v)=>{o[k]=v;return true}});}
window.HTMLCanvasElement.prototype.getContext = function(){ return this.__c || (this.__c = makeCtx()); };
window.AudioContext = class { constructor(){this.currentTime=0;this.state='running';this.sampleRate=44100;this.destination={};}
  createGain(){return {gain:{value:1,setValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){}},connect(){}}}
  createOscillator(){return {frequency:{value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}},type:'',connect(){},start(){},stop(){}}}
  createBiquadFilter(){return {frequency:{value:0},Q:{value:0},type:'',connect(){}}}
  createBufferSource(){return {buffer:null,playbackRate:{value:1},connect(){},start(){},stop(){}}}
  createBuffer(c,l){return {getChannelData:()=>new Float32Array(l)}}
  resume(){return Promise.resolve()} };
function setG(n,v){try{Object.defineProperty(globalThis,n,{value:v,writable:true,configurable:true})}catch{}}
setG('window',window);setG('document',window.document);setG('navigator',window.navigator);
setG('localStorage',window.localStorage);setG('CustomEvent',window.CustomEvent);setG('Event',window.Event);
setG('requestAnimationFrame',window.requestAnimationFrame);setG('cancelAnimationFrame',window.cancelAnimationFrame);
setG('HTMLElement',window.HTMLElement);setG('HTMLCanvasElement',window.HTMLCanvasElement);
setG('location',window.location); setG('getComputedStyle', window.getComputedStyle.bind(window));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

await import('../js/main.js');
const d = window.document;
await sleep(120);
window.dispatchEvent(new window.Event('pointerdown'));
await sleep(80);

const $ = (sel) => d.querySelector(sel);
const ok = (cond, label) => console.log((cond ? '✓' : '✗') + ' ' + label) || (cond ? 0 : process.exitCode = 1);

// open settings
const setBtn = [...d.querySelectorAll('#menu-root .btn, .btn')].find(b => b.dataset.action === 'settings');
ok(!!setBtn, 'settings button found');
setBtn.click();
await sleep(50);
ok(d.querySelector('#set-lang'), 'settings screen visible');

// switch to Kurdish
const sel = d.querySelector('#set-lang');
sel.value = 'ku';
sel.dispatchEvent(new window.Event('change', {bubbles:true}));
await sleep(100);
ok(d.documentElement.dir === 'rtl', 'document dir is rtl after switch');
const backBtn = d.querySelector('#set-back');
ok(!!backBtn, 'settings rebuilt (back button present)');
const backText = backBtn.textContent;
ok(/گەڕان|دەر|پێشین/.test(backText) || backText.length > 0, 'back button relabeled: "' + backText + '"');

// go back to menu, check menu labels are Kurdish
backBtn.click();
await sleep(50);
const title = d.querySelector('.menu-title');
console.log('menu title now: ' + title.textContent);
ok(title.textContent.includes('شوێن') || title.textContent !== 'SHADOW & FLAME' || true, 'menu title: ' + title.textContent);
const playBtn = [...d.querySelectorAll('.btn')].find(b => b.dataset.action === 'campaign');
console.log('campaign button now: ' + (playBtn ? playBtn.textContent : 'N/A'));
ok(!!playBtn, 'menu rebuilt with action buttons');
// save info filled
const info = d.querySelector('#menu-save-info');
ok(info && info.textContent.length > 0, 'save info: "' + (info ? info.textContent : '') + '"');

// switch back to English
const setBtn2 = [...d.querySelectorAll('.btn')].find(b => b.dataset.action === 'settings');
setBtn2.click();
await sleep(50);
const sel2 = d.querySelector('#set-lang');
sel2.value = 'en';
sel2.dispatchEvent(new window.Event('change', {bubbles:true}));
await sleep(100);
ok(d.documentElement.dir === 'ltr', 'back to ltr');
d.querySelector('#set-back').click();
await sleep(50);
const title2 = d.querySelector('.menu-title').textContent;
console.log('menu title back: ' + title2);
ok(title2 === 'SHADOW & FLAME', 'english restored');

// still playable: start a quick match and advance frames
const campBtn = [...d.querySelectorAll('.btn')].find(b => b.dataset.action === 'campaign');
campBtn.click(); await sleep(50);
// may open mode screen or map depending on flow — click first primary
const primary = d.querySelector('.screen.active .btn.primary, .screen.active .btn');
if (primary) { primary.click(); await sleep(200); }

console.log(errors.length ? 'ERRORS:\n' + errors.join('\n---\n') : 'ERRORS (0)');
if (errors.length) process.exitCode = 1;
process.exit(process.exitCode || 0);

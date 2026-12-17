/* Verify keyboard presses reach the fighter as one-frame edges. */
import { JSDOM } from 'jsdom';
import fs from 'fs';
const html = fs.readFileSync('index.html', 'utf8');
const errors = [];
const dom = new JSDOM(html, { url: 'http://localhost/', pretendToBeVisual: true, runScripts: 'outside-only' });
const { window } = dom;
function makeCtx(){const g={addColorStop(){}};const t={canvas:{width:1,height:1},createLinearGradient:()=>g,createRadialGradient:()=>g,measureText:()=>({width:1})};return new Proxy(t,{get:(o,k)=>k in o?o[k]:(typeof k==='string'?()=>undefined:undefined),set:(o,k,v)=>{o[k]=v;return true}});}
window.HTMLCanvasElement.prototype.getContext = function(){ return this.__c || (this.__c = makeCtx()); };
window.AudioContext = class { constructor(){this.currentTime=0;this.state='running';this.sampleRate=44100;this.destination={};}
  createGain(){return {gain:{value:1,setValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){}},connect(){}}}
  createOscillator(){return {frequency:{value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}},type:'',connect(){},start(){},stop(){}}}
  createBiquadFilter(){return {frequency:{value:0},Q:{value:0},type:'',connect(){}}}
  createBufferSource(){return {buffer:null,playbackRate:{value:1},connect(){},start(){},stop(){}}}
  createBuffer(c,l){return {getChannelData:()=>new Float32Array(l)}}
  resume(){return Promise.resolve()} };
window.navigator.vibrate = () => true;
const origErr = console.error;
console.error = (...a) => { const s=a.map(String).join(' '); if(!s.includes('MODULE_TYPE')&&!s.includes('Reparsing')&&!s.includes('eliminate')) errors.push(s); origErr(...a); };
window.addEventListener('error', (e) => errors.push('window.error: ' + (e.error && e.error.stack || e.message)));
function setG(n,v){try{Object.defineProperty(globalThis,n,{value:v,writable:true,configurable:true})}catch{}}
setG('window',window);setG('document',window.document);setG('navigator',window.navigator);
setG('localStorage',window.localStorage);setG('CustomEvent',window.CustomEvent);setG('Event',window.Event);
setG('requestAnimationFrame',window.requestAnimationFrame);setG('cancelAnimationFrame',window.cancelAnimationFrame);
setG('HTMLElement',window.HTMLElement);setG('HTMLCanvasElement',window.HTMLCanvasElement);
setG('location',window.location); setG('getComputedStyle', window.getComputedStyle.bind(window));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
const ok = (m) => console.log('✓', m);
const bad = (m) => { failed = true; console.log('✗', m); };

function key(type, code) {
  const ev = new window.KeyboardEvent(type, { code, bubbles: true, cancelable: true });
  window.dispatchEvent(ev);
}

try {
  await import('../js/main.js');
  await sleep(50);
  window.dispatchEvent(new window.Event('pointerdown'));
  await sleep(50);
  const SF = window.__SF;
  // start training (dummy doesn't fight back much)
  const btn = [...document.querySelectorAll('#menu-main-row .btn')].find((b) => b.dataset.action === 'training');
  btn.click();
  await sleep(1800);
  const m = SF.match;
  if (!m) { bad('no match'); process.exit(1); }
  m.state = 'fight'; m.stateT = 0;
  const p = m.fighters[0];
  ok('training fight ready, p.state=' + p.state);

  // hold right: should walk
  key('keydown', 'KeyD');
  for (let i = 0; i < 30; i++) m.update(1/60, null);
  // readIntent is called by the main loop, not match.update — call it through SF? 
  // Instead simulate the real loop path: the loop runs via rAF in jsdom (60fps), so wait:
  await sleep(300);
  const walked = p.x > -260 + 40 && p.state === 'walk';
  walked ? ok('keyboard walk: x=' + p.x.toFixed(0) + ' state=' + p.state) : bad('keyboard walk: x=' + p.x.toFixed(0) + ' state=' + p.state);
  key('keyup', 'KeyD');
  await sleep(150);

  // press J (punch): state should become attack at some point
  let sawAttack = false;
  for (let t = 0; t < 25 && !sawAttack; t++) {
    key('keydown', 'KeyJ');
    await sleep(30);
    key('keyup', 'KeyJ');
    await sleep(30);
    if (p.state === 'attack' || (p.anim.moveId || '').startsWith('punch')) sawAttack = true;
  }
  sawAttack ? ok('keyboard punch registered, anim=' + p.anim.moveId) : bad('punch never registered, state=' + p.state + ' anim=' + p.anim.moveId);

  // pause via Escape
  key('keydown', 'Escape');
  await sleep(60);
  const paused = [...document.querySelectorAll('.screen')].some((s) => !s.hidden && s.textContent.includes('PAUSED'));
  paused ? ok('pause via Escape') : bad('pause not shown: ' + [...document.querySelectorAll('.screen')].filter(s=>!s.hidden).map(s=>s.textContent.slice(0,20)));
  key('keyup', 'Escape');
  // resume
  const resume = [...document.querySelectorAll('.screen')].find((s) => !s.hidden && s.querySelector('[data-a=resume]'));
  if (resume) { resume.querySelector('[data-a=resume]').click(); await sleep(60); }
  const resumed = SF.match && !SF.match.paused;
  resumed ? ok('resumed') : bad('not resumed');

  console.log('\n==== ERRORS (' + errors.length + ') ====');
  errors.slice(0, 10).forEach((e) => console.log('  ✗', e.slice(0, 250)));
  if (errors.length) failed = true;
} catch (e) {
  failed = true;
  console.log('FATAL:', e.stack || e);
}
process.exit(failed ? 1 : 0);

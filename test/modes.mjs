/* Test every game mode can start & simulate frames without errors. */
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
window.confirm = () => true;
window.alert = () => {};
const origErr = console.error;
console.error = (...a) => { const s = a.map(String).join(' '); if (!s.includes('MODULE_TYPELESS') && !s.includes('Reparsing') && !s.includes('eliminate')) errors.push(s); origErr(...a); };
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

try {
  await import('../js/main.js');
  await sleep(50);
  window.dispatchEvent(new window.Event('pointerdown'));
  await sleep(50);
  const SF = window.__SF;
  const modes = ['duel','tournament','survival','bossRush','training','local2p','daily'];
  for (const mode of modes) {
    const before = errors.length;
    SF.showScreen('menu'); await sleep(20);
    const btn = [...document.querySelectorAll('#menu-main-row .btn')].find((b) => b.dataset.action === mode);
    if (!btn) { bad(mode + ': button missing'); continue; }
    btn.click();
    await sleep(100);
    // duel shows bet panel
    const bet = document.querySelector('[data-bet="50"]');
    if (bet) bet.click();
    await sleep(1800); // versus -> fight
    const m = SF.match;
    if (!m) { bad(mode + ': no match'); continue; }
    // pump frames
    let threw = null;
    try {
      for (let i = 0; i < 180; i++) {
        const it = {moveX: i%80<40?1:-1, jump:false, crouch:false, block:i%60===0,
          attack: i%30===7?'punch':i%37===13?'kick':i%51===20?'heavy':null,
          magic: i%170===99?'sp_shockwave':null, ranged: i%140===60, dash:0};
        const intents = [it, null];
        if (m.mode === 'local2p') intents[1] = {moveX: i%70<35?-1:1, jump:false, crouch:false, block:false,
          attack: i%29===9?'punch':null, magic:null, ranged:false, dash:0};
        m.update(1/60, intents);
        m.render(makeCtx(), 1280, 720, 1/60, 0);
      }
    } catch (e) { threw = e; }
    if (threw) bad(mode + ': THREW ' + threw.message);
    else if (errors.length > before) bad(mode + ': ' + errors[errors.length-1].slice(0,140));
    else ok(mode + ': mode=' + m.mode + ' state=' + m.state + ' hp=' + m.fighters.map(f=>Math.round(f.hp)).join('/') +
      ' brains=' + m.brains.length + (m.mode==='local2p' && m.brains.length!==0 ? ' (should be 0!)' : ''));
    // cleanup: quit to menu
    SF.showScreen('menu');
    await sleep(20);
  }
  // reset match reference safety
  console.log('\n==== ERRORS (' + errors.length + ') ====');
  errors.slice(0, 20).forEach((e) => console.log('  ✗', e.slice(0, 300)));
  if (errors.length) failed = true;
} catch (e) {
  failed = true;
  console.log('FATAL:', e.stack || e);
}
process.exit(failed ? 1 : 0);

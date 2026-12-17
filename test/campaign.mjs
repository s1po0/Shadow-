/* Full campaign round-trip: fight to KO -> results -> map progress. */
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
window.confirm = () => true; window.alert = () => {};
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

try {
  await import('../js/main.js');
  await sleep(50);
  window.dispatchEvent(new window.Event('pointerdown'));
  await sleep(50);
  const SF = window.__SF;
  const gold0 = SF.save.player.gold;

  // campaign -> node
  SF.showScreen('map'); await sleep(60);
  document.querySelector('.map-node:not(.locked)').click(); await sleep(40);
  document.getElementById('mi-fight').click(); await sleep(120);
  // dialogue (prologue intro)
  let guard = 0;
  while (!document.getElementById('dialogue-box').hidden && guard++ < 80) {
    document.getElementById('dialogue-box').dispatchEvent(new window.Event('pointerdown'));
    await sleep(15);
  }
  ok('dialogue done');
  await sleep(1800); // versus -> fight
  const m = SF.match;
  if (!m) { bad('no match'); process.exit(1); }
  m.state = 'fight'; m.stateT = 0;

  // pump rounds until match ends (force quick KOs by hammering)
  let ended = false;
  m.hooks.onMatchEnd = ((orig) => (r) => { ended = true; orig(r); })(m.hooks.onMatchEnd);
  for (let i = 0; i < 60 * 120 && !ended; i++) {
    const it = {moveX: i%100<55?1:-1, jump:false, crouch:false, block:i%80===3,
      attack: i%18===4?'punch':i%18===11?'kick':i%54===20?'heavy':null,
      magic: i%300===150?'sp_shockwave':null, ranged: i%220===90, dash:0};
    m.update(1/60, [it, null]);
    if (m.state === 'roundEnd') m.stateT += 1/60;
    // keep player alive to guarantee a win eventually
    if (m.fighters[0].hp < 30) m.fighters[0].hp = Math.min(m.fighters[0].maxHp, m.fighters[0].hp + 2);
  }
  ended ? ok('match ended winner=' + m.winner + ' wins=' + m.wins.join('-')) : bad('match never ended state=' + m.state);

  // results should appear (finishMatch runs synchronously on match end)
  await sleep(100);
  const resVisible = [...document.querySelectorAll('.screen')].some((s) => !s.hidden && s.querySelector('#res-title'));
  resVisible ? ok('results screen shown') : bad('results not shown: ' + [...document.querySelectorAll('.screen')].filter(s=>!s.hidden).map(s=>s.textContent.slice(0,25)));
  const goldDiff = SF.save.player.gold - gold0;
  if (m.winner === 0) {
    goldDiff > 0 ? ok('gold awarded: +' + goldDiff + ' (total ' + SF.save.player.gold + ')') : bad('no gold: ' + goldDiff);
    const completed = Object.keys(SF.save.campaign.completed).length;
    completed > 0 ? ok('campaign node completed (' + completed + ')') : bad('no campaign progress');
  } else {
    ok('player lost (no gold expected), gold diff=' + goldDiff);
  }

  // continue -> back to map
  document.getElementById('res-continue').click(); await sleep(80);
  const mapBack = [...document.querySelectorAll('.screen')].some((s) => !s.hidden && s.querySelector('#map-nodes'));
  mapBack ? ok('returned to map') : bad('did not return to map: ' + [...document.querySelectorAll('.screen')].filter(s=>!s.hidden).map(s=>s.textContent.slice(0,25)));

  // persistence: save written?
  const raw = window.localStorage.getItem('shadow-flame-save-v1');
  raw && raw.includes('campaign') ? ok('save persisted to localStorage (' + raw.length + ' bytes)') : bad('save missing');

  // reload simulation: re-import not possible (module cache), but check loadSave roundtrip
  const { loadSave } = await import('../js/engine/save.js');
  const re = loadSave();
  re.player.gold === SF.save.player.gold ? ok('save reload consistent') : bad('save mismatch');

  console.log('\n==== ERRORS (' + errors.length + ') ====');
  errors.slice(0, 10).forEach((e) => console.log('  ✗', e.slice(0, 300)));
  if (errors.length) failed = true;
} catch (e) {
  failed = true;
  console.log('FATAL:', e.stack || e);
}
process.exit(failed ? 1 : 0);

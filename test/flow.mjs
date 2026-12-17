/* Full UI flow test: menu -> campaign -> dialogue -> fight -> results */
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
window.alert = (m) => console.log('[alert]', m);
window.addEventListener('error', (e) => errors.push('window.error: ' + (e.error && e.error.stack || e.message)));
const origErr = console.error;
console.error = (...a) => { errors.push(a.map(String).join(' ')); origErr(...a); };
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
  await sleep(60);
  window.dispatchEvent(new window.Event('pointerdown'));
  await sleep(60);
  const SF = window.__SF;
  if (!SF) throw new Error('no __SF');
  ok('booted');

  // click campaign
  const campBtn = [...document.querySelectorAll('#menu-main-row .btn')].find((b) => b.dataset.action === 'campaign');
  campBtn.click();
  await sleep(80);
  document.querySelector('.screen.active')?.id === undefined;
  const mapActive = [...document.querySelectorAll('.screen')].some((s) => !s.hidden && s.querySelector('#map-nodes'));
  mapActive ? ok('map opened') : bad('map not open: ' + [...document.querySelectorAll('.screen')].filter(s=>!s.hidden).map(s=>s.className).join(','));

  // click first map node
  const node = document.querySelector('.map-node:not(.locked)');
  if (!node) bad('no unlocked node'); else { node.click(); ok('node clicked'); }
  await sleep(50);
  const fightBtn = document.getElementById('mi-fight');
  if (fightBtn && !document.getElementById('map-info').hidden) { fightBtn.click(); ok('fight started'); }
  else bad('info panel not shown');

  await sleep(100);
  // dialogue may have opened (act intro) — advance it fully
  let guard = 0;
  while (!document.getElementById('dialogue-box').hidden && guard++ < 60) {
    document.getElementById('dialogue-box').dispatchEvent(new window.Event('pointerdown'));
    await sleep(20);
  }
  document.getElementById('dialogue-box').hidden ? ok('dialogue finished') : bad('dialogue stuck');

  // wait for versus -> fight (1600ms)
  await sleep(1800);
  const hudVisible = !document.getElementById('hud').hidden;
  hudVisible ? ok('HUD visible (fight running)') : bad('HUD hidden, current=' + SF.showScreen && [...document.querySelectorAll('.screen')].filter(s=>!s.hidden).map(s=>s.id||s.className).join(','));

  const match = SF.match;
  if (!match) bad('no match object');
  else {
    ok('match mode=' + match.mode + ' state=' + match.state);
    // simulate fight frames through the game loop by calling update via internal path:
    // the rAF loop is running via jsdom pretendToBeVisual — wait and check timer moves
    const t0 = match.timer;
    const st0 = match.stateT;
    const fps0 = window.__SF.loop.fps;
    await sleep(1500);
    const fps1 = window.__SF.loop.fps;
    if (fps1 > 0) ok('loop ticking fps=' + fps1.toFixed(0));
    else bad('loop not ticking (fps=' + fps1 + ')');
    if (match.stateT > st0 || match.state !== 'intro' || match.timer !== t0) ok('match advancing: state=' + match.state + ' stateT=' + match.stateT.toFixed(2) + ' timer=' + match.timer.toFixed(2));
    else bad('match frozen: state=' + match.state + ' fps=' + fps1);
    // drive frames manually (jsdom rAF may be slow): pump update directly
    for (let i = 0; i < 60 * 5; i++) {
      match.update(1/60, [{moveX: i%120<60?1:-1, jump:false, crouch:false, block:false,
        attack: i%40===7?'punch':i%40===25?'kick':null, magic:null, ranged:false, dash:0}, null]);
    }
    ok('5s pumped: state=' + match.state + ' hp=' + match.fighters.map(f=>Math.round(f.hp)).join('/'));
  }

  // pause flow
  const SF2 = window.__SF;
  // open settings from menu path
  SF2.showScreen('menu');
  await sleep(30);
  const setBtn = [...document.querySelectorAll('#menu-sub-row .btn')].find((b) => b.dataset.action === 'settings');
  setBtn.click();
  await sleep(30);
  const labBtn = document.getElementById('set-lab');
  if (labBtn) { labBtn.click(); await sleep(100); ok('lab opened from settings'); }
  else bad('no lab button');
  document.getElementById('lab-exit').click();
  await sleep(30);
  ok('lab exited');

  // shop
  SF2.showScreen('menu'); await sleep(20);
  [...document.querySelectorAll('#menu-sub-row .btn')].find((b) => b.dataset.action === 'shop').click();
  await sleep(50);
  const cards = document.querySelectorAll('#shop-grid .item-card');
  cards.length ? ok('shop cards: ' + cards.length) : bad('shop empty');
  // buy first affordable
  const affordable = [...cards].find((c) => /🪙 (\d+)/.test(c.textContent) && +RegExp.$1 <= window.__SF.save.player.gold);
  if (affordable) { affordable.click(); await sleep(30); ok('bought: ' + affordable.querySelector('.iname').textContent); }

  // forge
  SF2.showScreen('forge'); await sleep(50); ok('forge opened');
  // equipment
  SF2.showScreen('equipment'); await sleep(50);
  const eqCards = document.querySelectorAll('#eq-grid .item-card');
  eqCards.length ? ok('equipment cards: ' + eqCards.length) : bad('equipment empty');
  // achievements
  SF2.showScreen('achievements'); await sleep(30);
  const ach = document.querySelectorAll('.ach-card');
  ach.length >= 30 ? ok('achievements: ' + ach.length) : bad('achievements: ' + ach.length);
  // stats
  SF2.showScreen('stats'); await sleep(30); ok('stats opened');
  // credits
  SF2.showScreen('credits'); await sleep(30); ok('credits opened');

  console.log('\n==== ERRORS (' + errors.length + ') ====');
  errors.slice(0, 20).forEach((e) => console.log('  ✗', e));
  if (errors.length) failed = true;
} catch (e) {
  failed = true;
  console.log('FATAL:', e.stack || e);
  errors.forEach((er) => console.log('  ✗', er));
}
process.exit(failed ? 1 : 0);

/* Perf benchmark: 2 fighters + AI + particles + render, measure ms/frame. */
import { JSDOM } from 'jsdom';
import fs from 'fs';
const html = fs.readFileSync('index.html', 'utf8');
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
function setG(n,v){try{Object.defineProperty(globalThis,n,{value:v,writable:true,configurable:true})}catch{}}
setG('window',window);setG('document',window.document);setG('navigator',window.navigator);
setG('localStorage',window.localStorage);setG('CustomEvent',window.CustomEvent);setG('Event',window.Event);
setG('requestAnimationFrame',window.requestAnimationFrame);setG('cancelAnimationFrame',window.cancelAnimationFrame);
setG('HTMLElement',window.HTMLElement);setG('HTMLCanvasElement',window.HTMLCanvasElement);
setG('location',window.location); setG('getComputedStyle', window.getComputedStyle.bind(window));

const { Match } = await import('../js/combat/match.js');
const { Fighter } = await import('../js/combat/fighter.js');
const { weaponItems } = await import('../js/combat/weapons.js');
const ctx = makeCtx();

const a = new Fighter({x:-260,team:0,isPlayer:true,name:'A',weaponItem:weaponItems()[1],color:'#f80'});
const b = new Fighter({x:260,team:1,name:'B',weaponItem:weaponItems()[8],color:'#08f'});
const m = new Match({canvas:document.getElementById('game'),mode:'campaign',difficulty:'hard',
  hooks:{announce(){},tip(){},onCombo(){},onParry(){},onKO(){},onSpell(){},onRage(){},onMatchEnd(){}}});
m.setup({fighters:[a,b],arenaId:'act6',aiProfiles:[null,{profile:'assassin'}]});

const N = 600; // 10 seconds
const t0 = performance.now();
for (let i = 0; i < N; i++) {
  const it = {moveX: i%80<40?1:-1, jump:false, crouch:false, block:i%60===0,
    attack: i%25===5?'punch':i%25===15?'kick':i%75===20?'heavy':null,
    magic: i%300===100?'sp_flame':null, ranged: i%200===80, dash:0};
  m.update(1/60, [it, null]);
}
const t1 = performance.now();
// render separately (background draw + world)
for (let i = 0; i < 120; i++) {
  m.render(ctx, 1280, 720, 1/60, 0);
}
const t2 = performance.now();
const updMs = (t1 - t0) / N;
const renMs = (t2 - t1) / 120;
console.log('update: ' + updMs.toFixed(3) + ' ms/frame  (' + (1000/updMs).toFixed(0) + ' fps headroom)');
console.log('render: ' + renMs.toFixed(3) + ' ms/frame  (' + (1000/renMs).toFixed(0) + ' fps headroom)');
console.log('TOTAL:  ' + (updMs + renMs).toFixed(3) + ' ms/frame  -> ' + (1000/(updMs+renMs)).toFixed(0) + ' fps');
const budget = 16.67;
console.log((updMs + renMs) < budget ? '✓ within 60fps budget (' + (budget - updMs - renMs).toFixed(2) + ' ms spare)' : '✗ OVER BUDGET');
process.exit((updMs + renMs) < budget ? 0 : 1);

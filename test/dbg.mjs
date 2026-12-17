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

const { Fighter } = await import('../js/combat/fighter.js');
const { weaponItems } = await import('../js/combat/weapons.js');
const { Match } = await import('../js/combat/match.js');
const a = new Fighter({x:-200,team:0,isPlayer:true,name:'A',weaponItem:weaponItems()[0],color:'#f80'});
const b = new Fighter({x:200,team:1,name:'B',weaponItem:weaponItems()[0],color:'#08f'});
const m = new Match({canvas:document.getElementById('game'),mode:'campaign',hooks:{announce(){},tip(){},onCombo(){},onParry(){},onKO(){},onSpell(){},onRage(){},onMatchEnd(r){console.log('END',r.winner)}}});
m.setup({fighters:[a,b],arenaId:'act1',aiProfiles:[null,null]});
// disable AI
m.brains = [];
console.log('start x:', a.x, b.x, 'state:', a.state, b.state);
// walk toward and punch repeatedly
let hits = 0;
for (let i=0;i<60*10;i++){
  const dist = b.x - a.x;
  const it = {moveX: dist>110?1:0, jump:false, crouch:false, block:false, attack:null, magic:null, ranged:false, dash:0};
  if (dist < 130 && i%45===20) it.attack='punch';
  m.update(1/60,[it,null]);
  if (b.hp < 100 && hits===0){ hits=1; console.log('first damage at frame', i, 'b.hp=', b.hp, 'a.state=',a.state,'a.anim=',a.anim.moveId, 'fired=',[...a.anim.firedEvents]); }
}
console.log('end: a.state=',a.state,'a.anim=',a.anim.moveId,'frame=',a.anim.frame.toFixed(1),'done=',a.anim.done);
console.log('b.hp=',b.hp,'a.x=',a.x.toFixed(0),'b.x=',b.x.toFixed(0));
console.log('a blade=', JSON.stringify(a.bladeSeg()), 'prev=', JSON.stringify(a.bladePrev));
console.log('b hurtboxes=', b.hurtboxes.length, JSON.stringify(b.hurtboxes[1]||b.hurtboxes[0]));

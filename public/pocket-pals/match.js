import {W,H,MAPS,MODES,KITS,createGame,setPlayer,step,snapshot} from './sim.js';
import {draw} from './render.js';
import {icon} from './icons.js';
import {sound} from './sound.js';

const $=s=>document.getElementById(s),battle=$('battle'),canvas=$('desk'),c=canvas.getContext('2d',{alpha:false});
const radar=$('radar').getContext('2d'),clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
battle.classList.toggle('touch',touch);

const keys=new Set(),sticks={move:{x:0,y:0},shoot:{x:0,y:0}};
let mouse=null,trigger=false,pulse=false,skill=false,active=null;
function reset(){
 keys.clear();mouse=null;trigger=pulse=skill=false;
 for(const id in sticks)stick(id,null);
}
function stick(id,ev){
 const s=sticks[id],el=$(id),d=el.offsetWidth*.32||1;
 if(!ev){s.pid=null;s.x=s.y=0}
 else{
  const dx=ev.clientX-s.ox,dy=ev.clientY-s.oy,l=Math.max(d,Math.hypot(dx,dy));
  s.x=dx/l;s.y=dy/l;
 }
 for(const child of el.children)child.style.transform='translate('+s.x*d+'px,'+s.y*d+'px)';
}
function allowed(){return active && !active.paused && !$('panel').open}
battle.addEventListener('pointerdown',ev=>{
 if(!allowed()||ev.target.closest('button'))return;
 ev.preventDefault();battle.setPointerCapture(ev.pointerId);
 if(ev.pointerType==='mouse'){
  if(ev.button===0){trigger=pulse=true;mouse=ev}
  return;
 }
 const id=ev.clientX<innerWidth/2?'move':'shoot',s=sticks[id],r=$(id).getBoundingClientRect();
 if(s.pid!=null)return;
 s.pid=ev.pointerId;mouse=null;
 s.ox=r.left+r.width/2;s.oy=r.top+r.height/2;
 if(Math.hypot(s.ox-ev.clientX,s.oy-ev.clientY)>r.width*.7){s.ox=ev.clientX;s.oy=ev.clientY}
 if(id==='shoot')pulse=true;
 stick(id,ev);
});
battle.addEventListener('pointermove',ev=>{
 if(!allowed())return;
 if(ev.pointerType==='mouse'){mouse=ev;return}
 for(const id in sticks)if(sticks[id].pid===ev.pointerId)stick(id,ev);
});
function up(ev){
 if(ev.pointerType==='mouse')trigger=false;
 for(const id in sticks)if(sticks[id].pid===ev.pointerId)stick(id,null);
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])battle.addEventListener(name,up);
battle.addEventListener('contextmenu',ev=>ev.preventDefault());
$('skill').onpointerdown=ev=>{if(allowed()){ev.preventDefault();skill=true}};
$('skill').onclick=e=>{if(e.detail===0&&allowed())skill=true};
window.addEventListener('keydown',ev=>{
 if(!allowed())return;
 if(ev.code==='Escape'){ev.preventDefault();active.menu();return}
 if(!['KeyW','KeyA','KeyS','KeyD','Space','KeyE','KeyF','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(ev.code))return;
 ev.preventDefault();keys.add(ev.code);
 if(!ev.repeat&&(ev.code==='Space'||ev.code==='KeyE'))skill=true;
});
window.addEventListener('keyup',ev=>keys.delete(ev.code));
window.addEventListener('blur',reset);
document.addEventListener('visibilitychange',()=>{
 reset();if(document.hidden&&allowed()&&active.local)active.menu();
});
window.addEventListener('resize',()=>{if(active){reset();active.resize()}});
function controls(m){
 const p=m.current.players[m.slot],pressed=(a,b)=>+(keys.has(a)||keys.has(b));
 let x=sticks.move.x+pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft'),
  y=sticks.move.y+pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp'),a=null;
 const s=sticks.shoot,fire=trigger||s.pid!=null||pulse||keys.has('KeyF');
 if(mouse&&!keys.has('KeyF')){
  const v=m.view;
  a=Math.atan2((mouse.clientY-v.top)/v.scale+v.y-p.y,(mouse.clientX-v.left)/v.scale+v.x-p.x);
 }else if(s.pid!=null&&Math.hypot(s.x,s.y)>.31)a=Math.atan2(s.y,s.x);
 const input={type:'input',x,y,a,fire,skill};
 pulse=skill=false;
 return input;
}
function size(m){
 const w=battle.clientWidth,h=battle.clientHeight,portrait=w<h,small=h<570;
 const freeH=portrait?h*(touch?.56:.68):h-(small?6:106),freeW=w-(small?5:12);
 const scale=Math.min(freeH/H,freeW/(portrait?790:W));
 const width=Math.min(W*scale,freeW),height=H*scale,left=(w-width)/2,
  top=portrait?Math.max(82,(h-height-(touch?135:0))/2):(h-height)/2;
 const dpr=Math.min(2,window.devicePixelRatio||1,Math.sqrt(2300000/(width*height)));
 canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
 Object.assign(canvas.style,{width:width+'px',height:height+'px',left:left+'px',top:top+'px'});
 $('radar').hidden=width/scale>=W-1;
 m.view={w:width/scale,x:0,y:0,left,top,scale,unit:scale*dpr};
}
function mix(p,q,f){
 if(!p||p.hp<=0||q.hp<=0||Math.abs(p.x-q.x)+Math.abs(p.y-q.y)>155)return q;
 return {...q,x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f};
}
function blend(m,now){
 const s=m.current,r=m.previous;
 const f=clamp((now-m.lastSnap)/(m.local?33:67),0,1);
 if(!r||f===1)return s;
 const shots=new Map(r.shots.map(b=>[b.id,b]));
 return {...s,players:s.players.map((p,i)=>mix(r.players[i],p,f)),shots:s.shots.map(b=>{
  const a=shots.get(b.id);return a?{...b,x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f}:b;
 })};
}
function mini(m,s){
 radar.setTransform(220/W,0,0,132/H,0,0);radar.clearRect(0,0,W,H);
 radar.fillStyle='#ffffff42';
 for(const w of (m.opts.map===3?m.opts.walls:MAPS[m.opts.map].walls))radar.fillRect(w.x,w.y,w.w,w.h);
 if(s.zone){radar.fillStyle='#ffcf58aa';radar.beginPath();radar.arc(W/2,H/2,100,0,Math.PI*2);radar.fill()}
 for(const p of s.players)if(p.hp>0){
  radar.fillStyle=p.id===m.slot?'#ffeb60':p.team?'#ff6392':'#4ccdff';
  radar.beginPath();radar.arc(p.x,p.y,p.id===m.slot?47:32,0,Math.PI*2);radar.fill();
 }
}
function set(id,value){
 const e=$(id);if(e.textContent!==String(value))e.textContent=value;
}
function hud(m,s,now){
 const p=s.players[m.slot],left=Math.ceil(s.remaining),cd=Math.ceil(p.cd);
 set('clock',Math.floor(left/60)+':'+String(left%60).padStart(2,'0'));
 set('blue',s.scores[0]);set('pink',s.scores[1]);
 set('health','♥ '+Math.ceil(p.hp));set('ammo',p.reload?'Reloading':p.ammo+' / '+p.maxAmmo);
 set('skillText',cd?cd+'s':KITS[p.kit].skill);
 $('skill').classList.toggle('cooling',cd>0);
 const notice=$('notice'),n=Math.ceil((m.begin-now)/1000);
 const msg=n>0?(p.team?'Pink':'Blue')+' team · '+n:p.respawn?'Back in '+Math.ceil(p.respawn):now<m.pingUntil?m.ping:'';
 if(m.msg!==msg){
  m.msg=msg;notice.hidden=!msg;notice.textContent=msg;
  if(n>0){const sub=document.createElement('small');sub.textContent=MODES[m.opts.mode].desc;notice.append(sub);sound('count')}
 }
 $('hurt').hidden=now>=m.hitUntil||!p.hp;
 if(!touch)$('directions').hidden=left<81;
 if(!$('radar').hidden)mini(m,s);
}
function update(m,s){
 const now=performance.now(),old=m.current.players[m.slot],p=s.players[m.slot];
 if(old.hp>p.hp){sound('hit');m.hitUntil=now+80}
 if(old.kills<p.kills){m.ping='Pop! +'+(p.kills-old.kills);m.pingUntil=now+510;sound('ko')}
 if(old.ammo>p.ammo)sound(p.kit);
 if(old.cd<p.cd)sound('skill');
 m.previous=m.current;m.current=s;m.lastSnap=now;
 if(s.winner!==null&&active===m){m.stop();m.finish(s,m.slot)}
}
function frame(m,now){
 if(active!==m||m.paused)return;
 const dt=Math.min(.15,(now-m.last)/1000);m.last=now;
 if(m.local&&now>=m.begin){
  m.acc+=dt;
  while(m.acc>=1/30){
   step(m.game,[controls(m)],1/30);m.acc-=1/30;
   update(m,snapshot(m.game));if(active!==m)return;
  }
 }else if(!m.local&&now-m.sent>=38){
  m.send(controls(m));m.sent=now;
 }
 const s=blend(m,now),v=m.view,p=s.players[m.slot];
 v.x=clamp(p.x-v.w/2,0,Math.max(0,W-v.w));
 c.setTransform(v.unit,0,0,v.unit,-v.x*v.unit,0);
 draw(c,s,m.opts,m.slot,now/1000,m.background);
 hud(m,s,now);
 m.raf=requestAnimationFrame(time=>frame(m,time));
}
export function play({profile,opts,snap,slot=0,seconds=3,background,send,finish,menu}){
 active?.stop();battle.hidden=false;$('home').hidden=true;reset();
 let game;
 if(!snap){game=createGame(opts);setPlayer(game,slot,profile);snap=snapshot(game)}
 const now=performance.now();
 const m=active={opts,slot,background,local:!!game,game,current:snap,send,finish,menu,last:now,begin:now+seconds*1000,sent:0,acc:0,hitUntil:0,pingUntil:0,
  resize:()=>size(m),update:s=>update(m,s),
  pause(){reset();if(m.local){cancelAnimationFrame(m.raf);m.paused=performance.now()}},
  resume(){if(!m.paused)return;m.last=performance.now();m.begin+=m.last-m.paused;m.paused=0;frame(m,m.last)},
  stop(){cancelAnimationFrame(m.raf);active=null;reset()}
 };
 $('skillIcon').innerHTML=icon(KITS[snap.players[slot].kit].skill);
 $('goal').textContent=(slot%2?'Pink':'Blue')+'  ·  '+(opts.mode?'Hold the star for 30s':'First to 12 KOs');
 $('notice').hidden=true;size(m);frame(m,now);return m;
}

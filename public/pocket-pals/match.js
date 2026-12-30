import {W,H,MAPS,MODES,KITS,HEROES,GEAR,canSee,gearTarget,createGame,setPlayer,step,snapshot} from './sim.js';
import {draw} from './render.js';
import {icon,gunIcon} from './icons.js';
import {sound} from './sound.js';

const $=s=>document.getElementById(s),battle=$('battle'),canvas=$('desk'),c=canvas.getContext('2d',{alpha:false});
const radar=$('radar').getContext('2d'),clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
battle.classList.toggle('touch',touch);
const keys=new Set(),sticks={move:{x:0,y:0},shoot:{x:0,y:0}};
let throwPointer=null,mouse=null,trigger=false,pulse=false,skill=false,reload=false,swap=false,active=null,aim=null,deploy=null;
const player=()=>active.current.players[active.slot];
const wheel=()=>!$('wheel').hidden;
function set(id,value){
 const e=$(id);if(e.textContent!==String(value))e.textContent=value;
}
function cancel(){
 $('wheel').hidden=$('aimBar').hidden=true;
 aim=null;throwPointer=null;trigger=pulse=false;
}
function reset(){
 keys.clear();mouse=null;deploy=null;skill=reload=swap=false;
 cancel();
 for(const id in sticks)stick(id,null);
}
function stick(id,ev){
 const s=sticks[id],el=$(id),d=s.radius||1;
 if(!ev){s.pid=null;s.x=s.y=0}
 else{
  const dx=ev.clientX-s.ox,dy=ev.clientY-s.oy,l=Math.max(d,Math.hypot(dx,dy));
  s.x=dx/l;s.y=dy/l;
 }
 for(const child of el.children)child.style.transform='translate('+s.x*d+'px,'+s.y*d+'px)';
}
function allowed(){return active&&!active.paused&&!$('panel').open}
function ping(m,msg,duration=980){
 m.ping=msg;m.pingUntil=performance.now()+duration;
}
function point(ev){
 const v=active.view,p=player();
 const dx=ev.clientX/v.scale+v.x-p.x,dy=ev.clientY/v.scale+v.y-p.y;
 return {a:Math.atan2(dy,dx),distance:Math.hypot(dx,dy)};
}
function releaseGear(ev){
 deploy={gearIndex:aim,...(ev?point(ev):{a:null})};
 cancel();
}
function pick(i){
 if(!allowed()||!wheel())return;
 if(player().gearCd){set('tip','Gear ready in '+Math.ceil(player().gearCd)+'s');return}
 cancel();aim=i;
 if(i>=2)releaseGear();
 else{
  $('aimBar').hidden=false;set('assist','Auto throw · '+GEAR[i].name);
  ping(active,touch?'Drag to aim · Release to throw':'Click to throw  /  Esc to cancel',1500);
 }
}
for(const [i,g] of GEAR.entries()){
 const b=document.createElement('button');
 b.className='gadget';b.dataset.index=i;b.title=g.desc;
 b.style.setProperty('--color',g.color);
 b.innerHTML=icon(g.name)+'<b>'+g.name+'</b><small>'+(i+1)+' / '+g.cd+'s</small>';
 b.onclick=()=>pick(i);
 b.onpointerenter=b.onfocus=()=>set('tip',g.desc);
 $('ring').append(b);
}
function toggleWheel(){
 if(!allowed())return;
 if(wheel()||aim!==null){cancel();return}
 if(!player().hp)return;
 if(player().gearCd){ping(active,'Gear ready in '+Math.ceil(player().gearCd)+'s');return}
 trigger=skill=pulse=false;stick('shoot',null);stick('move',null);
 $('wheel').hidden=false;
 set('speed',active.local?'0.18×':'Live');
 set('tip',touch?'Tap gear to deploy':'Select gear  /  1 – 4');
 sound('click');
}
function switchUnit(){
 if(!allowed())return;
 const p=player();
 if(!active.current.players.some(q=>q.team===p.team&&q.bot&&q.hp&&!q.switchCd)){
  ping(active,'No allied bot available');return;
 }
 if(!p.switchCd&&p.hp){cancel();swap=true}
}
$('gear').onclick=toggleWheel;
$('swap').onclick=switchUnit;
$('magazine').onclick=()=>{if(allowed())reload=true};
$('scope').onclick=()=>{if(allowed())active.wide=!active.wide};
$('assist').onclick=()=>{if(allowed()&&aim!==null)releaseGear()};
$('abort').onclick=$('cancel').onclick=cancel;
$('wheel').onclick=e=>{if(!e.target.closest('button'))cancel()};
$('skill').onclick=()=>{if(allowed())skill=true};
battle.addEventListener('pointerdown',ev=>{
 if(!allowed()||ev.target.closest('button'))return;
 if(ev.button===2){cancel();return}
 if(wheel()||ev.button!==0&&ev.pointerType==='mouse')return;
 ev.preventDefault();
 if(aim!==null){
  if(ev.pointerType==='mouse')releaseGear(ev);
  else if(throwPointer===null){battle.setPointerCapture(ev.pointerId);throwPointer=ev.pointerId;mouse=ev}
  return;
 }
 battle.setPointerCapture(ev.pointerId);
 if(ev.pointerType==='mouse'){trigger=pulse=true;mouse=ev;return}
 const id=ev.clientX<active.view.width/2?'move':'shoot',s=sticks[id],r=$(id).getBoundingClientRect();
 if(s.pid!=null)return;
 s.pid=ev.pointerId;s.radius=r.width*.32||1;mouse=null;
 s.ox=r.left+r.width/2;s.oy=r.top+r.height/2;
 if(Math.hypot(s.ox-ev.clientX,s.oy-ev.clientY)>r.width*.7){s.ox=ev.clientX;s.oy=ev.clientY}
 if(id==='shoot')pulse=true;
 stick(id,ev);
});
battle.addEventListener('pointermove',ev=>{
 if(!allowed()||wheel())return;
 if(ev.pointerType==='mouse'||throwPointer===ev.pointerId){mouse=ev;return}
 for(const id in sticks)if(sticks[id].pid===ev.pointerId)stick(id,ev);
});
function up(ev){
 if(throwPointer===ev.pointerId){
  if(allowed()&&ev.type==='pointerup')releaseGear(ev);else cancel();
  mouse=null;
 }
 if(ev.pointerType==='mouse')trigger=false;
 for(const id in sticks)if(sticks[id].pid===ev.pointerId)stick(id,null);
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])battle.addEventListener(name,up);
battle.addEventListener('contextmenu',ev=>ev.preventDefault());
window.addEventListener('keydown',ev=>{
 if(!allowed()||ev.ctrlKey||ev.metaKey||ev.altKey)return;
 const key=ev.code;
 if(!/^(Key[WASDFERV]|Tab|Escape|Space|Arrow(Up|Down|Right|Left)|Digit[1-4])$/.test(key))return;
 ev.preventDefault();if(ev.repeat)return;
 if(key==='Escape'){if(wheel()||aim!==null)cancel();else active.menu();return}
 if(key==='KeyE')return toggleWheel();
 if(wheel()){if(key.startsWith('Digit'))pick(Number(key.slice(-1))-1);return}
 if(key==='Tab')return switchUnit();
 if(key==='KeyV')active.wide=!active.wide;
 if(key==='KeyR')reload=true;
 if(key==='Space')skill=true;
 if(key==='KeyF'&&aim!==null){releaseGear();return}
 keys.add(key);
});
window.addEventListener('keyup',ev=>keys.delete(ev.code));
window.addEventListener('blur',reset);
document.addEventListener('visibilitychange',()=>{
 reset();if(document.hidden&&allowed()&&active.local)active.menu();
});
// Browser chrome, rotation and fullscreen can generate several resize events
// together. Sample layout once per frame, only reallocating a changed buffer.
let resizeFrame=0;
function resizeSoon(){
 if(!active||resizeFrame)return;
 resizeFrame=requestAnimationFrame(()=>{
  resizeFrame=0;
  if(!active)return;
  if(size(active)){
   reset();
   if(active.paused)paint(active,active.paused,.15);
  }
 });
}
window.addEventListener('resize',resizeSoon);
window.addEventListener('pocketscreen',resizeSoon);
window.visualViewport?.addEventListener('resize',resizeSoon);
if(window.ResizeObserver)new ResizeObserver(resizeSoon).observe(battle);
function controls(){
 const pressed=(a,b)=>+(keys.has(a)||keys.has(b)),s=sticks.shoot;
 let x=sticks.move.x+pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft'),
  y=sticks.move.y+pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp'),a=null;
 const fire=!wheel()&&aim===null&&!deploy&&(trigger||s.pid!=null||pulse||keys.has('KeyF'));
 if(mouse&&!keys.has('KeyF'))a=point(mouse).a;
 else if(s.pid!=null&&Math.hypot(s.x,s.y)>.31)a=Math.atan2(s.y,s.x);
 const input={type:'input',x,y,a,fire,skill,reload,switch:swap,gear:!!deploy,...deploy};
 pulse=skill=reload=swap=false;deploy=null;
 return input;
}
function size(m){
 const w=battle.clientWidth,h=battle.clientHeight;
 if(!w||!h)return false;
 const screen=document.documentElement.dataset.screen;
 const dpr=Math.min(2,window.devicePixelRatio||1,Math.sqrt((touch?1740000:2200000)/(w*h)));
 const prev=m.view;
 if(prev&&w===prev.width&&h===prev.height&&dpr===prev.dpr&&prev.screen===screen)return false;
 const cw=Math.round(w*dpr),ch=Math.round(h*dpr);
 if(canvas.width!==cw)canvas.width=cw;
 if(canvas.height!==ch)canvas.height=ch;
 const portrait=w<h,expanded=screen!=='window';
 const wide=Math.min(w/W,h/H);
 const normal=portrait?(expanded?Math.min(w/385,h/H):Math.max(w/670,Math.min(w/490,h*.70/H))):Math.max(w/W,h/H)*(expanded?1.08:1.16);
 const scale=prev?prev.scale/prev.normal*normal:wide;
 const top=$('pause').getBoundingClientRect().bottom+9;
 const bottom=touch?h-$('move').getBoundingClientRect().top+8:0;
 m.view={width:w,height:h,dpr,portrait,normal,wide,scale,screen,expanded,top,bottom,
  cx:prev?.cx,cy:prev?.cy,x:0,y:0};
 m.radarAt=0;
 return true;
}
function camera(m,p,dt,now){
 const v=m.view;
 const opening=m.begin-now>830;
 const zoomOut=m.wide||!p.hp||now<m.pullback||opening;
 const target=zoomOut?v.wide:v.normal;
 const follow=reduced?1:1-Math.exp(-dt*(zoomOut?11:6));
 v.scale+=(target-v.scale)*follow;
 const width=v.width/v.scale,height=v.height/v.scale;
 // Pan a little toward the direction of travel. Clamp at both desk edges.
 const tx=p.x+clamp(p.vx,-230,230)*.15+Math.cos(p.a)*Math.min(width*.095,70);
 const ty=p.y+clamp(p.vy,-230,230)*.14+Math.sin(p.a)*Math.min(height*.085,55);
 const k=reduced?1:1-Math.exp(-dt*10);
 v.cx=v.cx==null?tx:v.cx+(tx-v.cx)*k;
 v.cy=v.cy==null?ty:v.cy+(ty-v.cy)*k;
 v.x=width>W?(W-width)/2:clamp(v.cx-width/2,0,W-width);
 // In tall fullscreen layouts, pan the desk under the HUD so the player
 // stays above both thumbsticks, even at the bottom spawn-side corners.
 if(v.portrait&&v.expanded&&touch&&!zoomOut){
  const top=v.top/v.scale,bottom=v.bottom/v.scale;
  const lo=-top,hi=H-height+bottom;
  v.y=lo>hi?(lo+hi)/2:clamp(v.cy-height/2+(bottom-top)/2,lo,hi);
 }else v.y=height>H?(H-height)/2+(v.portrait&&touch?Math.min(38,(height-H)*.11):0):clamp(v.cy-height/2,0,H-height);
 v.w=width;v.h=height;
 const u=v.scale*v.dpr;
 c.setTransform(u,0,0,u,-v.x*u,-v.y*u);
 if(width>W||height>H||v.y<0||v.y+height>H){
  c.fillStyle='#09131c';c.fillRect(v.x-2,v.y-2,width+4,height+4);
 }
}
function blend(m,now){
 const s=m.current,r=m.previous;
 const f=clamp((now-m.lastSnap)/(m.local?33:67),0,1);
 if(!r||f===1)return s;
 const shots=new Map(r.shots.map(b=>[b.id,b]));
 function mix(p,q){
  if(!p||p.unit!==q.unit||p.hp<=0||q.hp<=0||Math.abs(p.x-q.x)+Math.abs(p.y-q.y)>155)return q;
  return {...q,x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f,...(p.roll&&q.roll?{roll:p.roll+(q.roll-p.roll)*f}:{})};
 }
 return {...s,players:s.players.map((p,i)=>mix(r.players[i],p)),shots:s.shots.map(b=>mix(shots.get(b.id),b))};
}
function preview(m,p){
 const {a,distance}=mouse?point(mouse):{a:p.a};
 const {x,y,r}=gearTarget(m.opts,p,aim,a,distance),color=GEAR[aim].color;
 c.save();c.lineWidth=2.5;c.strokeStyle=color;c.fillStyle=color+'33';
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.stroke();
 c.setLineDash([9,6]);c.beginPath();c.moveTo(p.x,p.y);c.lineTo(x,y);c.stroke();
 c.fillStyle='#fff';c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.fill();c.restore();
}
function mini(m,s){
 radar.setTransform(220/W,0,0,132/H,0,0);radar.clearRect(0,0,W,H);
 radar.fillStyle='#a1b4c466';
 for(const w of (m.opts.map===3?m.opts.walls:MAPS[m.opts.map].walls))radar.fillRect(w.x,w.y,w.w,w.h);
 if(s.zone){radar.fillStyle='#ffcf58aa';radar.beginPath();radar.arc(W/2,H/2,112,0,Math.PI*2);radar.fill()}
 for(const p of s.players)if(p.hp>0&&canSee(s,m.slot,p.id)){
  radar.fillStyle=p.id===m.slot?'#c4ff30':p.team?'#ff6252':'#4bcbff';
  radar.beginPath();radar.arc(p.x,p.y,p.id===m.slot?47:32,0,Math.PI*2);radar.fill();
 }
 const v=m.view;
 radar.strokeStyle='#ddeeffaa';radar.lineWidth=12;radar.strokeRect(v.x,v.y,v.w,v.h);
}
function hud(m,s,now){
 const p=s.players[m.slot],left=Math.ceil(s.remaining),cd=Math.ceil(p.cd),gearCd=Math.ceil(p.gearCd),intel=Math.ceil(s.recon[p.team]);
 set('clock',Math.floor(left/60)+':'+String(left%60).padStart(2,'0'));
 set('blue',s.scores[0]);set('pink',s.scores[1]);
 set('health',Math.ceil(p.hp));set('ammo',p.reload?'Reloading':p.ammo+' / '+p.maxAmmo);
 $('hp').style.transform='scaleX('+p.hp/100+')';
 $('status').classList.toggle('low',p.hp<=30);
 $('magazine').classList.toggle('loading',p.reload>0);
 set('skillText',cd?cd+'s':KITS[p.kit].skill);
 set('gearText',gearCd?gearCd+'s':'Gear');
 $('skill').classList.toggle('cooling',cd>0);
 $('gear').classList.toggle('cooling',gearCd>0);
 $('swap').classList.toggle('cooling',!!p.switchCd||!s.players.some(q=>q.team===p.team&&q.bot&&q.hp&&!q.switchCd));
 $('intel').hidden=!intel;
 if(intel)set('intel','Recon online · '+intel+'s');
 if(p.unit!==m.unit){
  m.unit=p.unit;
  $('unit').style.color=p.team?'var(--red)':'var(--blue)';
  set('unit',HEROES[p.hero].name+' / 0'+(1+Math.floor(p.unit/2)));
  $('skillIcon').innerHTML=icon(KITS[p.kit].skill);
  $('gearIcon').innerHTML=icon('wheel');
  $('weapon').innerHTML=gunIcon(p.kit);
  set('gun',KITS[p.kit].gun);
 }
 const notice=$('notice'),n=Math.ceil((m.begin-now)/1000);
 const canSwitch=s.players.some(q=>q.bot&&q.team===p.team&&q.hp);
 const msg=n>0?(p.team?'Red':'Blue')+' squad · '+n:p.respawn?(canSwitch?'Switching operator':'Respawn in '+Math.ceil(p.respawn)):now<m.pingUntil?m.ping:'';
 if(m.msg!==msg){
  m.msg=msg;notice.hidden=!msg;notice.textContent=msg;
  if(n>0){const sub=document.createElement('small');sub.textContent=MODES[m.opts.mode].desc;notice.append(sub);sound('count')}
 }
 $('hurt').hidden=now>=m.hitUntil||!p.hp;
 $('directions').hidden=touch||left<81;
 if(now>m.radarAt){mini(m,s);m.radarAt=now+65}
 const feed=$('feed');
 while(feed.firstChild&&Number(feed.firstChild.dataset.end)<now)feed.firstChild.remove();
}
function logKO(s,e,now){
 const line=document.createElement('div'),feed=$('feed');
 for(const [i,id] of [e.by,e.slot].entries()){
  const p=s.players[id],name=document.createElement('b');
  if(i)line.insertAdjacentHTML('beforeend',icon('aim'));
  name.style.color=p.team?'var(--red)':'var(--blue)';
  name.textContent=p.name;line.append(name);
 }
 line.dataset.end=now+3200;
 feed.append(line);if(feed.childElementCount>3)feed.firstChild.remove();
}
function update(m,s){
 const now=performance.now(),old=m.current.players[m.slot],p=s.players[m.slot];
 if(old.unit!==p.unit){
  m.pullback=now+160;cancel();deploy=null;
  ping(m,'Switched to '+HEROES[p.hero].name);sound('switch');
 }else{
  if(old.hp>p.hp){sound('hit');m.hitUntil=now+110;if(!p.hp){cancel();m.streak=0}}
  if(old.ammo>p.ammo)sound(p.kit);
  if(!old.reload&&p.reload)sound('reload');
  if(old.cd<p.cd||old.gearCd<p.gearCd)sound('skill');
 }
 for(const e of s.effects){
  if(e.id<=m.lastEffect)continue;
  m.lastEffect=e.id;
  if(e.type==='blast'||e.type==='splash')sound('blast',clamp(1-Math.hypot(e.x-p.x,e.y-p.y)/600,.08,.75));
  if(e.type!=='pop')continue;
  logKO(s,e,now);
  if(e.by===p.id){
   m.streak=s.t-m.lastKO<3?m.streak+1:1;m.lastKO=s.t;
   ping(m,m.streak===1?'Elimination +1':m.streak===2?'Double kill':m.streak===3?'Triple kill':m.streak+'× streak');
   sound('ko');
  }
 }
 m.previous=m.current;m.current=s;m.lastSnap=now;
 if(s.winner!==null&&active===m){m.stop();m.finish(s,m.slot)}
}
function paint(m,now,dt){
 const s=blend(m,now),p=s.players[m.slot];
 camera(m,p,dt,now);
 draw(c,s,m.opts,m.slot,s.t,m.background);
 if(aim!==null)preview(m,p);
 // Simulation ticks are at most 30 Hz. Keep camera and sprites fluid while
 // avoiding repeated DOM writes at the panel's full 60–120 Hz refresh rate.
 if(now>=m.hudAt||s.t!==m.hudTick||dt===0){
  hud(m,s,now);m.hudTick=s.t;m.hudAt=now+50;
 }
}
function frame(m,now){
 if(active!==m||m.paused)return;
 const dt=clamp((now-m.last)/1000,0,.15);m.last=now;
 // Only solo play can slow down the simulation. Network rooms share one clock.
 if(m.local&&now>=m.begin){
  m.acc+=dt*(wheel() ? .18 : 1);
  while(m.acc>=1/30){
   step(m.game,[controls()],1/30);m.acc-=1/30;
   update(m,snapshot(m.game));if(active!==m)return;
  }
 }else if(!m.local&&now-m.sent>=38){
  m.send(controls());m.sent=now;
 }
 if(!document.hidden)paint(m,now,dt);
 m.raf=requestAnimationFrame(time=>frame(m,time));
}
export function play({profile,opts,snap,slot=0,seconds=3,background,send,finish,menu}){
 active?.stop();battle.hidden=false;$('home').hidden=true;reset();
 let game;
 if(!snap){game=createGame(opts);setPlayer(game,slot,profile);snap=snapshot(game)}
 const now=performance.now();
 const m=active={opts,slot,background,local:!!game,game,current:snap,send,finish,menu,last:now,begin:now+seconds*1000,sent:0,acc:0,hitUntil:0,pingUntil:0,
  pullback:0,hudAt:0,radarAt:0,lastEffect:0,lastKO:-10,streak:0,wide:false,
  update:s=>update(m,s),
  pause(){reset();if(m.local){cancelAnimationFrame(m.raf);m.paused=performance.now()}},
  resume(){if(!m.paused)return;m.last=performance.now();m.begin+=m.last-m.paused;m.paused=0;frame(m,m.last)},
  stop(){cancelAnimationFrame(m.raf);active=null;reset()}
 };
 set('goal',opts.mode?'Hardpoint · 30s':'First to 12');
 $('feed').replaceChildren();$('notice').hidden=true;size(m);frame(m,now);return m;
}

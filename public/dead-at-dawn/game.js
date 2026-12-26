const defaults={film:true,bloom:true,water:true,vol:65,mute:false,sens:100,ads:70,fov:76,quality:'Auto',shake:true,autos:true,fps:false,slots:[0,9],mods:[0,2],best:0};
let opts={...defaults};try{opts={...opts,...JSON.parse(localStorage.deadAtDawnV1||localStorage.bellbreakV1||'{}')}}catch{}
function save(){try{localStorage.deadAtDawnV1=JSON.stringify(opts)}catch{}}
let state='menu',practice=false,mouse=false,aim=false,locked=false,pressed=false,touchMode=false,initialized=false;
let keys={},joy=[0,0],P,shots=[],numbers=[],splinters=[],traces=[],flashes=[],reload=null,swapping=null,kit=[],slot=0,muzzle,cinema=0,clock=0,wave=0,queue=[],next=0,roundEnd=0,score=0,kills=0,shotCount=0,connections=0,critical=0;
let time=0,pop='',popTime=0,hitTime=0,hitColor='',hitType='',lastKO=0,streak=0,hitDmg=0,shotKick=0,flash=0,banner='',bannerTime=0,shake=0,wound=0,hurtDir=0,zoom=0,inspect=0,swayX=0,swayY=0,moveSpeed=0,stride=0,autodelay=0;
let damageMult=1,speedMult=1,rateMult=1,loadMult=1,rangeIndex=0,gunVP,globalId=0;
const action=()=>kit[slot],gun=()=>guns[action().id],eye=()=>[P.x,1.58+P.h+sin(stride*2)*moveSpeed*.022*(1-.92*zoom),P.z];
// Keep player input separate from the recoil layer. Both the camera and
// hit test sample exactly these angles, including during recovery.
const viewYaw=()=>P.yaw+P.drift,viewPitch=()=>P.pitch+P.rise;
function vec(){
 let pitch=viewPitch(),yaw=viewYaw(),flat=cos(pitch);
 return [sin(yaw)*flat,sin(pitch),-cos(yaw)*flat]
}
// Match the speed of reticle movement near the center through each optic.
// With Vesper as the reference, a narrower scope takes smaller angular steps.
function calibrateSights(){
 const half=opts.fov*PI/360,ref=Math.tan(guns[0].handle.fov*half);
 for(let g of guns)g.handle.scale=Math.tan(g.handle.fov*half)/ref
}
calibrateSights();
function lookSpeed(){return lerp(opts.sens,opts.ads*gun().handle.scale,zoom)}
function updateSight(dt,h){
 const target=aim&&!reload&&!swapping&&!inspect?1:0;
 if(target!==P.sight){
  if(target&&zoom<.3)mixFX.handle('aim');
  P.sight=target;
  // Reverse immediately on short taps without an overshoot.
  P.sightVelocity=0
 }
 if(zoom===target)return;
 const k=target?h.raise:58,x=zoom-target,b=P.sightVelocity+k*x,s=Math.exp(-k*dt);
 zoom=target+(x+b*dt)*s;P.sightVelocity=(P.sightVelocity-k*b*dt)*s;
 if(abs(zoom-target)<.0001){zoom=target;P.sightVelocity=0}
}
// Two exponential components give a short rise and a longer return.
// They sum across shots and need no per-frame history or spring substeps.
function recoverKick(dt){
 let h=P.recoil;
 if(!h)return;
 let long=Math.exp(-dt*h.settle),fast=Math.exp(-dt*h.attack);
 P.lift*=long;P.side*=long;P.liftStart*=fast;P.sideStart*=fast;
 P.rise=P.lift-P.liftStart;P.drift=P.side-P.sideStart;
 if(abs(P.lift)+abs(P.side)<.000004)resetKick()
}
function resetKick(){
 P.lift=P.side=P.liftStart=P.sideStart=P.rise=P.drift=0;P.recoil=null
}
function recoil(a,g,step){
 const h=g.handle,pt=h.path[step],size=h.gain*lerp(1,h.brace,zoom);
 const y=pt[1]*size,x=pt[0]*size;
 P.recoil=h;
 P.lift+=y;P.side+=x;P.liftStart+=y;P.sideStart+=x;
 // The sight starts its travel after firing. Catch up the fraction of
 // this simulation step past the scheduled shot of an automatic weapon.
 const over=clamp(-a.cool,0,1/90);
 if(over>0){
  const slow=1-Math.exp(-over*h.settle),fast=1-Math.exp(-over*h.attack);
  P.lift-=y*slow;P.side-=x*slow;P.liftStart-=y*fast;P.sideStart-=x*fast;
  P.rise=P.lift-P.liftStart;P.drift=P.side-P.sideStart
 }
 const f=g.kick*lerp(1,h.brace,zoom);
 shotKick=min(.25,shotKick+f);shake=max(shake,f*.54)
}
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const currentMod=()=>action().mod;
const wpn=(id,mod=0)=>({id,mod,ammo:guns[id].cap,stock:guns[id].stock,cool:0,age:3,burst:0,pattern:0});
function announce(s,t=1.75){banner=s;bannerTime=t}
function message(s,d=1.36){pop=s;popTime=d}
function clearEffects(){shots=[];numbers=[];splinters=[];traces=[];flashes=[];power.length=0;scars.length=0;enemies.length=0;
 reload=swapping=null;popTime=hitTime=shotKick=flash=bannerTime=wound=shake=zoom=inspect=swayX=swayY=stride=moveSpeed=autodelay=0;cinema=.46}
function spawn(type,x,z,target=false){
 let id=globalId++,s=[1,.87,1.29,1.91][type],hp=target?165:([69,52,152,1120][type]+(wave-1)*7);
 let y=type===1?1.08:.1;
 enemies.push({x,z,y,base:y,s,hp,max:hp,kind:type,id,target,phase:id*1.62,sign:id%2?1:-1,flash:0,wait:rnd(1.2,2.8),wind:0,slow:0,burn:0,tick:0,dead:false,appear:0,hit:0,dx:0,dz:0,stuck:0,side:0})
}
const targets=[[-4.06,1.26,0],[0,2.6,0],[4.1,1.26,0],[-3.63,-8.2,1],[3.55,-9.4,2],[8.73,4.2,0]];
const doors=[[0,-15.7],[-5.4,-14.4],[6.6,-15.64],[10,-6.1],[-10,-7.4],[10.8,1.7],[-10.4,2.8],[8.6,14.2],[-8.9,14.3],[0,15.7]];
function start(pr,br=false,drop=0){
 royale=br;equipWorld(br);
 practice=pr;time=clock=wave=score=kills=shotCount=critical=connections=streak=roundEnd=next=0;damageMult=speedMult=rateMult=loadMult=1;
 P={x:0,z:11.4,h:0,vy:0,pitch:0,yaw:0,rise:0,drift:0,sight:0,sightVelocity:0,turnX:0,turnY:0,recoil:null,hp:100,max:100,cd:0,dash:0,mx:0,mz:0,inv:0,vx:0,vz:0};
 kit=pr?guns.map(g=>wpn(g.id,opts.mods[0])):opts.slots.map((id,j)=>wpn(id,opts.mods[j]));
 slot=pr?opts.slots[0]:0;resetKick();clearEffects();if(br){startRoyale(drop);play();return}setupProps();
 if(pr){queue=[];targets.forEach(([x,z,j],k)=>{spawn(j,x,z,true);enemies[k].anchor=x;enemies[k].rail=k===3?1.37:k===4?.84:0});announce('Firing range',1.7)}
 else newWave();
 play()
}
function newWave(){
 wave++;queue=[];roundEnd=0;shots.length=0;
 if(wave===5)queue.push(3);
 let count=[0,5,8,11,14,10][wave];
 for(let i=0;i<count;i++)queue.push(wave>=3&&i%5===3?2:wave>=2&&i%3===1?1:0);
 if(wave>1){
 for(let w of kit){let g=guns[w.id];w.stock=min(g.stock,w.stock+Math.ceil(g.stock*.3));let n=min(g.cap-w.ammo,w.stock);w.ammo+=n;w.stock-=n;w.burst=w.pattern=0}
 reload=swapping=null;P.hp=min(P.max,P.hp+22)
 }
 next=.5;for(let i=0;i<(wave===5?2:3);i++)releaseEnemy(i);
 announce(wave===5?'The bell keeper':'Wave '+wave+'  /  5',1.82);toll()
}
function releaseEnemy(first=-1){
 if(!queue.length)return;
 let type=queue.shift(),points=doors.filter(([x,z])=>hypot(P.x-x,P.z-z)>9&&!enemies.some(e=>!e.dead&&hypot(e.x-x,e.z-z)<2.2));
 let [x,z]=wave===1&&first>=0?[[0,-1.2],[-4.77,-4.1],[5.2,-5]][first]:pick(points.length?points:doors);
 if(type===3){[x,z]=P.z>-5?[0,-13.4]:[0,12.7]}
 spawn(type,x,z)
}
const perks=[
 ['target','Deadeye','Deal 25% more damage.',()=>damageMult+=.25],
 ['bell','Quick hands','Reload 25% faster.',()=>loadMult+=.25],
 ['skull','Iron heart','Gain 25 max health and heal fully.',()=>{P.max+=25;P.hp=P.max}],
 ['load','Overdrive','Raise your fire rate by 20%.',()=>rateMult+=.2],
 ['play','Windstep','Move 15% faster and dash more often.',()=>speedMult+=.15]
];
function requestSwap(k){
 if(state!=='play'||swapping||k===slot||k<0||k>=kit.length)return;
 action().burst=0;swapping={t:0,k,d:guns[kit[k].id].handle.draw};reload=null;autodelay=0;inspect=0;cancelTrigger();mixFX.handle('stow')
}
function requestReload(auto=false){
 if(state!=='play'||swapping||reload)return;
 let a=action(),g=gun();if(a.ammo>=g.cap){if(!auto&&!aim){inspect=1.08;mixFX.handle('check')};return}
 if(!practice&&a.stock<=0){message('Out of ammo  ·  Switch weapons');clack(2);return}
 cancelTrigger();inspect=0;autodelay=0;a.burst=0;reload={t:0,d:g.reload/loadMult,id:g.id,old:a.ammo,stage:0};mixFX.reloadStage(g,0)
}
// Resolve a ready trigger on the input edge, before the next frame. Queue
// a single near-ready tap for 95 ms without speeding up the weapon.
let triggerUntil=-1;
function cancelTrigger(){pressed=false;triggerUntil=-1}
function pullTrigger(){
 if(state!=='play')return;
 pressed=true;triggerUntil=time+.095;inspect=0;
 tryShot(true)
}
function tryShot(edge=false){
 if(swapping||reload||!kit.length||P.dash>=.07)return;
 const a=action(),g=gun();
 if(a.cool>0||!a.ammo)return;
 const hold=g.mode==='auto'||g.mode==='arc'||g.mode==='bolt';
 if(!pressed&&!a.burst&&!(mouse&&hold))return;
 if(g.mode==='burst'&&!a.burst)a.burst=3;
 if(a.burst)a.burst--;
 inspect=0;cancelTrigger();if(edge)a.cool=0;fireGun();
 // Only carry over sub-frame timing for continuous fire.
 a.cool+=60/(g.rpm*rateMult)+(g.mode==='burst'&&!a.burst?.21:0);
 if(!a.ammo){a.burst=0;autodelay=.32}
}
function armsTick(dt){
 if(pressed&&triggerUntil>=0&&time>triggerUntil)cancelTrigger();
 let a=action(),g=gun();
 for(let w of kit){w.cool=max(-dt,w.cool-dt);w.age+=dt}
 if(swapping){swapping.t+=dt/swapping.d;if(swapping.t>=.49&&slot!==swapping.k){slot=swapping.k;action().pattern=0;shotKick=0;mixFX.handle('draw');if(practice)message(gun().name+'   ·   '+gun().kind,1)}
 if(swapping.t<1)return;swapping=null;a=action();g=gun()}
 if(reload){
 let r=reload;r.t+=dt/r.d;
 if(r.stage===0&&r.t>.24){r.stage++;mixFX.reloadStage(g,1);
 if(g.pellets>1)for(let k=0;k<g.cap-r.old;k++)eject(k%2?1:-1,true)}
 if(r.stage===1&&r.t>.51){r.stage++;let n=practice?g.cap-a.ammo:min(g.cap-a.ammo,a.stock);a.ammo+=n;if(!practice)a.stock-=n;mixFX.reloadStage(g,2)}
 if(r.stage===2&&r.t>.746){r.stage++;mixFX.reloadStage(g,3)}
 if(r.stage===3&&r.t>.89){r.stage++;mixFX.reloadStage(g,4)}
 if(r.t<1)return;reload=null;a.pattern=0
 }
 if(!a.ammo){
 if(!autodelay)autodelay=.28;
 autodelay-=dt;
 if(autodelay<=0&&opts.autos&&(a.stock||practice))requestReload(true);
 else if(pressed){clack(1.9);message(a.stock||practice?'Reload':'Empty  ·  Swap weapons')}
 if(!practice&&!kit.some(w=>w.ammo+w.stock>0)){if(autodelay< -1.45){a.stock=g.cap;autodelay=0;message('Emergency ammunition');requestReload(true)}}
 cancelTrigger();return
 }
 if(royale&&BR.heal>0&&!pressed)return;
 tryShot();
 if(triggerUntil<0)pressed=false
}
// Test the two horizontal slabs first. Most rays miss a wall by
// width or depth alone. Zero marks a ray parallel to that pair of faces.
function boxHit(o,ix,iy,iz,b,limit){
 let lo=0,hi=limit;
 if(ix){
  const w=ix>0?b.w:-b.w;
  let x=(b.x-w-o[0])*ix,X=(b.x+w-o[0])*ix;
  if(x>lo)lo=x;if(X<hi)hi=X;
  if(hi<lo)return Infinity
 }else if(abs(o[0]-b.x)>b.w)return Infinity;
 if(iz){
  const d=iz>0?b.d:-b.d;
  let z=(b.z-d-o[2])*iz,Z=(b.z+d-o[2])*iz;
  if(z>lo)lo=z;if(Z<hi)hi=Z;
  if(hi<lo)return Infinity
 }else if(abs(o[2]-b.z)>b.d)return Infinity;
 if(iy){
  let y=((iy>0?0:b.h)-o[1])*iy,Y=((iy>0?b.h:0)-o[1])*iy;
  if(y>lo)lo=y;if(Y<hi)hi=Y;
  if(hi<lo)return Infinity
 }else if(abs(o[1]-b.h*.5)>b.h*.5)return Infinity;
 return lo
}
function raySolid(o,v,limit=125){
 let t=limit,b=null;
 if(v[1]<-.0001)t=min(t,-o[1]/v[1]);
 // Precompute reciprocals once per ray, including for shotgun pellets.
 const ix=abs(v[0])<1e-7?0:1/v[0],iy=abs(v[1])<1e-7?0:1/v[1],iz=abs(v[2])<1e-7?0:1/v[2];
 let far=min(t,160);
 for(let i=0;i<2;i++){
  const list=i?crates:walls;
  for(let j=0;j<list.length;j++){
   const a=list[j];if(a.hp<=0)continue;
   const n=boxHit(o,ix,iy,iz,a,far);
   // Do not replace an equal endpoint or a tied hit due to rounding.
   if(n<t-1e-12){b=a;t=far=n}
  }
 }
 return {t,b}
}
function los(p,q){let d=sub(q,p),l=hypot(...d);return raySolid(p,times(d,1/(l||1)),l).t>=l-.05}
function sphereHit(v,x,y,z,r){
 const u=x*v[0]+y*v[1]+z*v[2];
 if(u<=0)return Infinity;
 const disc=r*r-(x*x+y*y+z*z-u*u);
 return disc>=0?max(.001,u-sqrt(disc)):Infinity
}
function point(e,h=1){return [e.x,e.y+e.s*h,e.z]}
function floatNum(e,n,crit,origin=point(e,1.65)){
 let same=numbers.find(k=>k.id===e.id&&k.t>.51);
 if(same){same.n+=n;same.t=.69;same.crit||=crit;return}
 numbers.push({id:e.id,p:origin,n,t:.72,crit,off:rnd(-.45,.45)})
}
function hurt(e,n,crit=false,mod=-1,v=null){
 if(e.dead)return;let actual=Math.ceil(n);e.hp-=actual;e.hit=.096;e.flash=.073;
 if(v){e.dx+=v[0]*actual*.046/e.s;e.dz+=v[2]*actual*.046/e.s}
 if(mod===0){e.burn=1.7;e.tick=.38}
 if(mod===1)e.slow=2;
 floatNum(e,actual,crit);hitTime=.175;hitType=crit?'head':'hit';hitDmg=actual;
 if(e.hp>0)return;
 e.dead=true;e.respawn=1.38;hitType='kill';if(crit)critical++;
 let p=point(e);burst(p,26,crit?0xffb539:0xc32d55,6);burst(p,14,0xffe4a3,4);flareAt(p,.31,1.33,'255,63,54');
 mixFX.killSound(e,crit);if(royale){royaleKill(e,crit,mod);return}
 if(!practice){
 streak=time-lastKO<3.2?min(streak+1,5):1;lastKO=time;
 let value=([100,140,225,1300][e.kind]+(crit?75:0))*streak;score+=value;kills++;
 message((crit?'Headshot':'Vanquished')+'  +'+value+(streak>1?'  ×'+streak:''),1.12);
 if(mod===2)P.hp=min(P.max,P.hp+4);
 if(kills%3===0||random()<.26)power.push({x:e.x,z:e.z,type:(kills%3===0&&P.hp<P.max)?1:0})
 }else{kills++;message(crit?'Headshot':'Target down',.66)}
}
function hurtPlayer(n,x,z,source="Impact"){
 if(practice||P.inv>0||state!=='play')return;
 let armorBefore=P.armor;if(royale){let absorbed=min(P.armor,Math.ceil(n*.63));P.armor-=absorbed;n-=absorbed;BR.cause=source;BR.heal=0}
 P.hp=max(0,P.hp-n);P.inv=.45;wound=.68;hurtDir=atan2(x-P.x,P.z-z);shake=.11;
 mixFX.damage(x,z,armorBefore>0&&!P.armor);if(!P.hp)finish(false)
}
function flareAt(p,t,s,c='255,144,48'){flashes.push({p,t,max:t,s,c})}
function bit(p,v,t,size,color,long=1,gravity=10,casing=0){
 if(splinters.length>=205)splinters.shift();splinters.push({p,v,t,size,color:col(color),long,gravity,casing,spin:rnd(-12,12),start:t})
}
function burst(p,n,c,s){for(let i=0;i<n;i++)bit(p,[rnd(-s,s),rnd(0,s),rnd(-s,s)],rnd(.21,.83),rnd(.019,.079),c,rnd(.4,3))}
function eject(d=1,shell=false){
 let yaw=viewYaw(),p=at(M(...eye(),viewPitch(),-yaw),.17,-.19,-.55);
 let v=[cos(yaw)*d*rnd(1.5,3.6),rnd(1.46,2.58),sin(yaw)*d*2.66];
 bit(p,v,1.26,shell?.059:.035,shell?0xff4132:0xffb233,2.55,10,shell?2:1)
}
function impact(p,b,v,n,bolt=false){
 if(royale&&opts.water&&p[1]<.08)waterRipple(p[0],p[2],time,1.5);
 if(b&&b.hp>0){
 b.hp-=n;let keg=b.type==='keg';burst(p,5,keg?0xffcd5a:0xc88952,2.1);
 if(b.hp<=0){
 let c=[b.x,.78,b.z];burst(c,26,keg?0xff7334:0xa96444,5.1);crack(b.type,c);
 if(keg){flareAt(c,.51,4.6);explosion(c,4.92,211);shake=.18;if(distance(P,b)<3.8)hurtPlayer(17,b.x,b.z)}
 else power.push({x:b.x,z:b.z,type:0})
 }return
 }
 let face=[0,1,0];if(b){
 let q=[abs(abs(p[0]-b.x)-b.w),abs(p[1]-b.h),abs(abs(p[2]-b.z)-b.d)],a=q.indexOf(min(...q));
 face=[0,0,0];face[a]=v[a]>0?-1:1
 }
 let a=add(p,times(face,.038));scars.push({p:a,n:face,v,bolt});if(scars.length>76)scars.shift();
 burst(p,3,0xa98c9d,1.87);burst(p,2,0xffbd54,2.34);flareAt(p,.106,.43)
}
function explosion(p,r,dmg){
 for(let e of enemies)if(!e.dead){let d=hypot(...sub(p,point(e)));if(d<r&&los(p,point(e)))hurt(e,dmg*(1-d/r),false,-1,norm(sub(point(e),p)))}
}
function trace(a,b,arc=false,t=.073){traces.push({a,b,arc,t,max:t});if(traces.length>54)traces.shift()}
function fireGun(){
 if(royale){P.sound=time+(gun().id===3?.18:1.48);BR.heal=0}
 const a=action(),g=gun(),h=g.handle,o=eye(),dir=vec(),yaw=viewYaw(),pitch=viewPitch();
 const count=g.pellets,wide=count>1,spread=g.spread*lerp(1,wide?.72:0,zoom)*(1+moveSpeed*.32+shotKick);
 let step=wide?g.cap-a.ammo:a.age>h.reset?0:a.pattern;
 if(g.mode==='burst')step=2-a.burst;
 step%=h.path.length;a.pattern=(step+1)%h.path.length;
 let connected=false,crit=false;
 const start=at(M(...o,pitch,-yaw),lerp(.162,0,zoom),-.197,-1.34);
 const right=wide||g.id===4&&spread>0?[cos(yaw),0,sin(yaw)]:null,up=right&&cross(right,dir);
 const group=wide?g.groups[step]:null,through=g.mode==='pierce'||g.mode==='bolt';
 a.age=0;a.ammo--;shotCount++;flash=.094;boom(g);if(count===1&&g.id!==3&&g.id!==8)eject(g.id===7?-1:1);
 for(let l=0;l<count;l++){
 let v=dir;
 if(l||g.id===4&&spread>0&&step>0){
  let dx,dz;
  if(group){dx=group[l][0]*spread;dz=group[l][1]*spread}
  else{
   // Only the unshouldered SMG has a broad cone. Its first round
   // remains true and sustained fire follows the same sequence.
   let phase=step*2.399963,rad=spread*min(.86,.21+.094*step);
   dx=rad*cos(phase);dz=rad*sin(phase)
  }
  v=norm([dir[0]+right[0]*dx+up[0]*dz,dir[1]+up[1]*dz,dir[2]+right[2]*dx+up[2]*dz])
 }
 let block=raySolid(o,v),end=block.t,stop=false;
 // Only piercing weapons need a sorted list. A single-hit round keeps
 // one nearest target, even on a shotgun shot into a crowded street.
 let hits=through?[]:null,closest=null,critHead=false;
 for(let e of enemies){if(e.dead||e.appear<.13)continue;
 let x=e.x-o[0],z=e.z-o[2],y=e.y-o[1],s=e.s;
 let head=sphereHit(v,x,y+s*(royale?1.5:1.39),z,s*(royale?.354:.495)),
     body=sphereHit(v,x,y+s*(royale?.809:.702),z,s*(royale?.503:.58)),t=min(head,body);
 if(t>=end)continue;
 if(through)hits.push({e,t,head:head<body});
 else{end=t;closest=e;critHead=head<body}
 }
 if(through)hits.sort((a,b)=>a.t-b.t);
 for(let i=0;i<(through?hits.length:closest?1:0);i++){
 let foe=through?hits[i].e:closest,range=through?hits[i].t:end,isHead=through?hits[i].head:critHead;
 let p=add(o,times(v,range)),n=g.dmg*damageMult*(isHead?1.85:1)*(count>1?clamp(1.25-range*.043,.33,1):1);
 hurt(foe,n,isHead,currentMod(),v);connected=true;crit||=isHead;
 burst(p,isHead?7:4,isHead?0xffd575:0xff4a51,2.84);flareAt(p,.12,.57,'255,108,60');
 if(g.mode==='arc'){
 let from=foe,source=point(foe);
 for(let j=0;j<2;j++){
  let near=null,target=null,best=36;
  for(let e of enemies){
   if(e.dead||e===foe||e===from)continue;
   const dx=from.x-e.x,dz=from.z-e.z,d2=dx*dx+dz*dz;
   if(d2>=best)continue;
   const tip=point(e);
   if(los(source,tip)){near=e;target=tip;best=d2}
  }
  if(!near)break;
  trace(source,target,true,.14);hurt(near,n*.58,false,currentMod());from=near;source=target
 }}
 if(!through)stop=true
 }
 let p=add(o,times(v,end));if(!stop&&end<120){
 impact(p,block.b,v,g.dmg*damageMult,g.id===3);
 if(!l&&g.mode!=='blast'&&!(block.b?.hp<=0)){
  let surface=block.b?.type;
  if(surface==='keg')surface='metal';
  if(royale&&p[1]<.08&&inPuddle(p[0],p[2]))surface='water';
  crack(surface,p)
 }
 }
 if(g.mode==='blast'&&end<120){let c=add(p,times(v,-.16));explosion(c,3.1,47*damageMult);burst(c,22,0xff8139,5);flareAt(c,.38,2.28);if(!(block.b?.type==='keg'&&block.b.hp<=0))crack('keg',c)}
 if(g.id===3)trace(start,p,false,.135);
 else if(l<4)trace(start,p,g.id===8,g.id===8?.116:.061)
 }
 if(connected){connections++;hitSnd(crit);if(royale&&crit)BR.headflash=.18}
 recoil(a,g,step)
}
function collide(p,r){
 let w=royale?42:15.8,d=royale?42:17.64;p.x=clamp(p.x,-w+r,w-r);p.z=clamp(p.z,-d+r,d-r);
 for(let list of [walls,crates])for(let b of list){
 if(b.hp<=0)continue;
 let x=p.x-clamp(p.x,b.x-b.w,b.x+b.w),z=p.z-clamp(p.z,b.z-b.d,b.z+b.d),d=x*x+z*z;
 if(d===0){let cx=b.w-abs(p.x-b.x),cz=b.d-abs(p.z-b.z);if(cx<cz)p.x=b.x+(p.x>=b.x?1:-1)*(b.w+r);else p.z=b.z+(p.z>=b.z?1:-1)*(b.d+r)}else if(d<r*r){let t=r/sqrt(d)-1;p.x+=x*t;p.z+=z*t}
 }}
function dash(){
 if(P.cd>0)return;let x=Number(!!keys.KeyD)-Number(!!keys.KeyA)+joy[0],z=Number(!!keys.KeyW)-Number(!!keys.KeyS)-joy[1];if(!x&&!z)z=1;
 let d=hypot(x,z);P.mx=(x*cos(P.yaw)+z*sin(P.yaw))/d;P.mz=(x*sin(P.yaw)-z*cos(P.yaw))/d;P.cd=1.84/speedMult;P.dash=.164;P.inv=max(P.inv,.21);if(royale)BR.heal=0;whoosh()
}
function playerTick(dt){
 let x=Number(!!keys.KeyD)-Number(!!keys.KeyA)+joy[0],z=Number(!!keys.KeyW)-Number(!!keys.KeyS)-joy[1],d=max(1,hypot(x,z));
 const h=gun().handle;
 updateSight(dt,h);recoverKick(dt);
 if(edgeTurn||keys.ArrowRight||keys.ArrowLeft||keys.ArrowUp||keys.ArrowDown){
  const speed=lookSpeed()*.01;
  if(edgeTurn)P.yaw+=edgeTurn*dt*2.53*speed;
  // Short key presses make tiny corrections. A sustained turn reaches
  // normal speed in 110 ms. Releasing a key stops movement immediately.
  const horizontal=+!!keys.ArrowRight-+!!keys.ArrowLeft,vertical=+!!keys.ArrowUp-+!!keys.ArrowDown;
  P.turnX=horizontal?horizontal*min(.11,dt+max(0,horizontal*P.turnX)):0;
  P.turnY=vertical?vertical*min(.11,dt+max(0,vertical*P.turnY)):0;
  if(horizontal)P.yaw+=horizontal*dt*speed*lerp(.34,2.16,smooth(abs(P.turnX)/.11));
  if(vertical)P.pitch=clamp(P.pitch+vertical*dt*speed*lerp(.245,1.46,smooth(abs(P.turnY)/.11)),-1.38,1.38)
 }else P.turnX=P.turnY=0;
 let speed=(royale&&BR.heal>0?.58:1)*(keys.ShiftLeft||keys.ShiftRight?7.32:5.27)*speedMult*lerp(1,h.strafe,zoom);
 P.vx=lerp(P.vx,(x*cos(P.yaw)+z*sin(P.yaw))*speed/d,1-Math.exp(-dt*20));
 P.vz=lerp(P.vz,(x*sin(P.yaw)-z*cos(P.yaw))*speed/d,1-Math.exp(-dt*20));
 P.cd=max(0,P.cd-dt);P.dash=max(0,P.dash-dt);P.inv=max(0,P.inv-dt);
 let oldX=P.x,oldZ=P.z;
 P.x+=(P.dash>0?P.mx*24.6:P.vx)*dt;P.z+=(P.dash>0?P.mz*24.6:P.vz)*dt;collide(P,.34);
 moveSpeed=clamp(hypot(P.vx,P.vz)*.158);let before=floor(stride/PI);stride+=min(dt*moveSpeed*12,hypot(P.x-oldX,P.z-oldZ)*1.9);
 if(floor(stride/PI)!==before&&P.h===0&&P.dash<=0)mixFX.step();
 P.vy-=dt*20;P.h+=P.vy*dt;if(P.h<=0){if(P.vy< -3)mixFX.step(true);P.h=0;P.vy=0}
 let decay=Math.exp(-dt*16);shotKick*=Math.exp(-dt*(6+h.settle*.8));swayX*=decay;swayY*=decay;
 for(let i=power.length-1;i>=0;i--)if(distance(power[i],P)<1.31){
 let a=power[i];if(royale&&a.type>=2){if(collectSupply(a))power.splice(i,1);continue}if(a.type){if(P.hp>=P.max)continue;P.hp=min(P.max,P.hp+27);message('+27 health')}
 else{for(let w of kit)w.stock=min(guns[w.id].stock,w.stock+2*guns[w.id].cap);message(practice?'Unlimited reserves':'Ammunition collected')}
 power.splice(i,1);clack(1.6)
 }
}
function mobTick(e,dt){
 if(e.dead){if(practice&&(e.respawn-=dt)<=0){e.dead=false;e.hp=e.max;e.appear=0;e.burn=e.slow=0}return}
 e.appear+=dt;e.flash=max(0,e.flash-dt);e.hit=max(0,e.hit-dt);e.slow=max(0,e.slow-dt);
 if(e.burn>0){e.burn-=dt;e.tick-=dt;if(e.tick<=0){e.tick=.38;hurt(e,5);burst(point(e),3,lava,1.33);if(e.dead)return}}
 e.y=e.base+.094*sin(e.phase+time*2.48);
 if(practice){e.x=e.anchor+e.rail*sin(time*1.05+e.phase);return}
 let t=dt*(e.slow>0?.53:1),dx=P.x-e.x,dz=P.z-e.z,d=max(.001,hypot(dx,dz)),vx=dx/d,vz=dz/d;
 let boss=e.kind===3,shooter=boss||e.kind===1,reach=boss?3.06:1.19*e.s+.31,visible=los(point(e),[P.x,P.h+1.1,P.z]);
 let forward=shooter&&visible&&d<(boss?6:10.6)?(d<4?-1:0):1;
 let strafe=shooter&&visible?.64*e.sign:.115*sin(time*1.48+e.phase);
 let speed=([1.81,1.92,1.49,1.9][e.kind]+wave*.13)*(e.wind>0?.24:1)*span(e.appear,0,.52);
 if(!shooter&&d<reach*.85)forward=0;
 if(e.side>0){e.side-=t;strafe=e.sign;forward=.27}
 let mx=vx*forward+vz*strafe,mz=vz*forward-vx*strafe;
 for(let other of enemies){if(other===e||other.dead)continue;let l=distance(e,other);if(l<.58*(e.s+other.s)&&l>.001){mx+=(e.x-other.x)/l;mz+=(e.z-other.z)/l}}
 let prev=[e.x,e.z];e.x+=mx*speed*t+e.dx*dt;e.z+=mz*speed*t+e.dz*dt;e.dx*=1-9*dt;e.dz*=1-9*dt;collide(e,.42*e.s);
 if(forward&&hypot(prev[0]-e.x,prev[1]-e.z)<speed*t*.5)e.stuck+=t;else e.stuck=max(0,e.stuck-t*2);
 if(e.stuck>.19){e.stuck=0;e.side=rnd(.8,1.75);if(random()<.18)e.sign*=-1}
 e.wait-=t;
 if(e.wind>0){
 e.wind-=t;
 if(e.wind<=0){
 if(shooter){
 let p=point(e,1.29),v=norm(sub([P.x,1.13+P.h,P.z],p));
 for(let k=boss?-2:0;k<=(boss?2:0);k++){
 let dir=at(M(0,0,0,0,k*.15),...v);
 shots.push({p,v:times(dir,boss?9.77:7.54),dmg:boss?15:11,t:5})
 }
 sfx(570,119,.35,.12,'triangle',0,sin(atan2(-dx,dz)-P.yaw));e.wait=boss?1.76:2.21
 }else{
 if(d<reach+.43&&visible&&P.h<1.19)hurtPlayer(e.kind===2?21:13,e.x,e.z);e.wait=1.1
 }}}
 else if(e.wait<=0&&visible&&d<(shooter?23:reach)){e.wind=shooter?.6:.4;mixFX.warn(e)}
}
function tick(dt){
 time+=dt;clock+=dt;
 flash=max(0,flash-dt);shake=max(0,shake-dt);wound=max(0,wound-dt);hitTime=max(0,hitTime-dt);popTime=max(0,popTime-dt);bannerTime=max(0,bannerTime-dt);inspect=max(0,inspect-dt);cinema=max(0,cinema-dt);
 playerTick(dt);armsTick(dt);
 if(royale){royaleTick(dt);if(state!=='play')return}
 else for(let e of enemies){mobTick(e,dt);if(state!=='play')return}
 mixFX.listen();
 for(let j=shots.length-1;j>=0;j--){
 let a=shots[j],p=add(a.p,times(a.v,dt)),b=hypot(P.x-p[0],P.z-p[2])<.55&&p[1]>P.h-.13&&p[1]<P.h+1.93;
 if(b||!los(a.p,p)||(a.t-=dt)<0){if(b)hurtPlayer(a.dmg,a.p[0],a.p[2],"Spitter");burst(p,5,lava,1.96);shots.splice(j,1)}
 else a.p=p
 }
 if(state!=='play')return;
 for(let list of [traces,flashes,numbers,splinters]){
 for(let j=list.length-1;j>=0;j--){let f=list[j];f.t-=dt;if(f.t<=0){list[j]=list[list.length-1];list.pop();continue}
 if(f.v){f.v[1]-=f.gravity*dt;f.p=add(f.p,times(f.v,dt));if(f.p[1]<.046){if(f.casing&&!f.landed){f.landed=true;mixFX.casing(f.p,f.casing===2)}f.v[1]=abs(f.v[1])*.32;f.p[1]=.046}}
 }}
 if(practice||royale)return;
 let living=enemies.filter(e=>!e.dead).length;
 if(queue.length&&(next-=dt)<=0&&living<min(4+wave,8)){releaseEnemy();living++;next=1.41-wave*.094}
 if(!living&&!queue.length){
 if(!roundEnd){roundEnd=time+1.12;shots.length=0;score+=wave*150}
 else if(time>=roundEnd){roundEnd=0;if(wave===5)finish(true);else choosePerk()}
 }
}

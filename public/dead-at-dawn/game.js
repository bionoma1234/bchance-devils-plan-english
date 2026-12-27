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
 for(let g of guns)g.handle.scale=Math.tan(g.handle.fov*half)/ref;
 for(const w of kit)if(w.fit)calibrateFit(w.fit,guns[w.id])
}
calibrateSights();
function lookSpeed(){return lerp(opts.sens,opts.ads*(action().fit?.scale??gun().handle.scale),zoom)}
function updateSight(dt,h){
 // When aim is held, bring the weapon up as the support hand
 // finishes reseating. Keep the trigger on the real action clock.
 const target=aim&&(!reload||reload.t>.955)&&(!swapping||swapping.t>.89)&&!inspect?1:0;
 if(target!==P.sight){
  if(target&&zoom<.3)mixFX.handle('aim');
  P.sight=target;
  // Reverse immediately on short taps without an overshoot.
  P.sightVelocity=0
 }
 if(zoom===target)return;
 const k=target?h.raise*(siege?1+.12*siege.ranks[11]:1)*(action().fit?.aim||1):58,x=zoom-target,b=P.sightVelocity+k*x,s=Math.exp(-k*dt);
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
 const brace=(siege?(siege.buffs[6]>0?0:1-.1*siege.ranks[6]):1)*(a.fit?.kick||1);
 const h=g.handle,pt=h.path[step],size=h.gain*lerp(1,h.brace,zoom)*brace;
 const y=pt[1]*size,x=pt[0]*size*(a.fit?.lateral||1);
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
 const f=g.kick*lerp(1,h.brace,zoom)*brace;
 shotKick=min(.25,shotKick+f);shake=max(shake,f*.54)
}
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const currentMod=()=>action().mod;
const wpn=(id,mod=0)=>({id,mod,ammo:guns[id].cap,stock:guns[id].stock,cool:0,age:3,burst:0,pattern:0,sequence:0,nextPulse:0});
function announce(s,t=1.75){banner=s;bannerTime=t}
function message(s,d=1.36){pop=s;popTime=d}
function clearEffects(){shots=[];numbers=[];splinters=[];traces=[];flashes=[];power.length=0;scars.length=0;enemies.length=0;
 reload=swapping=null;popTime=hitTime=shotKick=flash=bannerTime=wound=shake=zoom=inspect=swayX=swayY=stride=moveSpeed=autodelay=0;cinema=.46}
function spawn(type,x,z,target=false){
 let id=globalId++,s=[1,.87,1.29,1.91][type],hp=target?165:([69,52,152,1120][type]+(wave-1)*7);
 let y=type===1?1.08:.1;
 enemies.push({x,z,y,base:y,s,hp,max:hp,kind:type,id,target,phase:id*1.62,sign:id%2?1:-1,flash:0,wait:rnd(1.2,2.8),wind:0,slow:0,burn:0,tick:0,dead:false,appear:0,hit:0,dx:0,dz:0,stuck:0,side:0})
}
const doors=[[0,-15.7],[-5.4,-14.4],[6.6,-15.64],[10,-6.1],[-10,-7.4],[10.8,1.7],[-10.4,2.8],[8.6,14.2],[-8.9,14.3],[0,15.7]];
function start(pr,br=false,drop=0,checkpoint=null,loan=null){
 siege=pr||br?null:freshSiege();rangeStock=false;rangeLoan=pr?loan:null;
 royale=br;equipWorld(br,pr);
 practice=pr;time=clock=wave=score=kills=shotCount=critical=connections=streak=roundEnd=next=0;damageMult=speedMult=rateMult=loadMult=1;
 P={sprint:0,land:0,x:0,z:11.4,h:0,vy:0,pitch:0,yaw:0,rise:0,drift:0,sight:0,sightVelocity:0,turnX:0,turnY:0,recoil:null,hp:100,max:100,cd:0,dash:0,mx:0,mz:0,inv:0,vx:0,vz:0};
 kit=pr?guns.map(g=>wpn(g.id,opts.mods[g.id===opts.slots[1]?1:0])):opts.slots.map((id,j)=>wpn(id,opts.mods[j]));
 slot=pr?opts.slots[0]:0;resetKick();clearEffects();if(br){startRoyale(drop);play();return}
 if(pr){for(const a of kit)resetBuildScores(a,true);
  syncFittings(true);setupProps();crates.length=3;
  // Keep the breakables out on the wings, beyond blast range of the lanes.
  for(let i=0;i<3;i++){crates[i].x=[-8.1,-9.55,9][i];crates[i].z=9.85}
  queue=[];configureRange(10,0,false);cinema=0}
 else{if(checkpoint)restoreSiege(checkpoint);else siege.loan=validLoan(loan,1,opts.slots);newWave(!!checkpoint)}
 play()
}
// Abbey Siege. Wave boundaries are the save points. Nothing transient
// (scene nodes, active projectiles or references to enemies) is serialized.
const SIEGE_MAX=50,SIEGE_KEY='deadAtDawnSiege1';
// The Forge is a browser-local Siege profile. Keep permanent equipment
// separate from checkpointed blessings, one-wave loans and timed relics.
const FORGE_KEY='deadAtDawnForge1',rankCosts=[2,4,6,8,10],grade=['Stock','I','II','III','IV','V'];
const sockets={
 muzzle:[
  ['Factory','Standard report',0],
  ['Suppressor','Quieter shots, dim flash · −8% recoil, −6% aim speed',0],
  ['Compensator','−22% recoil · +8% spread',0]
 ],
 mag:[
  ['Standard','Factory capacity',0],
  ['Extended mag','+33% capacity · −10% reload speed, −5% aim speed',0],
  ['Fast loader','+25% reload speed · −4% draw speed',0]
 ],
 grip:[
  ['Standard','Original fore-end',0],
  ['Vertical grip','−18% recoil · −7% aim speed',0],
  ['Angled grip','+10% aim speed · −18% spread',0]
 ],
 stock:[
  ['Standard','Original shoulder support',0],
  ['Skeletal stock','+20% draw, +13% ADS movement · +10% recoil',0],
  ['Padded stock','−16% recoil · −8% draw and ADS movement',0]
 ],
 optic:[
  ['Native','Original sight',0],
  ['Reflex','1.25× red dot · +12% aim speed',0],
  ['Holographic','1.6× ring and dot · −10% spread',0],
  ['Marksman','2.5× scope · −16% aim speed',0]
 ],
 rail:[
  ['Standard','Original handling',0],
  ['Stabilizer','28% less recoil',0],
  ['Quickdraw','25% faster aim and draw',0],
  ['Focus rail','−28% spread, +15% headshot damage',1]
 ],
 core:[
  ['Empty','No elemental pulse',0],
  ['Arc coil','Shock a nearby foe within 6 m',2],
  ['Ember cell','Blast and ignite a 3 m area',3],
  ['Frost cell','Slow nearby foes for 2 s · 4 m',4]
 ]
};
const fittingKeys=Object.keys(sockets);
const masterwork=[
 ['Drumbeat','Every fifth shot in a magazine deals 50% more damage.'],
 ['Mercy','Headshots restore 3 HP.'],
 ['Throughline','Piercing hits after the first deal 40% more damage.'],
 ['Quiver','Headshots return a bolt to your reserves.'],
 ['Last dance','The lower half of the magazine deals 20% more damage.'],
 ['Shock front','Slug blasts reach 40% farther.'],
 ['Close quarters','Deal 25% more damage inside 6 m.'],
 ['Crescendo','The third bullet in a burst deals 35% more damage.'],
 ['Conduit','Arcs can jump to a third nearby enemy.'],
 ['Final word','The last shell deals 30% more damage.']
];
const forgeInt=(v,cap)=>Number.isInteger(v)&&v>=0&&v<=cap?v:0;
// Named builds are snapshots of permanent sockets. Ranks belong to the
// weapon and loans belong to a wave. Neither can be copied into a slot.
const BUILD_LIMIT=6,BUILD_NAME_MAX=24;
function cleanBuildName(value){
 if(typeof value!=='string')return '';
 const name=value.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
 return name.length<=BUILD_NAME_MAX?name:''
}
function buildTaken(list,name,except=-1){
 const folded=name.toLowerCase();
 return list.some((b,i)=>i!==except&&b.name.toLowerCase()===folded)
}
function legalParts(parts,rank){
 return parts&&fittingKeys.every(k=>Number.isInteger(parts[k])&&sockets[k][parts[k]]?.[2]<=rank)
}
function copyParts(from){
 const parts={};
 for(const key of fittingKeys)parts[key]=from[key];
 return parts
}
const sameParts=(a,b)=>fittingKeys.every(k=>a[k]===b[k]);
function readBuilds(data,weapons){
 const selected=weapons.map(()=>-1);
 const builds=weapons.map((w,id)=>{
  const list=[],stored=data.builds?.[id];
  if(Array.isArray(stored))for(let i=0;i<min(stored.length,BUILD_LIMIT);i++){
   const entry=stored[i],name=cleanBuildName(entry?.name);
   if(!name||buildTaken(list,name)||!legalParts(entry?.parts,w.rank))continue;
   if(data.selected?.[id]===i&&sameParts(w,entry.parts))selected[id]=list.length;
   list.push({name,parts:copyParts(entry.parts)})
  }
  return list
 });
 return {builds,selected}
}
function readForge(){
 let data=null;
 try{data=JSON.parse(localStorage[FORGE_KEY]||'null')}catch{}
 if(data?.v!==1)data={};
 const weapons=guns.map((_,i)=>{
  const a=data.weapons?.[i],rank=forgeInt(a?.rank,5),fit={rank};
  for(const key of fittingKeys){
   const val=forgeInt(a?.[key],sockets[key].length-1);
   fit[key]=sockets[key][val][2]<=rank?val:0
  }
  return fit
 });
 const rewards=Object.create(null);
 for(const [run,n] of Object.entries(data.rewards||{}).slice(-12)){
  if(validRunId(run))rewards[run]=forgeInt(n,50)
 }
 return {v:1,embers:forgeInt(data.embers,9999999),weapons,rewards,...readBuilds(data,weapons)}
}
function validRunId(id){return typeof id==='string'&&/^(run|old)-[a-z0-9-]{1,65}$/.test(id)}
let forge=readForge(),forgeSaved=true,forgePreview=null,forgeSerial=0;
function saveForge(){
 try{localStorage[FORGE_KEY]=JSON.stringify(forge);forgeSaved=true}catch{forgeSaved=false}
}
const buildsFor=id=>Number.isInteger(id)&&forge.builds[id]||[];
function equippedBuild(id){
 const i=Number.isInteger(id)?forge.selected[id]:-1;
 return Number.isInteger(i)&&buildsFor(id)[i]&&sameParts(forge.weapons[id],forge.builds[id][i].parts)?i:-1
}
function buildLabel(a){
 const list=buildsFor(a.id);
 a.buildCount=list.length;a.buildName=list[equippedBuild(a.id)]?.name||''
}
function saveBuild(id,name,at=-1){
 const w=Number.isInteger(id)&&forge.weapons[id],list=buildsFor(id);
 name=cleanBuildName(name);
 if(!w||!name||!Number.isInteger(at)||buildTaken(list,name,at))return false;
 if(at===-1){if(list.length>=BUILD_LIMIT)return false;at=list.length}
 else if(!list[at])return false;
 const a=practice&&kit[id],draft=a&&equippedBuild(id)<0?rangeBook.get(a):null;
 if(rangeBook.has(list[at]))rangeDirty=true;
 if(a?.buildScores)a.buildScores.delete(list[at]);
 list[at]={name,parts:copyParts(w)};
 forge.selected[id]=at;
 if(a?.tests){
  a.tests[0]={...a.tests[0]};
  (a.buildScores??=new Map()).set(list[at],a.tests[0]);
  if(a.tests[0].shots)recordDrill(id,at,false,a.tests[0]);
  else if(draft?.[0])recordDrill(id,at,false,draft[0]);
  const group=a===action()&&!rangeStock&&rangeLane.group||draft?.[1];
  if(group){
   const copy={...group,points:group.points.slice()};
   if(group===rangeLane.group)rangeLane.group=copy;
   recordDrill(id,at,true,copy)
  }
  rangeBook.delete(a)
 }
 for(const gun of kit)if(gun.id===id)buildLabel(gun);
 saveForge();flushRangeBook();return true
}
function renameBuild(id,index,name){
 const list=buildsFor(id);
 name=cleanBuildName(name);
 if(!name||!Number.isInteger(index)||!list[index]||buildTaken(list,name,index))return false;
 if(rangeBook.has(list[index]))rangeDirty=true;
 list[index].name=name;
 for(const gun of kit)if(gun.id===id)buildLabel(gun);
 saveForge();flushRangeBook();return true
}
function deleteBuild(id,index){
 const list=buildsFor(id);
 if(!Number.isInteger(index)||!list[index])return false;
 const at=equippedBuild(id);
 if(practice)kit[id]?.buildScores?.delete(list[index]);
 if(rangeBook.has(list[index]))rangeDirty=true;
 list.splice(index,1);
 forge.selected[id]=at===index?-1:at>index?at-1:at;
 for(const gun of kit)if(gun.id===id)buildLabel(gun);
 saveForge();flushRangeBook();return true
}
function equipBuild(id,index){
 const entry=Number.isInteger(index)&&buildsFor(id)[index];
 if(!entry||!legalParts(entry.parts,forge.weapons[id].rank))return false;
 // Keep the entire switch atomic. Intermediate magazine sizes and locked
 // or borrowed cores must never be applied to a live weapon.
 const changed=equippedBuild(id)!==index;
 Object.assign(forge.weapons[id],entry.parts);
 forge.selected[id]=index;
 const a=practice&&kit[id],stock=practice&&rangeStock;
 if(stock)rangeStock=false;
 syncFittings(stock,stock?null:id);
 if(a?.tests){
  rangeBook.delete(a);
  const scores=a.buildScores??=new Map();
  if(!scores.has(entry))scores.set(entry,changed?{hits:0,shots:0}:a.tests[0]);
  a.tests[0]=scores.get(entry);
  if(a===action())resetRangeWeapon();
  else{a.ammo=weaponCap(a);a.pattern=a.burst=a.sequence=a.cool=a.nextPulse=0;a.age=3}
 }
 if(changed)saveForge();
 return true
}
function cycleBuild(id,step=1){
 const count=buildsFor(id).length,at=equippedBuild(id);
 if(!count||!Number.isInteger(step)||!step)return false;
 return equipBuild(id,at<0?(step<0?count-1:0):((at+step)%count+count)%count)
}
function resetBuildScores(a,stock=false){
 const saved=buildsFor(a.id)[equippedBuild(a.id)];
 a.tests=[{hits:0,shots:0},stock?{hits:0,shots:0}:a.tests[1]];
 a.buildScores?.clear();
 if(saved)(a.buildScores??=new Map()).set(saved,a.tests[0])
}
function resetRangeWeapon(){
 const a=action();
 swapping=reload=null;inspect=autodelay=shotKick=flash=shake=0;
 cancelTrigger();resetKick();resetTargets();
 a.ammo=weaponCap(a);a.age=3;a.pattern=a.burst=a.sequence=a.cool=a.nextPulse=0
}
function bankWave(){
 const id=siege.runId;
 if((forge.rewards[id]||0)>=wave)return 0;
 const amount=wave%10===0?6:eliteRounds[wave]?4:2;
 forge.rewards[id]=wave;
 // A fresh first wave can coexist with the player's previous checkpoint.
 const ids=Object.keys(forge.rewards);
 if(ids.length>10){
  const saved=readSiegeSave(),keep=saved&&resumeId(saved);
  for(const old of ids)if(old!==keep&&old!==id){delete forge.rewards[old];break}
 }
 forge.embers=min(9999999,forge.embers+amount);saveForge();return amount
}
function resumeId(c){
 return validRunId(c.runId)?c.runId:'old-'+c.nextWave+'-'+floor(c.elapsed)+'-'+floor(c.score)
}
function upgradeWeapon(id){
 const f=Number.isInteger(id)&&forge.weapons[id];
 if(!f||f.rank>=5||forge.embers<rankCosts[f.rank])return false;
 forge.embers-=rankCosts[f.rank++];
 if(practice&&kit[id]){
  rangeBook.delete(kit[id]);resetBuildScores(kit[id]);if(!rangeStock&&id===slot)resetTargets()
 }
 syncFittings();saveForge();return true
}
function fitWeapon(id,key,value){
 const f=Number.isInteger(id)&&forge.weapons[id];
 if(!f||!fittingKeys.includes(key)||!Number.isInteger(value)||!sockets[key][value]||sockets[key][value][2]>f.rank)return false;
 if(f[key]!==value){
  forge.selected[id]=-1;
  if(practice&&kit[id]?.tests){rangeBook.delete(kit[id]);kit[id].tests[0]={hits:0,shots:0};if(!rangeStock&&id===slot)resetTargets()}
 }
 f[key]=value;
 if(key==='core'&&siege?.loan?.id===id&&state!=='forge')setLoan(null);
 syncFittings();saveForge();return true
}
// Only update the loan field on a checkpoint. Paused health, ammo, kills
// and enemies must never replace the start-of-wave snapshot.
function saveLoan(runId,n,loan){
 const saved=readSiegeSave();
 if(!saved||saved.nextWave!==n||resumeId(saved)!==runId)return;
 saved.loan=loan;
 try{localStorage[SIEGE_KEY]=JSON.stringify(saved)}catch{forgeSaved=false}
}
function setLoan(loan){
 siege.loan=loan;
 if(wave>1&&siege.cleared<wave)saveLoan(siege.runId,wave,loan);
 syncFittings()
}
function trialCore(n){return 1+(n-1)%3}
function validLoan(loan,n,ids){
 return loan&&loan.wave===n&&loan.core===trialCore(n)&&ids.includes(loan.id)?
  {id:loan.id,core:loan.core,wave:n}:null
}
let rangeStock=false,rangeLoan=null;
const extendedCapacity=g=>g.cap+Math.ceil(g.cap/3);
const weaponCap=(a=action())=>a.fit?.capacity??guns[a.id].cap;
const weaponZoom=(g=gun(),a=action())=>a.fit?.zoom??g.handle.fov;
const opticPower=[0,1.25,1.6,2.5];
function calibrateFit(f,g){
 const half=opts.fov*PI/360,t=Math.tan(half);
 f.zoom=f.optic?Math.atan(t/opticPower[f.optic])/half:g.handle.fov;
 f.scale=f.optic?Math.tan(f.zoom*half)/Math.tan(guns[0].handle.fov*half):g.handle.scale
}
// Compile once when the build changes. Keep the base stats shared by Royale
// and the range's factory comparison immutable.
function fittingsFor(id,loan,source=forge.weapons[id]){
 const f={...source},g=guns[id];
 if(loan?.id===id)f.core=loan.core;
 const {mag,rail,grip,stock,muzzle,optic}=f,quick=rail===2?1.25:1;
 f.capacity=mag===1?extendedCapacity(g):g.cap;
 f.aim=quick*(muzzle===1?.94:1)*(mag===1?.95:1)*(grip===1?.93:grip===2?1.1:1)*(optic===1?1.12:optic===3?.84:1);
 f.draw=quick*(mag===2?.96:1)*(stock===1?1.2:stock===2?.92:1);
 f.speed=stock===1?1.13:stock===2?.92:1;
 f.kick=(rail===1?.72:1)*(muzzle===1?.92:muzzle===2?.78:1)*(grip===1?.82:1)*(stock===1?1.1:stock===2?.84:1);
 f.spread=(rail===3?.72:1)*(muzzle===2?1.08:1)*(grip===2?.82:1)*(optic===2?.9:1);
 // Single-projectile guns already have a true center shot. Apply
 // grouping changes to lateral kick there, keeping every sight zeroed.
 f.lateral=g.pellets===1&&id!==4?f.spread:1;
 f.reload=rankReload(f)*(mag===1?.90:mag===2?1.25:1);
 calibrateFit(f,g);
 return f
}
function syncFittings(fill=false,only=null){
 if(!siege&&!practice)return;
 const loan=practice?rangeLoan:siege.loan?.wave===wave?siege.loan:null;
 for(const a of kit){
  if(only!==null&&a.id!==only)continue;
  buildLabel(a);
  const before=a.fit;
  a.fit=practice&&rangeStock?null:fittingsFor(a.id,loan);
  const cap=weaponCap(a);
  if(before&&before.mag!==a.fit?.mag){
   if(reload?.id===a.id)reload=null;
   if(swapping?.previous?.id===a.id)swapping.previous=null
  }
  if(fill||practice&&before?.mag!==a.fit?.mag)a.ammo=cap;
  // In a live run, shrinking a magazine returns every round, even
  // when the reserve was full. Fitting a larger one requires a reload.
  if(a.ammo>cap){a.stock+=a.ammo-cap;a.ammo=cap}
 }
}
// A test visit has its own simulation. Preserve live references (including
// projectiles, targets, cooldowns and the reload clock) without saving a wave.
function suspendSiege(){
 const lists=[enemies,crates,power,scars],contents=lists.map(list=>list.slice());
 const saved=[P,kit,slot,practice,royale,siege,shots,numbers,splinters,traces,flashes,reload,swapping,
  cinema,clock,wave,queue,next,roundEnd,score,kills,shotCount,connections,critical,time,pop,popTime,hitTime,hitColor,
  hitType,lastKO,streak,hitDmg,shotKick,flash,banner,bannerTime,shake,wound,hurtDir,zoom,inspect,swayX,swayY,
  moveSpeed,stride,autodelay,damageMult,speedMult,rateMult,loadMult,globalId];
 return ()=>{
  [P,kit,slot,practice,royale,siege,shots,numbers,splinters,traces,flashes,reload,swapping,
   cinema,clock,wave,queue,next,roundEnd,score,kills,shotCount,connections,critical,time,pop,popTime,hitTime,hitColor,
   hitType,lastKO,streak,hitDmg,shotKick,flash,banner,bannerTime,shake,wound,hurtDir,zoom,inspect,swayX,swayY,
   moveSpeed,stride,autodelay,damageMult,speedMult,rateMult,loadMult,globalId]=saved;
  lists.forEach((list,i)=>list.splice(0,list.length,...contents[i]));
  equipWorld(false);syncFittings()
 }
}
// Only the numeric results belong to a build. A spread copy in saveBuild
// inherits its record without sharing a running target timer or DPS window.
const rangeWindows=new WeakMap();
function rangeWindow(sample){
 let w=rangeWindows.get(sample);
 if(!w){
  sample.damage??=0;sample.peak??=0;sample.kills??=0;
  sample.totalTTK??=0;sample.lastTTK??=null;
  // Pellets, splash and chains share one timestamp. Even with all three
  // targets burning, the fastest weapon needs well under 128 slots/sec.
  w={at:new Float64Array(128),loss:new Float64Array(128),head:0,size:0,sum:0,
     ids:Array(16).fill(null),starts:new Float64Array(16),focus:-1};
  rangeWindows.set(sample,w)
 }
 return w
}
function interruptRange(sample){
 const w=rangeWindows.get(sample);
 if(!w)return;
 w.head=w.size=w.sum=0;w.ids.fill(null);w.focus=-1
}
function rangeShot(sample,hit,now){
 rangeWindow(sample);
 sample.shots++;
 if(hit)sample.hits++
}
function rangeDPS(sample,now){
 const w=rangeWindows.get(sample);
 if(!w)return 0;
 // Half-open window (now - 1s, now], allowing for accumulated tick error.
 while(w.size&&now-w.at[w.head]>=1-1e-9){
  w.sum-=w.loss[w.head];w.head=(w.head+1)%w.at.length;w.size--
 }
 return w.sum
}
function rangeDamage(sample,e,actual,now){
 const loss=Math.min(actual,e.hp);
 if(!(loss>0)||e.dead)return;
 const w=rangeWindow(sample),cap=w.at.length;
 rangeDPS(sample,now);
 const tail=(w.head+w.size)%cap,last=(tail+cap-1)%cap;
 if(w.size&&(w.at[last]===now||w.size===cap))w.loss[last]+=loss;
 else{w.at[tail]=now;w.loss[tail]=loss;w.size++}
 w.sum+=loss;sample.damage+=loss;sample.peak=Math.max(sample.peak,w.sum);

 // IDs only. One timestamp per wounded target, discarded on death/reset.
 let index=w.ids.indexOf(e.id);
 const start=index<0||e.hp===e.max?now:w.starts[index];
 if(loss===e.hp){
  sample.lastTTK=Math.max(0,now-start);
  sample.totalTTK+=sample.lastTTK;sample.kills++;
  if(index>=0)w.ids[index]=null;
  w.focus=-1
 }else{
  if(index<0)index=w.ids.indexOf(null);
  if(index<0)return;
  w.ids[index]=e.id;w.starts[index]=start;w.focus=index
 }
}
function rangeTTK(sample,now){
 const w=rangeWindows.get(sample);
 if(w&&w.focus>=0)return Math.max(0,now-w.starts[w.focus]);
 return sample.lastTTK??null
}

// Each named build keeps its latest target drill and wall group. Runtime
// windows never enter the save. Keep only compact wall coordinates in mm.
const rangeDistances=[5,10,15,20,25],rangeSpeeds=['Still','Strafe','Fast'];
const rangeLane={distance:10,motion:0,wall:false,marks:[],start:0,active:null,group:null};
const rangeBook=new WeakMap(),RANGE_KEY='deadAtDawnRange1';
let rangeDirty=false,rangeSaved=true;
function rangeKey(id,index){
 if(index===-2)return guns[id];
 if(index===-1)return buildsFor(id)[equippedBuild(id)]||(practice?kit[id]:null);
 return buildsFor(id)[index]
}
function rangeRecord(id,index,wall=false){
 const key=rangeKey(id,index);
 const saved=rangeBook.get(key)?.[+wall];
 if(saved&&saved.rank===(key===guns[id]?0:forge.weapons[id].rank))return saved
}
function recordDrill(id,index,wall,sample){
 const key=rangeKey(id,index);
 if(!key)return;
 let pair=rangeBook.get(key);
 if(!pair)rangeBook.set(key,pair=[null,null]);
 pair[+wall]=sample;
 if(!practice||key!==kit[id])rangeDirty=true
}
function visitRecords(fn){
 for(const g of guns){
  const id=g.id,list=buildsFor(id);
  for(let i=-2;i<list.length;i++){
   if(i===-1)continue;
   const b=list[i],key=b?JSON.stringify([id,b.name,...fittingKeys.map(k=>b.parts[k])]):String(id);
   fn(id,i,key)
  }
 }
}
function readRangeBook(){
 try{
  const data=JSON.parse(localStorage[RANGE_KEY]||'null');if(!data)return;
  visitRecords((id,i,key)=>{
   const pair=data[key];if(!Array.isArray(pair))return;
   const records=[null,null];
   for(let mode=0;mode<2;mode++){
    const s=pair[mode];
    if(!s||s.rank!==(i===-2?0:forge.weapons[id].rank)||!rangeDistances.includes(s.distance))continue;
    const fields=mode?['shots','count','width','height']:['shots','hits','peak','damage','kills','totalTTK','motion','mod','loan'];
    if(!fields.every(k=>Number.isFinite(s[k])&&s[k]>=0&&s[k]<1e10)||!s.shots)continue;
    if(mode?s.count>160||s.width>600||s.height>450:!rangeSpeeds[s.motion]||!runes[s.mod]||!sockets.core[s.loan]||s.hits>s.shots)continue;
    const copy=records[mode]={rank:s.rank,distance:s.distance,free:!!s.free,stance:forgeInt(s.stance,3)};
    for(const k of fields)copy[k]=s[k];
    if(mode&&Array.isArray(s.points)&&s.points.length===s.count&&s.points.every(p=>Number.isInteger(p)&&abs(p)<30010000))copy.points=s.points
   }
   rangeBook.set(rangeKey(id,i),records)
  })
 }catch{}
}
function flushRangeBook(){
 if(!rangeDirty)return;
 const data=Object.create(null);
 visitRecords((id,i,key)=>{
  const target=rangeRecord(id,i),wall=rangeRecord(id,i,true);
  if(target||wall)data[key]=[target,wall]
 });
 try{localStorage[RANGE_KEY]=JSON.stringify(data);rangeDirty=false;rangeSaved=true}catch{rangeSaved=false}
}
readRangeBook();
function startDrillShot(a){
 const lane=rangeLane;
 let s=lane.wall?lane.group:a.tests[+rangeStock];
 if(!s)s=lane.group={shots:0,count:0,width:0,height:0,points:[]};
 if(!s.shots){
  s.distance=lane.distance;s.motion=lane.motion;s.rank=a.fit?.rank||0;
  s.mod=a.mod;s.loan=!rangeStock&&rangeLoan?.id===a.id?rangeLoan.core:0;
  s.free=false;s.stance=0;
  recordDrill(a.id,rangeStock?-2:-1,lane.wall,s)
 }
 s.stance|=zoom>=.8?2:1;
 if(abs(P.x)>.4||abs(P.z-11.4)>.4||P.h>.1)s.free=true;
 if(lane.wall)s.shots++;
 else lane.active=s;
 if(rangeStock||a.buildName)rangeDirty=true
}
function stampRange(o,v,limit,main){
 if(v[2]>=-.00001)return null;
 const z=11.4-rangeLane.distance,t=(z-o[2])/v[2],x=o[0]+t*v[0],y=o[1]+t*v[1];
 if(t<=0||t>=limit||abs(x)>3||y<0||y>4.5)return null;
 const marks=rangeLane.marks;
 const points=rangeLane.group.points;
 if(marks.length>=160){marks.shift();points.shift()}
 // The sign denotes the central projectile. Keep the figure independent
 // of how many pixels the renderer or the display uses for a metre.
 points.push((main?1:-1)*((Math.round(x*1000)+3000)*5000+Math.round(y*1000)+1));
 marks.push({x,y,z,shot:rangeLane.group.shots,main});
 if(main)crack('metal',[x,y,z]);
 return t
}
function measureGroup(){
 const {marks,group}=rangeLane;
 if(!marks.length)return;
 // Only recompute on a shot. Count the visible marks, including pellets.
 let l=3,r=-3,b=4.5,t=0;
 for(const p of marks){l=min(l,p.x);r=max(r,p.x);b=min(b,p.y);t=max(t,p.y)}
 group.width=Math.round((r-l)*100);group.height=Math.round((t-b)*100);group.count=marks.length
}
function placeTargets(){
 enemies.length=0;
 if(rangeLane.wall)return;
 for(const x of [-3.8,0,3.8]){
  spawn(0,x,11.4-rangeLane.distance,true);
  const e=enemies[enemies.length-1];e.anchor=x;e.rail=rangeLane.motion?1.48:0;e.appear=.5
 }
}
function configureRange(distance,motion,wall){
 if(!practice||!rangeDistances.includes(distance)||!Number.isInteger(motion)||!rangeSpeeds[motion]||typeof wall!=='boolean')return false;
 if(distance!==rangeLane.distance||motion!==rangeLane.motion)for(const a of kit)resetBuildScores(a,true);
 Object.assign(rangeLane,{distance,motion,wall});
 Object.assign(P,{x:0,z:11.4,h:0,vy:0,vx:0,vz:0,yaw:0,pitch:0,turnX:0,turnY:0,dash:0,cd:0,land:0,sprint:0});
 stride=moveSpeed=swayX=swayY=bannerTime=popTime=0;
 placeTargets();resetRangeWeapon();return true
}
function newTargetSample(a){
 const s=a.tests[+rangeStock]={hits:0,shots:0},entry=buildsFor(a.id)[equippedBuild(a.id)];
 if(!rangeStock&&entry)a.buildScores.set(entry,s)
}
function clearDrill(){
 const a=action(),{distance,motion,wall}=rangeLane;
 recordDrill(a.id,rangeStock?-2:-1,wall,null);
 if(!wall)newTargetSample(a);
 configureRange(distance,motion,wall);flushRangeBook();
 message(wall?'Wall cleared':'Test reset',.76)
}
function setRangeLoan(loan){
 const prev=rangeLoan;rangeLoan=loan;
 for(const a of kit)if(a.id===prev?.id||a.id===loan?.id){
  rangeBook.delete(a);resetBuildScores(a);if(!rangeStock&&a===action())resetTargets()
 }
 syncFittings()
}

function resetTargets(){
 interruptRange(rangeLane.active);
 rangeLane.active=rangeLane.group=null;
 rangeLane.marks.length=0;rangeLane.start=time;
 traces.length=flashes.length=splinters.length=scars.length=0;
 for(const e of enemies){
  e.hp=e.max;e.dead=false;e.x=e.anchor;e.y=e.base;e.hit=e.burn=e.flash=e.slow=e.tick=e.dx=e.dz=0;e.appear=.5
 }
 numbers.length=0;hitTime=0
}
function toggleRangeStock(){
 if(!practice)return;
 rangeStock=!rangeStock;
 reload=swapping=null;autodelay=shotKick=flash=inspect=shake=0;cancelTrigger();resetKick();
 syncFittings(true);resetTargets();
 for(const a of kit){a.cool=a.burst=a.pattern=a.sequence=a.nextPulse=0;a.age=3}
 message(rangeStock?'Factory weapon':'Forge build');clack(rangeStock?.9:1.4)
}
function activeFittings(id){
 if(forgePreview?.id===id)return forgePreview.fit;
 if(!(siege||practice)||state!=='play'||!kit.length)return null;
 return action().id===id?action().fit:null
}
const drawFactor=w=>w.fit?.draw||1;
const rankPower=f=>1+(f?.rank||0)*.05;
const rankReload=f=>1+(f?.rank||0)*.03;
// Resolve triggered effects once after all pellets and penetrations.
// A nearby target must be alive, visible and out of its spawn animation.
function weaponPulse(a,g,foe,powerScale){
 const core=a.fit.core,pulse=core&&a.nextPulse<=time,sun=siege?.buffs[7]>0;
 if(!pulse&&!sun)return;
 const p=point(foe),base=g.dmg*powerScale*sqrt(g.pellets);
 if(pulse){
  a.nextPulse=time+max(.45,60/g.rpm);
  if(core===1){
   let near=null,best=36;
   for(const e of enemies){
    if(e===foe||e.dead||e.appear<.13)continue;
    const d=squareD(foe,e);
    if(d<best&&los(p,point(e))){near=e;best=d}
   }
   if(near){
    const q=point(near);trace(p,q,true,.16);hurt(near,.72*base);
    flareAt(q,.15,.89,'80,170,255');burst(q,5,0x78dcff,2.6)
   }
  }else{
   const frost=core===3;
   for(const e of enemies){
    if(e.dead||e.appear<.13||squareD(e,foe)>(frost?16:9)||!los(p,point(e)))continue;
    if(frost)e.slow=max(e.slow,2);
    else hurt(e,.32*base,false,0);
    if(e!==foe)burst(point(e),3,frost?0x81ffdc:0xff9644,2)
   }
   flareAt(p,.22,1.47,frost?'74,255,187':'255,107,39');burst(p,7,frost?0x87ffdd:0xff8721,3.6)
  }
 }
 if(sun){
  for(const e of enemies){
   if(e.dead||e.appear<.13||squareD(e,foe)>7.84||!los(p,point(e)))continue;
   hurt(e,base*.38)
  }
  flareAt(p,.13,1.62,'255,211,68');burst(p,6,0xffda6d,3.7)
 }
}

const siegeKinds=[
 // name, health, size, speed, score
 ['Shade',65,1,1.86,100],['Harrier',46,.87,2.11,140],['Ogre',132,1.27,1.53,225],
 ['Bell Keeper',1290,1.88,1.82,1600],['Lancer',61,.93,2.45,170],
 ['Cantor',79,1,1.85,195],['Bulwark',126,1.26,1.72,245],
 ['Cinder',45,.84,2.96,165],['Seer',78,.95,2.02,210],
 ['Frost Matron',2110,1.76,2.05,2300],['The Foundry',3200,1.94,1.73,3000],
 ['Storm Regent',4260,1.78,2.18,4000],['The Last Sun',5740,1.99,2.1,6000]
];
const bossKinds=[3,9,10,11,12],eliteRounds={5:4,15:5,18:6,25:6,28:7,35:7,38:8,45:8,48:4};
const eliteNames=['The Red Lance','High Cantor','Iron Abbot','Emberheart','Blind Oracle'];
const siegeTips=[
 'Keep moving and aim for the head.','Sidestep the flying Harriers’ volleys.','Keep the Ogres at range.',
 'Dodge the bell volleys. Jump the expanding shockwave.','Step aside when a Lancer lowers its spear.',
 'Cantors heal their allies. Take them out first.','Shoot above the shield to land headshots.',
 'Back away from a glowing Cinder before it bursts.','Seers lock their aim before firing. Move across the beam.',
 'Leave the blue circles before the ice strikes.','Move out of the fire rings and dodge the heavy volleys.',
 'Dash out of the lightning marks.','Dodge the volleys and jump the solar rings.'
];
const boons=[
 ['Fury','+40% damage','#ffae64',0xff882e,10],['Haste','Faster fire & reload','#76ffed',0x4bffde,10],
 ['Aegis','Half damage','#7cbcff',0x548bff,12],['Stasis','Slower enemies','#d0a6ff',0xac69ff,8],
 ['Mending','+5 health / sec','#aaff9c',0x6fff78,9],
 ['Volley','Free shots','#ff7bb9',0xff60ac,7],['Dead calm','No recoil, tighter spread','#6eefff',0x6eefff,9],
 ['Sunburst','Explosive hits','#ffdc73',0xffce43,8]
];
// icon, name, description, maximum rank, branch
const perks=[
 ['target','Deadeye','+10% weapon damage',8,'Power'],
 ['load','Quick hands','+12% reload speed',5,'Handling'],
 ['skull','Iron heart','+15 max health and a full heal',5,'Survival'],
 ['load','Overdrive','+8% fire rate',5,'Power'],
 ['play','Windstep','+6% speed and faster dash recovery',4,'Mobility'],
 ['target','Eagle eye','+15% headshot damage',5,'Precision'],
 ['gear','Counterweight','−10% recoil',4,'Handling'],
 ['bell','Sanctuary','Start each wave with 10 more shield',5,'Survival'],
 ['skull','Blood pact','Heal 1 HP on every kill',3,'Survival'],
 ['trophy','Kingslayer','+15% damage to bosses and minibosses',5,'Power'],
 ['bell','Long echo','Timed buffs last 2 seconds longer',4,'Relics'],
 ['gear','Sleight of hand','+12% swap and aim speed',3,'Handling'],
 ['play','Afterimage','Dash to slow nearby foes for 1s per rank',3,'Mobility'],
 ['load','Scavenger','+15% reserve refill between waves',3,'Supplies'],
 ['target','Opening shot','+25% damage on the first shot of a magazine',4,'Precision'],
 ['bell','Last light','Once per wave, survive a lethal hit at 20 HP',1,'Survival'],
 ['skull','Retribution','+12% damage below half health',4,'Power'],
 ['gear','Magnet','Collect drops from 0.8 m farther away',3,'Supplies']
];
let siege=null;
function freshSiege(){
 return {runId:'run-'+Date.now().toString(36)+'-'+(++forgeSerial),loan:null,earned:0,pulse:0,pulseId:-1,
  ranks:perks.map(()=>0),buffs:boons.map(()=>0),ward:0,revive:false,heal:0,ice:0,hazards:[],
   fallen:0,limit:5,boss:null,nav:null,cleared:0,tip:'',major:0,elite:0,rerolls:2,saved:false}
}
function readSiegeSave(){
 try{
  let c=JSON.parse(localStorage[SIEGE_KEY]||'null');
  if(!c||c.v!==1||!Number.isInteger(c.nextWave)||c.nextWave<2||c.nextWave>SIEGE_MAX||
   !Array.isArray(c.ranks)||c.ranks.length!==perks.length||c.ranks.some((r,i)=>!Number.isInteger(r)||r<0||r>perks[i][3])||
   !Array.isArray(c.kit)||c.kit.length!==2||c.kit.some(w=>!w||!Number.isInteger(w.id)||!Number.isInteger(w.mod)||!guns[w.id]||!runes[w.mod]||!Number.isInteger(w.ammo)||w.ammo<0||w.ammo>(w.mag===1?extendedCapacity(guns[w.id]):guns[w.id].cap)||
   !Number.isInteger(w.stock)||w.stock<0||w.stock>guns[w.id].stock+extendedCapacity(guns[w.id])-guns[w.id].cap||w.ammo+w.stock>guns[w.id].stock+extendedCapacity(guns[w.id]))||
   ![c.score,c.hp,c.kills,c.critical,c.shotCount,c.connections,c.rerolls,c.major,c.elite,c.elapsed].every(n=>Number.isFinite(n)&&n>=0))return null;
  return c
 }catch{return null}
}
function saveSiege(){
 const c={v:1,runId:siege.runId,loan:siege.loan,nextWave:wave,score,kills,critical,shotCount,connections,hp:P.hp,elapsed:time,slot,
  kit:kit.map(w=>({id:w.id,stock:w.stock,ammo:w.ammo,mod:w.mod,mag:w.fit.mag})),ranks:siege.ranks,
  rerolls:siege.rerolls,major:siege.major,elite:siege.elite};
 try{localStorage[SIEGE_KEY]=JSON.stringify(c);siege.saved=true}catch{siege.saved=false}
}
function clearSiegeSave(){try{delete localStorage[SIEGE_KEY]}catch{}}
function restoreSiege(c){
 siege.runId=resumeId(c);siege.loan=validLoan(c.loan,c.nextWave,c.kit.map(a=>a.id));
 wave=c.nextWave-1;score=c.score;kills=c.kills;critical=c.critical;connections=c.connections;shotCount=c.shotCount;
 time=clock=c.elapsed;kit=c.kit.map(w=>({...wpn(w.id,w.mod),stock:w.stock,ammo:w.ammo}));slot=c.slot===1?1:0;
 siege.ranks=c.ranks.slice();siege.rerolls=c.rerolls;siege.major=c.major;siege.elite=c.elite;
 P.max=100+15*siege.ranks[2];P.hp=clamp(c.hp,1,P.max);siege.saved=true
}
function refreshSiegeStats(){
 const r=siege.ranks;
 damageMult=(1+r[0]*.1)*(siege.buffs[0]>0?1.4:1);
 speedMult=(1+r[4]*.06)*(siege.ice>0?.75:1);
 rateMult=(1+r[3]*.08)*(siege.buffs[1]>0?1.3:1);
 loadMult=(1+r[1]*.12)*(siege.buffs[1]>0?1.45:1)
}
function bless(i){
 if(!perks[i]||siege.ranks[i]>=perks[i][3])return false;
 siege.ranks[i]++;
 if(i===2){P.max+=15;P.hp=P.max}
 refreshSiegeStats();return true
}
function gainBoon(id){
 let b=boons[id];siege.buffs[id]=b[4]+2*siege.ranks[10];
 siege.pulse=1;siege.pulseId=id;
 if(id===4)siege.heal=0;
 if(id===5)for(const w of kit)if(!w.ammo)w.ammo=1;
 if(id===6){resetKick();shotKick=0}
 refreshSiegeStats();message(b[0]+'   ·   '+b[1],1.68);clack(1.62)
}
function siegePlan(n){
 const chapter=floor((n-1)/10),boss=n%10===0?bossKinds[chapter]:0,elite=eliteRounds[n]||0;
 // Interleave pressure waves, ranged groups and mixed assaults. Introduce
 // each new enemy in the first group before combining it with others.
 const solo={2:1,3:2,4:4,6:5,8:6,11:7,13:8};
 const patterns=[[0,4,0,7,2,1],[1,0,8,1,2,4],[2,6,0,5,1,4],[4,0,7,4,1,0],
 [0,1,2,5,6,4],[5,2,0,8,6,0],[7,7,4,0,2,8],[6,1,0,5,4,2],[8,4,2,7,6,5],[0,1,4,2,7,0]];
 const pool=patterns[n%10].filter(i=>n>=[1,2,3,10,4,6,8,11,13][i]);
 const count=n<5?3+n*2:8+floor(n*.32)+(n%5===4?3:0)-(boss?3:0);
 let list=[];
 if(boss||elite||solo[n])list.push(boss||elite||solo[n]);
 for(let i=list.length;i<count;i++)list.push(i%5===1?0:pool[(i+chapter)%pool.length]||0);
 const lead=boss||elite||solo[n]||pool.find(v=>v>1)||0;
 return {list,boss,elite,lead,name:boss?siegeKinds[boss][0]:elite?eliteNames[elite-4]:solo[n]?siegeKinds[lead][0]+'s':'',
  hint:siegeTips[lead]}
}
function newWave(resuming=false){
 if(wave>=SIEGE_MAX)return;
 wave++;
 const plan=siegePlan(wave),r=siege.ranks;
 queue=plan.list;roundEnd=streak=lastKO=0;
 // A fresh arena per wave prevents dead actors, spent shells and
 // abandoned loot accumulating over a full fifty-wave game.
 clearEffects();setupProps();resetKick();cancelTrigger();
 Object.assign(P,{x:0,z:11.4,yaw:0,pitch:0,h:0,vx:0,vy:0,vz:0,land:0,sprint:0,sight:0,sightVelocity:0,cd:0,dash:0,inv:.86});
 Object.assign(siege,{nav:pathGrid(),boss:null,fallen:0,limit:min(11,4+Math.ceil(wave/5)+floor(wave/18)),tip:plan.hint,
   ice:0,ward:10*r[7],revive:!!r[15],heal:0,cleared:wave-1});
 siege.buffs.fill(0);siege.pulse=siege.earned=0;siege.hazards.length=0;refreshSiegeStats();
 siege.loan=validLoan(siege.loan,wave,kit.map(a=>a.id));syncFittings(wave===1&&!resuming);
 if(wave>1&&!resuming){
  for(let w of kit){
   let g=guns[w.id];w.stock=max(w.stock,min(g.stock,w.stock+Math.ceil(g.stock*(.36+r[13]*.15))));
   let add=min(weaponCap(w)-w.ammo,w.stock);w.ammo+=add;w.stock-=add
  }
  P.hp=min(P.max,P.hp+24);
  if((wave-1)%10===0){P.hp=P.max;siege.rerolls=min(4,siege.rerolls+1)}
  saveSiege()
 }
 for(let w of kit){w.burst=w.cool=w.pattern=w.sequence=w.nextPulse=0;w.age=3}
 for(let id of new Set(queue))prepareSiegeMob(id);
 next=plan.boss?2:.78;
 for(let i=0;i<(plan.boss?2:min(5,3+floor(wave/16)));i++)releaseEnemy(i);
 announce(plan.boss?(wave===SIEGE_MAX?'Final wave':'Boss wave'):plan.elite?'Miniboss':plan.name||'Wave '+wave+'  /  '+SIEGE_MAX,1.55);toll()
}
function releaseEnemy(first=-1){
 if(!queue.length)return;
 const kind=queue.shift(),boss=kind===3||kind>=9,elite=first===0&&!!eliteRounds[wave];
 const info=siegeKinds[kind],large=elite||boss;
 const points=doors.filter(([x,z])=>hypot(P.x-x,P.z-z)>9&&!enemies.some(e=>!e.dead&&hypot(e.x-x,e.z-z)<2.2));
 const side=wave%2?1:-1;
 let [x,z]=first===0?[0,large?-5.6:-1.2]:first===1?[(-4.77+sin(wave)*.7)*side,-4.1+cos(wave)*2]:first===2?[(5.2+.52*cos(wave))*side,-5+sin(wave)*1.42]:pick(points.length?points:doors);
 spawn(0,x,z);
 let e=enemies[enemies.length-1],s=info[2]*(elite?1.48:1);
 let hp=boss?info[1]:elite?360+wave*28:Math.round(info[1]*(1+.025*(wave-1)));
 let guard=kind===6?Math.round(hp*.48):0;
 Object.assign(e,{kind,s,hp,max:hp,elite,boss,guard,guardMax:guard,name:elite?eliteNames[kind-4]:info[0],
  base:kind===1?.97:kind===8?.7:.08,phase2:false,charge:0,action:0,sense:0,routeAt:0,path:null,wind:0,
  pace:info[3]*(1+.012*(wave-1)),wait:large?1.12:rnd(.75,1.78),heading:0,visible:false});
 e.y=e.base;e.heading=atan2(P.x-x,P.z-z);collide(e,s*.42);
 if(large)siege.boss=e
}

function requestSwap(k){
 if(state!=='play'||swapping||k===slot||k<0||k>=kit.length)return;
 action().burst=0;swapping={t:0,k,previous:reload,inspection:inspect,d:guns[kit[k].id].handle.draw/((siege?1+.12*siege.ranks[11]:1)*drawFactor(kit[k]))};reload=null;autodelay=0;inspect=0;cancelTrigger();mixFX.handle('stow')
}
function requestReload(auto=false){
 if(state!=='play'||swapping||reload)return;
 let a=action(),g=gun();if(a.ammo>=weaponCap(a)){if(!auto&&!aim){inspect=1.08;mixFX.handle('check')};return}
 if(!practice&&a.stock<=0){message('Out of ammo  ·  Switch weapons');clack(2);return}
 cancelTrigger();inspect=0;autodelay=0;a.burst=0;reload={t:0,d:g.reload/(loadMult*(a.fit?.reload||1)),id:g.id,old:a.ammo,stage:0};mixFX.reloadStage(g,0)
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
 if(swapping){swapping.t+=dt/swapping.d;if(swapping.t>=.49&&slot!==swapping.k){if(practice)resetTargets();slot=swapping.k;action().pattern=0;shotKick=0;mixFX.handle('draw');if(practice)message(gun().name+'   ·   '+gun().kind,1)}
 if(swapping.t<1)return;swapping=null;a=action();g=gun()}
 if(reload){
 let r=reload;r.t+=dt/r.d;
 if(r.stage===0&&r.t>.24){r.stage++;mixFX.reloadStage(g,1);
 if(g.pellets>1)for(let k=0;k<weaponCap(a)-r.old;k++)eject(k%2?1:-1,true)}
 if(r.stage===1&&r.t>.51){r.stage++;let n=practice?weaponCap(a)-a.ammo:min(weaponCap(a)-a.ammo,a.stock);a.ammo+=n;a.sequence=0;if(!practice)a.stock-=n;mixFX.reloadStage(g,2)}
 if(r.stage===2&&r.t>.746){r.stage++;mixFX.reloadStage(g,3)}
 if(r.stage===3&&r.t>.89){r.stage++;mixFX.reloadStage(g,4)}
 if(r.t<1)return;reload=null;a.pattern=0
 }
 if(!a.ammo){
 if(!autodelay)autodelay=.28;
 autodelay-=dt;
 if(autodelay<=0&&opts.autos&&(a.stock||practice))requestReload(true);
 else if(pressed){clack(1.9);message(a.stock||practice?'Reload':'Empty  ·  Swap weapons')}
 if(!practice&&!kit.some(w=>w.ammo+w.stock>0)){if(autodelay< -1.45){a.stock=weaponCap(a);autodelay=0;message('Emergency ammunition');requestReload(true)}}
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
 if(e.dead)return;
 if(siege){
  const r=siege.ranks;
  if(crit)n*=1+r[5]*.15;
  if(e.boss||e.elite)n*=1+r[9]*.15;
  if(P.hp<P.max*.5)n*=1+r[16]*.12;
  if(!crit&&e.guard>0&&v&&v[0]*sin(e.heading)+v[2]*cos(e.heading)<-.4){
   const blocked=min(e.guard,n*.8);e.guard-=blocked;n-=blocked;
   if(!e.guard){burst(point(e),14,0xffaf6a,4);crack('metal',point(e));message('Shield broken')}
  }
 }
 let actual=Math.ceil(n);
 if(practice&&e.target){rangeDamage(action().tests[+rangeStock],e,actual,time);if(rangeStock||action().buildName)rangeDirty=true}
 e.hp-=actual;e.hit=.096;e.flash=.073;
 if(v){e.dx+=v[0]*actual*.046/e.s;e.dz+=v[2]*actual*.046/e.s}
 if(mod===0){if(royale||e.burn<=0)e.tick=.38;e.burn=1.7}
 if(mod===1)e.slow=max(e.slow,2);
 floatNum(e,actual,crit);hitTime=.175;hitType=crit?'head':'hit';hitDmg=actual;
 if(e.hp>0)return;
 e.dead=true;e.respawn=practice?.55:1.38;hitType='kill';if(crit)critical++;
 let p=point(e);burst(p,26,crit?0xffb539:0xc32d55,6);burst(p,14,0xffe4a3,4);flareAt(p,.31,1.33,'255,63,54');
 mixFX.killSound(e,crit);if(royale){royaleKill(e,crit,mod);return}
 if(siege)siegeKill(e,crit,mod);
 else{kills++;message(crit?'Headshot':'Target down',.66)}
}
function hurtPlayer(n,x,z,source="Impact"){
 if(practice||P.inv>0||state!=='play')return;
 let armorBefore=P.armor;if(royale){let absorbed=min(P.armor,Math.ceil(n*.63));P.armor-=absorbed;n-=absorbed;BR.cause=source;BR.heal=0}
 if(siege){
  if(siege.buffs[2]>0)n=Math.ceil(n*.5);
  const block=min(n,siege.ward);siege.ward-=block;n-=block;
  if(siege.revive&&n>=P.hp){
   siege.revive=false;P.hp=min(P.max,20);P.inv=2.2;message('Last light   ·   2s protection',1.9);toll();return
  }
 }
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
 const fit=a.fit,master=fit?.rank===5,volley=siege&&siege.buffs[5]>0;
 const precision=fit?.rail===3,steady=siege&&siege.buffs[6]>0;
 const cap=weaponCap(a),count=g.pellets,wide=count>1,spread=g.spread*(fit?.spread||1)*(steady?.45:1)*lerp(1,wide?.72:0,zoom)*(1+moveSpeed*.32+shotKick);
 let step=wide?(volley?a.sequence%cap:cap-a.ammo):a.age>h.reset?0:a.pattern;
 if(g.mode==='burst')step=2-a.burst;
 step%=h.path.length;a.pattern=(step+1)%h.path.length;
 let connected=false,crit=false,firstHit=null;
 let shotPower=damageMult*rankPower(fit)*(siege&&!a.sequence&&a.ammo===cap?1+.25*siege.ranks[14]:1);
 if(master){
  if(g.id===0&&a.sequence%5===4)shotPower*=1.5;
  if(g.id===4&&a.ammo<=cap*.5)shotPower*=1.2;
  if(g.id===7&&!a.burst)shotPower*=1.35;
  if(g.id===9&&a.ammo===1)shotPower*=1.3
 }
 if(practice)startDrillShot(a);
 const start=at(M(...o,pitch,-yaw),lerp(.162,0,zoom),-.197,-1.34);
 const right=wide||g.id===4&&spread>0?[cos(yaw),0,sin(yaw)]:null,up=right&&cross(right,dir);
 const group=wide?g.groups[step]:null,through=g.mode==='pierce'||g.mode==='bolt';
 a.age=0;a.sequence++;if(!volley)a.ammo--;shotCount++;flash=.094;boom(g);if(count===1&&g.id!==3&&g.id!==8)eject(g.id===7?-1:1);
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
 if(practice&&rangeLane.wall){
  const t=stampRange(o,v,end,!l);
  if(t!==null){end=t;stop=true}
 }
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
 let p=add(o,times(v,range)),n=g.dmg*shotPower*(isHead?1.85*(precision?1.15:1):1)*(count>1?clamp(1.25-range*.043,.33,1):1);
 if(master&&(g.id===2&&i>0||g.id===6&&range<6))n*=g.id===2?1.4:1.25;
 if(!firstHit)firstHit=foe;
 hurt(foe,n,isHead,currentMod(),v);connected=true;crit||=isHead;
 burst(p,isHead?7:4,isHead?0xffd575:0xff4a51,2.84);flareAt(p,.12,.57,'255,108,60');
 if(g.mode==='arc'){
 let from=foe,source=point(foe),previous=null;
 for(let j=0;j<(master?3:2);j++){
  let near=null,target=null,best=36;
  for(let e of enemies){
   if(e.dead||e===foe||e===from||e===previous)continue;
   const dx=from.x-e.x,dz=from.z-e.z,d2=dx*dx+dz*dz;
   if(d2>=best)continue;
   const tip=point(e);
   if(los(source,tip)){near=e;target=tip;best=d2}
  }
  if(!near)break;
  trace(source,target,true,.14);hurt(near,n*.58,false,currentMod());previous=from;from=near;source=target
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
 if(g.mode==='blast'&&end<120&&!(practice&&rangeLane.wall)){let c=add(p,times(v,-.16));explosion(c,master?4.34:3.1,47*shotPower);burst(c,22,0xff8139,5);flareAt(c,.38,2.28);if(!(block.b?.type==='keg'&&block.b.hp<=0))crack('keg',c)}
 if(g.id===3)trace(start,p,false,.135);
 else if(l<4)trace(start,p,g.id===8,g.id===8?.116:.061)
 }
 if(firstHit&&fit){
  if(master&&crit&&g.id===1)P.hp=min(P.max,P.hp+3);
  if(master&&crit&&g.id===3)a.stock=max(a.stock,min(g.stock,a.stock+1));
  if(fit.core||siege?.buffs[7]>0)weaponPulse(a,g,firstHit,shotPower)
 }
 if(practice){
  if(rangeLane.wall)measureGroup();
  else rangeShot(a.tests[+rangeStock],connected,time)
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
 if(P.cd>0||practice&&rangeLane.wall)return;
 if(siege&&siege.ranks[12])for(let e of enemies)if(!e.dead&&squareD(e,P)<49){
  e.slow=max(e.slow,siege.ranks[12]);flareAt(point(e),.18,.84,'97,182,255')
 }
 let x=Number(!!keys.KeyD)-Number(!!keys.KeyA)+joy[0],z=Number(!!keys.KeyW)-Number(!!keys.KeyS)-joy[1];if(!x&&!z)z=1;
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
 // Sprint is visual, never a firing cooldown. Ease out before reaching
 // the sights, even when the player keeps holding Shift.
 let run=keys.ShiftLeft||keys.ShiftRight||touchMode&&hypot(...joy)>.94;
 let sprinting=run&&!aim&&!pressed&&!mouse&&!reload&&!swapping&&!inspect&&!action().burst&&action().age>.17;
 let speed=(royale&&BR.heal>0?.58:1)*(run&&!aim?7.32:5.27)*speedMult*lerp(1,h.strafe*(action().fit?.speed||1),zoom);
 P.sprint=lerp(P.sprint,sprinting?span(moveSpeed,.24,.98):0,1-Math.exp(-dt*(sprinting?13:36)));
 P.land*=Math.exp(-dt*16);
 P.vx=lerp(P.vx,(x*cos(P.yaw)+z*sin(P.yaw))*speed/d,1-Math.exp(-dt*20));
 P.vz=lerp(P.vz,(x*sin(P.yaw)-z*cos(P.yaw))*speed/d,1-Math.exp(-dt*20));
 P.cd=max(0,P.cd-dt);P.dash=max(0,P.dash-dt);P.inv=max(0,P.inv-dt);
 let oldX=P.x,oldZ=P.z;
 P.x+=(P.dash>0?P.mx*24.6:P.vx)*dt;P.z+=(P.dash>0?P.mz*24.6:P.vz)*dt;
 if(practice&&rangeLane.wall){P.x=P.vx=P.vz=P.dash=P.h=P.vy=0;P.z=11.4}
 collide(P,.34);
 moveSpeed=clamp(hypot(P.vx,P.vz)*.158);let before=floor(stride/PI);stride+=min(dt*moveSpeed*12,hypot(P.x-oldX,P.z-oldZ)*1.9);
 if(floor(stride/PI)!==before&&P.h===0&&P.dash<=0)mixFX.step();
 P.vy-=dt*20;P.h+=P.vy*dt;if(P.h<=0){if(P.vy< -3){P.land=min(1,-P.vy/6);mixFX.step(true)}P.h=0;P.vy=0}
 let decay=Math.exp(-dt*16);shotKick*=Math.exp(-dt*(6+h.settle*.8));swayX*=decay;swayY*=decay;
 const reach=siege?1.31+.8*siege.ranks[17]:1.31;
 for(let i=power.length-1;i>=0;i--){
 let a=power[i];
 if(a.until&&time>=a.until){power.splice(i,1);continue}
 if(squareD(a,P)>=reach*reach)continue;
 if(siege&&a.boon!=null){gainBoon(a.boon);power.splice(i,1);continue}
 if(royale&&a.type>=2){if(collectSupply(a))power.splice(i,1);continue}if(a.type){if(P.hp>=P.max)continue;P.hp=min(P.max,P.hp+27);message('+27 health')}
 else{for(let w of kit)w.stock=max(w.stock,min(guns[w.id].stock,w.stock+2*weaponCap(w)));message(practice?'Unlimited reserves':'Ammunition collected')}
 power.splice(i,1);clack(1.6)
 }
}
function mobTick(e,dt){
 if(e.dead){
  if(!practice||(e.respawn-=dt)>0)return;
  e.dead=false;e.hp=e.max;e.appear=.3;e.burn=e.slow=e.tick=e.hit=e.flash=e.dx=e.dz=0
 }
 e.appear+=dt;e.flash=max(0,e.flash-dt);e.hit=max(0,e.hit-dt);e.slow=max(0,e.slow-dt);
 if(e.burn>0){e.burn-=dt;e.tick-=dt;if(e.tick<=0){e.tick=.38;hurt(e,5);burst(point(e),3,lava,1.33);if(e.dead)return}}
 if(practice){
  if(e.rail)e.x=e.anchor+e.rail*sin((time-rangeLane.start)*(rangeLane.motion===1?1.35:2.65));
  return
 }
 e.y=e.base+.094*sin(e.phase+time*2.48);
 siegeMob(e,dt)
}
function siegeKill(e,crit,mod){
 const r=siege.ranks;
 streak=time-lastKO<3.2?min(streak+1,5):1;lastKO=time;
 const value=((e.elite?800:siegeKinds[e.kind][4])+(crit?75:0))*streak;
 score+=value;kills++;siege.fallen++;
 if(e.boss)siege.major++;if(e.elite)siege.elite++;
 if(e.elite||e.boss){
  siege.hazards.length=0;P.hp=min(P.max,P.hp+25);
  announce(e.name+' defeated',1.28);toll()
 }
 message((crit?'Headshot':'Vanquished')+'  +'+value+(streak>1?'  ×'+streak:''),1.04);
 P.hp=min(P.max,P.hp+(mod===2?4:0)+r[8]);
 if(e.elite||e.boss||siege.fallen%6===2){
  // Rotate through every temporary blessing. The first in each wave
  // also gives the player a reason to leave the spawn point.
  let id=(wave-1+floor(siege.fallen/6))%boons.length;
  power.push({x:e.x,z:e.z,type:0,boon:id,until:time+15})
 }else if(kills%3===0||random()<.24)power.push({x:e.x,z:e.z,type:kills%3===0&&P.hp<P.max?1:0,until:time+23});
 if(power.length>18)power.shift()
}
function siegeTick(dt){
 let b=siege.buffs,expired=false;
 siege.pulse=max(0,siege.pulse-dt*2.5);
 if(siege.ice>0&&(siege.ice=max(0,siege.ice-dt))===0)expired=true;
 if(b[4]>0){
  siege.heal+=dt;
  while(siege.heal>=.2){siege.heal-=.2;P.hp=min(P.max,P.hp+1)}
 }
 for(let i=0;i<b.length;i++)if(b[i]>0&&(b[i]=max(0,b[i]-dt))===0)expired=true;
 if(expired)refreshSiegeStats();
 const zones=siege.hazards;
 for(let i=zones.length-1;i>=0;i--){
  const a=zones[i];a.t-=dt;
  if(a.ring){
   a.r+=dt*a.speed;
   if(!a.hit&&abs(distance(P,a)-a.r)<.42&&P.h<.37&&los([a.x,.6,a.z],eye())){
    a.hit=true;hurtPlayer(a.dmg,a.x,a.z)
   }
  }
  if(a.t>0)continue;
  if(!a.ring){
   const p=[a.x,.15,a.z];
   burst(p,15,a.color,4.5);flareAt(p,.25,a.r,a.rgb);
   if(squareD(P,a)<a.r*a.r&&P.h<.9&&los(p,eye())){
    if(!P.inv&&a.frost){siege.ice=1.6;refreshSiegeStats()}
    hurtPlayer(a.dmg,a.x,a.z)
   }
   sfx(a.frost?940:158,48,.24,.21,'triangle')
  }
  zones.splice(i,1)
 }
}
function markZone(x,z,r,delay,dmg,kind,ring=false){
 if(siege.hazards.length>=12)return;
 const frost=kind===9,storm=kind===11;
 siege.hazards.push({x,z,r,t:delay,max:delay,dmg,frost,ring,speed:7.4,
  color:frost?0x54ecff:storm?0xb79aff:0xff5017,
  rgb:frost?'85,211,255':storm?'204,149,255':'255,83,21'})
}
function fireFan(e,count,spread,speed,dmg){
 let p=point(e,1.22),y=1.13+e.lockH-p[1],x=e.lockX-e.x,z=e.lockZ-e.z;
 let len=hypot(x,z)||1,heading=atan2(x,z),k=speed/(hypot(len,y)||1);
 for(let i=0;i<count&&shots.length<52;i++){
  const d=heading+spread*(i-(count-1)*.5);
  shots.push({p,v:[sin(d)*len*k,y*k,cos(d)*len*k],dmg,t:4.5,kind:e.kind,from:e.name})
 }
 sfx(570,119,.35,.12,'triangle',0,sin(heading+viewYaw()))
}
function bossCast(e){
 let kind=e.kind,faster=e.phase2,i=e.action++,x=e.lockX,z=e.lockZ;
 if(kind===12)kind=[3,9,10,11][i%4];
 if(kind===3){
  fireFan(e,faster?7:5,.145,9.65,15);
  if(faster||i%2===0)markZone(e.x,e.z,.4,3.4,17,3,true)
 }else if(kind===9){
  markZone(x,z,2.7,.98,18,9);
  if(faster)for(let side of [-1,1])markZone(x+side*3.8,z+side*1.7,2,1.27,18,9);
  fireFan(e,3,.23,9.5,13)
 }else if(kind===10){
  for(let side of [-1,0,1])markZone(x+side*3,z,2,.92+.17*(side+1),22,10);
  fireFan(e,faster?7:3,.18,11,17)
 }else{
  for(let j=0;j<(faster?5:3);j++)markZone(x+P.vx*j*.24,z+P.vz*j*.24,1.75,.74+j*.18,19,11);
  fireFan(e,3,.12,14,15)
 }
 if(e.kind===12&&faster&&kind!==3)markZone(e.x,e.z,.4,3.4,19,3,true);
 e.wait=faster?1.13:1.71
}
function siegeAttack(e,d,reach){
 e.castAt=time;
 const kind=e.kind,melee=d<reach+.51&&P.h<1.2;
 if(e.boss){bossCast(e);return}
 e.wait=e.elite?1.05:1.76;
 if(kind===4){
  e.charge=.46;e.charged=false;e.wait=1.9
 }else if(kind===7){
  const p=point(e,.45),r=e.elite?3.9:2.72;
  burst(p,21,0xff732e,5.3);flareAt(p,.33,3.2);crack('keg',p);
  if(d<r&&los(p,eye()))hurtPlayer(e.elite?27:18,e.x,e.z,e.name);
  if(!e.elite){e.dead=true;return}
  markZone(e.x,e.z,.3,2,13,7,true);e.wait=2.2
 }else if(kind===5){
  let target=null,best=11*11;
  for(let a of enemies){
   if(a===e||a.dead||a.hp>=a.max||a.kind===5||a.boss||a.elite)continue;
   const q=squareD(e,a);
   if(q<best&&los(point(e),point(a))){target=a;best=q}
  }
  if(target){
   target.hp=min(target.max,target.hp+Math.ceil(target.max*.33));
   trace(point(e,1.35),point(target),true,.26);flareAt(point(target),.52,1.52,'88,255,187')
  }
  if(!target||e.elite)fireFan(e,e.elite?5:1,.13,8.4,11)
 }else if(kind===8||kind===1){
  fireFan(e,e.elite?3:1,.087,kind===8?24:7.54,kind===8?20:11);e.wait=kind===8?2.15:2.08
 }else{
  if(melee&&los(point(e),[P.x,P.h+1.1,P.z]))hurtPlayer(kind===2?21:kind===6?18:13,e.x,e.z,e.name);
  if(e.elite)markZone(e.x,e.z,.4,2.68,17,6,true);
  e.wait=1.13
 }
}
function siegeMob(e,dt){
 const kind=e.kind,boss=e.boss,heavy=boss||e.elite;
 if(heavy&&!e.phase2&&e.hp<=e.max*.5){
  e.phase2=true;flareAt(point(e),.64,2.9);toll();message(e.name+'   ·   Enraged',1.15)
 }
 const t=dt*(e.slow>0?.53:1)*(siege.buffs[3]>0?.54:1);
 let dx=P.x-e.x,dz=P.z-e.z,d=max(.001,hypot(dx,dz)),vx=dx/d,vz=dz/d;
 const shooter=boss||kind===1||kind===5||kind===8;
 const reach=kind===7?(e.elite?3.41:2.23):1.19*e.s+.31;
 if(kind===6&&!e.wind)e.heading=atan2(dx,dz);
 if(e.charge>0){
  const speed=e.elite?23:18;
  e.charge=max(0,e.charge-t);if(!e.charge)e.castAt=time;
  e.x+=sin(e.heading)*speed*t;e.z+=cos(e.heading)*speed*t;collide(e,.42*e.s);
  if(!e.charged&&distance(e,P)<e.s*.76+.52&&P.h<1.12&&los(point(e),eye())){
   e.charged=true;hurtPlayer(e.elite?23:15,e.x,e.z,e.name)
  }
  return
 }
 // Obstacle and path checks run at a lower rate than motion. Each
 // enemy keeps its path through the courtyard until the next corner.
 e.sense-=dt;e.routeAt-=dt;
 if(e.sense<=0){
  e.sense=.09+.011*(e.id%5);e.visible=los(point(e,1.12),[P.x,P.h+1.1,P.z]);
  if(clearWalk(e,P,e.s*.41)){e.path=null;e.stuck=0}
  else if(e.routeAt<=0&&(!e.visible||!shooter)){
   e.path=siege.nav.route(e,P);e.routeAt=.61+.055*(e.id%5)
  }
 }
 const visible=e.visible;
 let strafe=shooter&&visible?.62*e.sign:.105*sin(time*1.48+e.phase);
 let forward=shooter&&visible&&d<(boss?8:kind===8?14:10.6)?(d<4?-1:0):1;
 if(e.path?.length&&!(shooter&&visible)){
  let pt=e.path[e.path.length-1],l=distance(e,pt);
  if(l<.66)e.path.pop();
  else{vx=(pt.x-e.x)/l;vz=(pt.z-e.z)/l;strafe=0}
 }
 if(!shooter&&visible&&d<reach*.84)forward=0;
 if(e.side>0){e.side-=t;strafe=e.sign;forward=.21}
 let mx=vx*forward+vz*strafe,mz=vz*forward-vx*strafe;
 for(let other of enemies){
  if(other===e||other.dead)continue;
  let q=squareD(e,other),space=.56*(e.s+other.s);
  if(q<space*space&&q>.00001){let l=sqrt(q);mx+=(e.x-other.x)/l;mz+=(e.z-other.z)/l}
 }
 const speed=e.pace*(e.wind>0?.08:1)*(e.phase2?1.23:1)*span(e.appear,0,.52);
 let px=e.x,pz=e.z;
 e.x+=mx*speed*t+e.dx*dt;e.z+=mz*speed*t+e.dz*dt;e.dx*=1-9*dt;e.dz*=1-9*dt;
 if(siege.nav.near(e)||heavy||abs(e.x)>14.5||abs(e.z)>16.15)collide(e,.42*e.s);
 if(forward&&e.wind<=0&&hypot(px-e.x,pz-e.z)<speed*t*.45)e.stuck+=t;else e.stuck=max(0,e.stuck-2*t);
 if(e.stuck>.33){e.side=.56;e.stuck=0;e.sign*=-1;e.routeAt=0}
 e.wait-=t;
 if(e.wind>0){
  e.wind=max(0,e.wind-t);
  if(!e.wind)siegeAttack(e,d,reach)
 }else if(e.wait<=0&&visible&&d<(shooter?28:kind===4?9.3:reach)){
  e.wind=e.castTime=boss?.78:kind===8?.97:kind===7?.63:kind===4?.54:shooter?.55:.38;
  e.lockX=P.x;e.lockZ=P.z;e.lockH=P.h;e.heading=atan2(dx,dz);
  mixFX.warn(e)
 }
}
function siegeAdvance(dt){
 let count=0;
 for(let e of enemies)if(!e.dead)enemies[count++]=e;
 enemies.length=count;
 if(queue.length&&(next-=dt)<=0&&count<siege.limit){
  releaseEnemy();count++;next=max(.46,1.15-.017*wave)*(siege.boss&&!siege.boss.dead?1.32:1)
 }
 if(!count&&!queue.length){
  if(!roundEnd){
   roundEnd=time+1.06;shots.length=0;siege.hazards.length=0;score+=wave*150;siege.cleared=wave;siege.earned=bankWave()
  }else if(time>=roundEnd){
   roundEnd=0;
   if(wave===SIEGE_MAX){clearSiegeSave();finish(true)}else choosePerk()
  }
 }
}

function tick(dt){
 time+=dt;clock+=dt;
 flash=max(0,flash-dt);shake=max(0,shake-dt);wound=max(0,wound-dt);hitTime=max(0,hitTime-dt);popTime=max(0,popTime-dt);bannerTime=max(0,bannerTime-dt);inspect=max(0,inspect-dt);cinema=max(0,cinema-dt);
 if(siege){siegeTick(dt);if(state!=='play')return}
 playerTick(dt);armsTick(dt);if(state!=='play')return
 if(royale){royaleTick(dt);if(state!=='play')return}
 else for(let e of enemies){mobTick(e,dt);if(state!=='play')return}
 mixFX.listen();
 for(let j=shots.length-1;j>=0;j--){
 let a=shots[j],p=add(a.p,times(a.v,dt)),b=hypot(P.x-p[0],P.z-p[2])<.55&&p[1]>P.h-.13&&p[1]<P.h+1.93;
 if(b||!los(a.p,p)||(a.t-=dt)<0){if(b)hurtPlayer(a.dmg,a.p[0],a.p[2],a.from||"Spitter");burst(p,5,lava,1.96);shots.splice(j,1)}
 else a.p=p
 }
 if(state!=='play')return;
 for(let list of [traces,flashes,numbers,splinters]){
 for(let j=list.length-1;j>=0;j--){let f=list[j];f.t-=dt;if(f.t<=0){list[j]=list[list.length-1];list.pop();continue}
 if(f.v){f.v[1]-=f.gravity*dt;f.p=add(f.p,times(f.v,dt));if(f.p[1]<.046){if(f.casing&&!f.landed){f.landed=true;mixFX.casing(f.p,f.casing===2)}f.v[1]=abs(f.v[1])*.32;f.p[1]=.046}}
 }}
 if(practice||royale)return;
 siegeAdvance(dt)
}

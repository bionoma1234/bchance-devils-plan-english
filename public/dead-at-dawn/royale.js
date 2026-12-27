// Dawnport, last survivor rules. Simulation runs at a bounded AI rate, independently of drawing.
let royale=false,BR=null,town=null,abbeyScene=null,supplyMeshes=[],wardMesh,bombMesh,shadowsOnMap;
const humanNames=['Lark','Rook','Finch','Mara','Knox','Ash','Hollis','Indigo','Flint','Wren','Cinder'];
const infectedNames=['Walker','Runner','Brute','Spitter','The Drowned','Scavenger'];
const lootNames=['Ammo','Health','Armor','Medkit','Gun parts','Signal scan','Siren bomb'];
const lootColor=['#6ce6cf','#ff5650','#6cbaff','#9fff9b','#ffbe59','#e09fff','#ff8936'];
const clockText=s=>Math.floor(max(0,Math.ceil(s))/60)+':'+String(max(0,Math.ceil(s))%60).padStart(2,'0');
const squareD=(p,q)=>(p.x-q.x)**2+(p.z-q.z)**2;
function shuffled(a){let b=a.slice();for(let i=b.length-1;i>0;i--){let j=floor(random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
function preparePort(){
 if(town)return;
 abbeyScene??={mesh:mapMesh,walls:walls.slice(),lamps:lamps.slice()};
 town=buildDistrict();initInfected();initWater();prepareSupplies()
}
function equipWorld(br,pr=false){
 if(br)preparePort();
 abbeyScene??={mesh:mapMesh,walls:walls.slice(),lamps:lamps.slice()};
 const world=br?town:abbeyScene;
 mapMesh=world.mesh;
 walls.splice(0,walls.length,...(pr?world.walls.filter(b=>!b.rangeCover):world.walls));
 lamps.splice(0,lamps.length,...world.lamps);
 const scene=pr?'range':mapMesh;
 if(shadowsOnMap!==scene){bakeShadows(walls,br,pr);shadowsOnMap=scene}
}
function startRoyale(drop=0){
 queue=[];let entry=town.spawns[drop]||town.spawns[0];
 Object.assign(P,{x:entry.x,z:entry.z,yaw:atan2(-entry.x,entry.z||.01),armor:30,kits:1,bombs:1,sound:0,inv:2.5,name:'You'});
 crates.splice(0,crates.length,...town.crates.map(c=>({...c})));
 BR={drop,cycle:-1,zone:{x:0,z:0,r:62},zeds:0,frags:0,alive:12,headflash:0,heal:0,scan:0,damageAt:0,reinforce:5,feed:[],turns:[],bots:[],map:false,ai:0,cause:'The horde',parts:0,pack:null,bomb:null,boost:0,flare:0,spawnAt:0,stats:false,hits:0};
 BR.nav=pathGrid();nextCircle();
 let all=shuffled(town.spawns),spots=all.filter(a=>squareD(a,P)>230);
 let rivals=shuffled(humanNames);
 for(let i=0;i<11;i++){
 let q=spots.reduce((best,p)=>{let weight=80+random()*60;
 for(let e of enemies)weight=min(weight,squareD(p,e));
 return weight>best.weight?{weight,q:p}:best},{weight:-1}).q;
 let b=createMob(5,q,rivals[i]);BR.bots.push(b);spots.splice(spots.indexOf(q),1)
 }
 let zspots=all.filter(a=>distance(P,a)>8&&!enemies.some(e=>distance(e,a)<4));
 for(let i=0;i<min(21,zspots.length);i++)createMob(pick([0,0,0,0,1,2,3]),zspots[i]);
 for(let i=0;i<min(31,all.length);i++){
 let q=all[i];if(squareD(q,P)>9)power.push({x:q.x,z:q.z,type:[2,0,3,0,4,6,5,0,2,3][i%10]})
 }
 for(let w of kit)w.stock=Math.ceil(guns[w.id].stock*.59);
 announce('Last survivor wins',2.6);message('12 survivors   /   Dawnport',2.65);toll()
}
function createMob(kind,spot,name){
 spawn(0,spot.x,spot.z);let e=enemies[enemies.length-1],rival=kind===5;
 let hp=[63,48,175,72,540,145][kind];
 Object.assign(e,{kind,name:name||infectedNames[kind],hp,max:hp,s:[1,.91,1.28,1.04,1.64,1][kind],y:0,base:0,victim:null,focus:null,brain:0,sign:pick([-1,1]),sound:0,roam:null,breath:0,routeAt:0,wait:rival?rnd(1.9,3.8):rnd(.4,1.2),recoil:0,yaw:rnd(0,T),moving:false,bullets:pick([7,9,10]),reloadAt:0,kit:rival?2:0,shield:0,gas:0,style:rnd(.9,1.13),stride:0});
 return e
}
function nextCircle(){
 let b=BR;b.cycle++;let i=b.cycle;b.old={...b.zone};
 let r=[34,22,12,5,1][i]||.5;
 let valid=town.spawns.filter(p=>abs(p.x)<15&&abs(p.z)<15&&distance(p,b.old)+r<=b.old.r-.05);
 let center=valid.length?pick(valid):b.old;
 b.next={x:center.x,z:center.z,r};b.close=time+([15,11,10,8,5][i]||4);b.end=b.close+([15,13,11,10,9][i]||6);
 b.warning=false;if(i){
 let locations=town.spawns.filter(p=>distance(p,b.next)<max(6,r-.6)&&distance(p,P)>4);
 let drop=locations.length?pick(locations):b.next;
 if(b.pack)b.pack.special=false;
 b.pack={x:drop.x,z:drop.z,type:4,special:true};power.push(b.pack);
 if(i===1||i===3){let guard=town.spawns.filter(p=>distance(p,drop)<16&&distance(p,P)>8);if(guard.length)createMob(4,pick(guard))}
 announce('Supply drop',1.8);toll()
 }
}
function zoneTick(){
 let b=BR;if(time>=b.end&&b.cycle<4)nextCircle();
 let f=clamp((time-b.close)/(b.end-b.close));
 for(let k of ['x','z','r'])b.zone[k]=lerp(b.old[k],b.next[k],f);
 if(f>0&&!b.warning){b.warning=true;announce('Fog closing in',1.5);sfx(317,85,.8,.51,'triangle')}
 b.outside=distance(P,b.zone)>b.zone.r;
 if(time>=b.damageAt){
 b.damageAt=time+1;let damage=[4,6,8,13,24][b.cycle];
 if(b.outside){BR.heal=0;BR.cause='Toxic fog';P.hp=max(0,P.hp-damage);wound=.55;hurtDir=atan2(P.x-b.zone.x,b.zone.z-P.z);sfx(233,44,.32,.46,'noise');if(P.hp<=0){finish(false);return}}
 for(let e of enemies)if(!e.dead&&distance(e,b.zone)>b.zone.r)otherDamage(e,e.kind===5?damage:damage*1.8,'Fog');
 }
}
function collectSupply(a){
 if(a.special){BR.pack=null;BR.boost=time+21;P.armor=min(100,P.armor+50);P.kits=min(3,P.kits+1);for(let w of kit)w.stock=guns[w.id].stock;rateMult=1.32;loadMult=1.45;announce('Overdrive  ·  21s',1.6);message('Armor, ammo & medkit');clack(1.6);return true}
 if(a.type===2){if(P.armor>=100)return false;P.armor=min(100,P.armor+35);message('+35 armor')}
 if(a.type===3){if(P.kits>=3)return false;P.kits++;message('Medkit  ·  H to heal')}
 if(a.type===4){if(BR.parts>=4)return false;BR.parts++;damageMult=1+BR.parts*.12;message('Weapon upgrade   +'+BR.parts*12+'%')}
 if(a.type===5){BR.scan=time+13;message('Rivals marked  ·  13s')}
 if(a.type===6){if(P.bombs>=3)return false;P.bombs++;message('Siren bomb  ·  G to throw')}
 clack(1.54);return true
}
function useKit(){
 if(!royale||state!=='play'||BR.heal)return;
 if(!P.kits||P.hp>=100){message(P.kits?'Already healthy':'No medkits');return}
 if(BR.outside){message('Reach the safe zone first');return}
 BR.heal=1.65;disarm();reload=null;clack(1.4)
}
function throwBomb(){
 if(!royale||state!=='play')return;
 if(!P.bombs||BR.bomb){message(BR.bomb?'Siren active':'No siren bombs');return}
 let p=eye(),dir=vec(),reach=min(13,raySolid(p,dir,13).t-.35);
 let q=add(p,times(dir,max(.3,reach)));BR.bomb={x:q[0],z:q[2],t:time,start:p,beep:time};P.bombs--;whoosh()
}
function royaleKill(e,crit,mod){
 let human=e.kind===5;
 if(human){BR.frags++;dropRival(e,'You')}else BR.zeds++;
 streak=time-lastKO<2.6?min(5,streak+1):1;lastKO=time;
 let value=([50,80,120,100,550,400][e.kind]+(crit?35:0))*streak;score+=value;kills++;
 if(mod===2)P.hp=min(100,P.hp+4);
 if(!human&&(random()<.19||e.kind===4))power.push({x:e.x,z:e.z,type:e.kind===4?4:pick([0,0,2,3,6])});
 message((crit?'Headshot  ·  ':'')+e.name+'   +'+value+(streak>1?'   ×'+streak:''),1.05);
 sfx(400,47,.28,.25,'bandpass')
}
function dropRival(e,killer){
 BR.alive--;BR.feed.unshift({text:killer+'   ›   '+e.name,until:time+4.8});BR.feed.length=min(3,BR.feed.length);
 BR.turns.push({x:e.x,z:e.z,t:time+3.6});power.push({x:e.x,z:e.z,type:pick([2,3,4,5,6])},{x:e.x+.48,z:e.z,type:0});
 if(BR.alive===3)announce('Final three',1.5)
}
function otherDamage(e,n,source){
 if(e.dead)return;e.hp-=n;e.hit=.063;e.flash=.051;
 if(e.hp<=0){e.dead=true;if(e.kind===5)dropRival(e,source);if(distance(e,P)<22)burst(point(e),11,0xbc3247,3.3)}
}
function pathGrid(){
 const size=87,count=size*size,blocked=new Uint8Array(count),near=new Uint8Array(count);
 const seen=new Uint32Array(count),parent=new Uint16Array(count),pending=new Uint16Array(count),steps=[1,-1,size,-size];
 let id=0,broken=0;
 function cell(q){return clamp(Math.round(q.z)+43,1,85)*size+clamp(Math.round(q.x)+43,1,85)}
 function loc(k){return {x:k%size-43,z:floor(k/size)-43}}
 // Stamp the static obstacles once. The wider mask skips collision scans on open ground.
 function stamp(mask,b,pad){
  let left=max(0,Math.ceil(b.x-b.w-pad)+43),right=min(86,floor(b.x+b.w+pad)+43);
  let top=max(0,Math.ceil(b.z-b.d-pad)+43),bottom=min(86,floor(b.z+b.d+pad)+43);
  for(let z=top;z<=bottom;z++)mask.fill(1,z*size+left,z*size+right+1)
 }
 for(let k=0;k<count;k++){
  let border=min(k%size,86-k%size,floor(k/size),86-floor(k/size));
  if(border<2)blocked[k]=1;
  if(border<3)near[k]=1
 }
 for(let b of walls){stamp(blocked,b,.51);stamp(near,b,1.02)}
 const permanent=blocked.slice();
 for(let b of crates){stamp(blocked,b,.51);stamp(near,b,1.02)}
 function route(from,to){
  let dead=0;for(let b of crates)if(b.hp<=0)dead++;
  if(dead!==broken){
   broken=dead;blocked.set(permanent);for(let b of crates)if(b.hp>0)stamp(blocked,b,.51)
  }
  let src=cell(from),dest=cell(to),closest=src,dist=Infinity,tail=1;
  id++;pending[0]=src;seen[src]=id;
  let tx=dest%size,tz=floor(dest/size);
  for(let j=0;j<tail;j++){
   let k=pending[j],d=(k%size-tx)**2+(floor(k/size)-tz)**2;
   if(d<dist){closest=k;dist=d}
   if(!d||(blocked[dest]&&d===1))break;
   for(let i=0;i<4;i++){
    let n=k+steps[i];if(blocked[n]||seen[n]===id)continue;
    parent[n]=k;seen[n]=id;pending[tail++]=n
   }
  }
  // Retain corners, not a waypoint at every meter of a straight corridor.
  let path=[],last=0;
  while(closest!==src){
   let prev=parent[closest],dir=closest-prev;
   if(dir!==last)path.push(loc(closest));last=dir;closest=prev
  }
  return path
 }
 return {route,near:e=>near[cell(e)]}
}
function clearWalk(a,b,r){
 let dx=b.x-a.x,dz=b.z-a.z;
 for(let list of [walls,crates])for(let c of list){
 if(c.hp<=0)continue;let l=c.x-c.w-r-a.x,h=c.x+c.w+r-a.x,j=c.z-c.d-r-a.z,k=c.z+c.d+r-a.z;
 if((dx>0?dx<l||h<0:dx>h||l>0)||(dz>0?dz<j||k<0:dz>k||j>0))continue;
 let tx=dx?l/dx:-1,ty=dx?h/dx:2,tz=dz?j/dz:-1,tw=dz?k/dz:2;
 if(max(0,min(tx,ty),min(tz,tw))<min(1,max(tx,ty),max(tz,tw)))return false
 }return true
}
function sightAt(e){return e===P?[P.x,1.28+P.h,P.z]:point(e,1.24)}
function decide(e){
 let human=e.kind===5,ring=BR.zone,d=distance(e,ring),run=human&&(d>ring.r-3.6||time>BR.close-3&&distance(e,BR.next)>BR.next.r*.91);
 let nearest=null,best=Infinity,second=null,nextBest=Infinity;
 function consider(q){
 if(q===e||q.dead)return;
 let l=squareD(e,q);if(l>1156&&BR.cycle<2)return;
 if(!human&&q.sound>time)l*=.25;
 if(human&&q.kind!==5&&q!==P&&l>120)l*=2.2;
 if(e.focus===q)l*=.84;
 if(l<best){nextBest=best;second=nearest;best=l;nearest=q}
 else if(l<nextBest){nextBest=l;second=q}
 }
 if(time>2.4||!human)consider(P);
 for(let q of human?enemies:BR.bots)consider(q);
 if(!human&&BR.bomb&&time-BR.bomb.t>.32&&squareD(e,BR.bomb)<425)nearest=BR.bomb;
 let goals=BR.next;
 if(human&&(!e.roam||time>e.wander||distance(e,e.roam)<1.6)){
 let choices=power.filter(a=>distance(a,goals)<goals.r&&distance(e,a)<21&&(a.type===2||a.type===3||a.special));
 e.roam=choices.length?pick(choices):pick(town.spawns.filter(p=>distance(p,goals)<goals.r*.86))||goals;e.wander=time+rnd(3,7)
 }
 let see=e.sees=!!nearest&&nearest!==BR.bomb&&los(sightAt(e),sightAt(nearest));
 // A visible threat takes priority over a closer one behind a wall.
 if(human&&!see&&second&&squareD(e,second)<484&&los(sightAt(e),sightAt(second))){
  nearest=second;best=nextBest;see=e.sees=true
 }
 e.focus=nearest;
 if(e.recover&&time>e.recover&&e.kit){e.recover=0;e.kit--;e.hp=min(e.max,e.hp+45);e.wait=.9}
 if(human&&e.hp<98&&e.kit&&e.breath<time&&nearest&&squareD(nearest,e)<420){
  e.breath=time+9;e.recover=time+2.8;e.cover=goals;
  let high=-Infinity,threat=sightAt(nearest);
  for(let p of town.spawns){
   let travel=squareD(e,p);if(travel>=196||squareD(p,ring)>=ring.r*ring.r)continue;
   let score=distance(nearest,p)-.75*sqrt(travel);
   if(!los(threat,[p.x,1.24,p.z]))score+=18;
   if(score>high){high=score;e.cover=p}
  }
 }
 let recover=human&&e.recover>time;
 let goal=run?goals:recover?e.cover:human&&(!nearest||(!see&&best>100&&BR.cycle<3))?e.roam:nearest||ring;
 let changed=e.goal!==goal||e.direct,r=min(.51,e.s*.32)-.01;
 e.retreat=run||recover;e.goal=goal;
 e.direct=clearWalk(e,goal,r);
 if(!e.direct){
  if(changed||time>=e.routeAt||!e.path?.length){e.path=BR.nav.route(e,goal);e.routeAt=time+rnd(.78,1.37)}
  while(e.path.length>1&&clearWalk(e,e.path[e.path.length-2],r))e.path.pop()
 }
 e.brain=time+rnd(.21,.39)
}
function enemyStrike(e){
 let q=e.victim;if(!q||q.dead||q===BR.bomb||!los(sightAt(e),sightAt(q)))return;
 let l=distance(e,q),human=e.kind===5,dmg=[11,8,22,13,29,10][e.kind];e.wait=[1.08,.72,1.33,2.05,1.25,.49][e.kind]*e.style;
 if(human){
 e.recoil=1;e.sound=time+.78;let a=point(e,1.26),b=sightAt(q);
 let chance=q===P?clamp(.89-l*.021-moveSpeed*.21,.14,.82):clamp(1-l*.013,.33,.9);
 let hit=random()<chance;
 let end=hit?b:add(b,[rnd(-1,1),rnd(.6,1.1),rnd(-1,1)]);
 trace(a,end,false,.095);mixFX.rival(e,!hit&&q===P?end:null);
 if(--e.bullets<=0){e.bullets=8;e.wait=1.82}
 if(!hit)return;dmg=q===P?11:q.kind===5?10:38
 }else if(e.kind===3&&q===P){let a=point(e,1.31);shots.push({p:a,v:times(norm(sub(sightAt(q),a)),8.8),dmg:13,t:3.4});return}
 else if(e.kind!==3&&l>1.25+e.s*.74)return;
 if(q===P)hurtPlayer(dmg,e.x,e.z,e.name);else otherDamage(q,q.kind===5&&!human?Math.ceil(dmg*.7):dmg,e.name)
}
function portActor(e,dt){
 if(e.dead)return;
 e.appear+=dt;e.flash=max(0,e.flash-dt);e.hit=max(0,e.hit-dt);e.recoil=max(0,e.recoil-6*dt);e.slow=max(0,e.slow-dt);
 if(e.burn>0){e.burn-=dt;e.tick-=dt;if(e.tick<=0){e.tick=.38;hurt(e,5);burst(point(e),3,lava,1.2);if(e.dead)return}}
 if(time>=e.brain||e.focus?.dead||!e.goal)decide(e);
 let q=e.focus,g=e.goal,l=q?distance(e,q):99,human=e.kind===5,step=dt*(e.slow>0?.53:1);
 let ranged=human||e.kind===3,speed=[1.39,3.57,1.38,1.61,1.85,2.79][e.kind]*e.style*(1+.067*BR.cycle);
 let reach=human?22:e.kind===3?15:.92+.62*e.s;
 e.wait-=step;
 if(e.wind>0){e.wind=max(0,e.wind-step);if(!e.wind)enemyStrike(e)}
 else if(e.wait<=0&&q&&!q.dead&&e.sees&&l<reach&&e.appear>.5){e.wind=human?.18:.51;e.victim=q;
 if(!human&&q===P)mixFX.warn(e)}
 let stop=q&&!e.retreat&&e.sees&&l<(human?13:e.kind===3?10:reach*.91);
 if(stop)g=q;
 else if(!e.direct&&e.path?.length){
  while(e.path.length&&squareD(e,e.path[e.path.length-1])<.04)e.path.pop();
  if(e.path.length)g=e.path[e.path.length-1]
 }
 let vx=g.x-e.x,vz=g.z-e.z,m=max(.01,hypot(vx,vz));vx/=m;vz/=m;
 if(stop){if(ranged){let strafe=sin(time*1.67+e.phase)*.67,k=l<5?-.76:0;[vx,vz]=[vx*k-vz*strafe,vz*k+vx*strafe]}else vx=vz=0}
 let face=e.wind>0?e.victim:human&&e.sees&&l<22?q:g,angle=atan2(face.x-e.x,face.z-e.z)-e.yaw;
 e.yaw+=atan2(sin(angle),cos(angle))*min(1,dt*12);
 for(let o of enemies){if(e===o||o.dead)continue;let dist2=squareD(e,o),r=.45*(e.s+o.s);if(dist2<r*r&&dist2>.0001){let k=(r/sqrt(dist2)-1)*1.2;vx+=(e.x-o.x)*k;vz+=(e.z-o.z)*k}}
 e.moving=vx*vx+vz*vz>.08;let s=speed*step*span(e.appear,0,.42)*(e.wind>0?.4:1)/max(1,hypot(vx,vz));
 e.x+=vx*s+e.dx*dt;e.z+=vz*s+e.dz*dt;e.dx*=max(0,1-dt*9);e.dz*=max(0,1-dt*9);if(BR.nav.near(e))collide(e,min(.51,e.s*.32));
 if(human)for(let j=power.length-1;j>=0;j--){let a=power[j];if(squareD(a,e)>1.3||a.special)continue;
 if(a.type===2||a.type===3){e.hp=min(e.max+25,e.hp+26);power.splice(j,1)}}
}
function royaleTick(dt){
 let b=BR;zoneTick();if(state!=='play')return;
 b.headflash=max(0,b.headflash-dt);
 if(b.boost<time)rateMult=loadMult=1;
 if(b.heal>0){b.heal-=dt;if(b.heal<=0){b.heal=0;P.hp=min(100,P.hp+60);P.kits--;message('Health restored');clack(1.8)}}
 if(b.bomb){
 let a=b.bomb,t=time-a.t;
 if(time>a.beep){sfx(1175,923,.123,.18,'triangle');a.beep=time+max(.09,.49-t*.13)}
 if(t>3.2){let p=[a.x,.66,a.z];b.bomb=null;explosion(p,7.5,430);burst(p,62,0xff9c36,8);flareAt(p,.64,8);shake=.18;crack('keg',p);for(let e of enemies)e.brain=0}
 }
 b.ai+=dt;
 if(b.ai>=1/45){
 let slice=b.ai;b.ai=0;
 for(let e of enemies){portActor(e,slice);if(state!=='play')return}
 for(let j=enemies.length-1;j>=0;j--)if(enemies[j].dead)enemies.splice(j,1);
 for(let j=b.turns.length-1;j>=0;j--)if(time>b.turns[j].t){createMob(1,b.turns[j]);b.turns.splice(j,1)}
 }
 if(time>b.reinforce){
 let spots=town.spawns.filter(p=>distance(p,b.zone)<b.zone.r+4&&distance(p,P)>9&&distance(p,P)<33);
 if(spots.length&&enemies.length<36)createMob(pick([0,0,1,1,2,3]),pick(spots));
 b.reinforce=time+max(1.36,3.36-.46*b.cycle)
 }
 if(b.alive<=1){score+=2000;finish(true)}
}

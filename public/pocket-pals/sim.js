// Shared fixed-step rules for the solo browser and the authoritative room.
// Distances are desk units. Timers, including cooldowns, are in seconds.
export const W = 1200, H = 720, R = 22;
const CX = W/2, CY = H/2, ZONE = 112, ROUND = 90, PI = Math.PI;
export const HEROES = [
  { name:'Viper', color:'#32e0ec' },
  { name:'Kestrel', color:'#ff8a3e' },
  { name:'Tank', color:'#d9bb82' },
  { name:'Specter', color:'#b69aff' },
];
export const GEAR = [
  { name:'Smoke', desc:'Break sight lines for 4s.', cd:10, color:'#acbfc7' },
  { name:'Frag', desc:'Throw a grenade with a 1.15s fuse.', cd:8, color:'#ff965c' },
  { name:'Recon', desc:'Reveal enemies through smoke for 4s.', cd:14, color:'#37e8f4' },
  { name:'Mine', desc:'Plant a proximity mine at your feet.', cd:11, color:'#ccff4e' },
];
export const KITS = [
  { name:'Assault', gun:'Vector SMG', skill:'Roll', desc:'Sustain fire and dodge incoming shots with a combat roll.', color:'#37e8f4',
    cd:3.6, reload:1.15, mag:18, interval:.133, damage:12, speed:810, range:660, radius:7, spread:.048, count:1, ideal:230 },
  { name:'Breacher', gun:'Breach 12', skill:'Heal', desc:'Clear tight spaces. Heal nearby allies.', color:'#ff965c',
    cd:7, reload:1.35, mag:6, interval:.6, damage:12, speed:750, range:400, radius:6, spread:.28, count:7, ideal:92 },
  { name:'Marksman', gun:'Rail M7', skill:'Shield', desc:'Pick off targets at range. Block hits for 1.6s.', color:'#b69aff',
    cd:7.5, reload:1.65, mag:4, interval:.9, damage:54, speed:1450, range:1160, radius:6, spread:0, count:1, ideal:420 },
  { name:'Demolition', gun:'Arc Launcher', skill:'Burst', desc:'Deal splash damage and repel enemies.', color:'#ccff4e',
    cd:6, reload:1.4, mag:6, interval:.7, damage:44, speed:570, range:690, radius:10, spread:0, count:1, ideal:240 },
];
export const MODES = [
  { name:'Elimination', desc:'First squad to 12 eliminations wins.', goal:12 },
  { name:'Hardpoint', desc:'Hold the point uncontested for 30 seconds.', goal:30 },
];
const rects = rows => rows.map(([x,y,w,h])=>({x,y,w,h}));
export const MAPS = [
  { name:'Workstation', walls:rects([
    [224,160,120,138],[259,460,172,100],[460,68,182,106],[416,309,54,131],
    [856,422,120,138],[769,160,172,100],[558,546,182,106],[730,280,54,131]
  ]) },
  { name:'The Bench', walls:rects([
    [241,298,126,124],[328,104,112,112],[328,504,112,112],[542,148,116,90],
    [833,298,126,124],[760,104,112,112],[760,504,112,112],[542,482,116,90]
  ]) },
  { name:'Key Terminal', walls:rects([
    [202,152,260,85],[226,416,88,98],[386,342,80,184],[553,64,94,102],
    [738,483,260,85],[886,206,88,98],[734,194,80,184],[553,554,94,102]
  ]) },
  { name:'Live Capture', walls:[] },
];
const BOT_NAMES = ['Rook','Cross','Ghost','Atlas','Bolt','Iris'];
const BOT_KITS = [[0,1,2],[1,3,0],[3,2,1],[2,0,3]];
// Only the AI uses these pacing values. Plan and reaction are seconds,
// pace is a fraction of normal movement and error is in radians.
const BOT_LEVELS = [
  { pace:.52, plan:.43, reaction:.78, strafe:.28, lead:.12, error:.26,
    shoot:.68, skill:.23, gear:.14, intervalScale:1.22, pause:.07 },
  { pace:.79, plan:.26, reaction:.36, strafe:.58, lead:.50, error:.125,
    shoot:.86, skill:.52, gear:.40, intervalScale:1.08, pause:.019 },
  { pace:1, plan:.14, reaction:.12, strafe:.95, lead:.94, error:.038,
    shoot:.98, skill:1, gear:.85, intervalScale:1, pause:0 },
];
const clamp = (v,lo,hi) => Math.max(lo,Math.min(v,hi));
const valid = (n,max,fallback=0) => Number.isInteger(n) && n>=0 && n<=max ? n : fallback;
const length = (x,y) => Math.sqrt(x*x+y*y);
const dist = (p,q) => length(q.x-p.x,q.y-p.y);
const rng = g => (g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0) / 4294967296;
const tenth = x => Math.round(x*10)/10, timer = x => Math.round(x*100)/100;
const angle = x => Math.round(x*1000)/1000;

// Slab intersection. Parameter is the fraction of the movement or ray
// to the first solid surface. Inflate boxes for players and projectiles.
function firstWall(walls,x,y,dx,dy,pad) {
  let hit = Infinity;
  for (const w of walls) {
    const x1=w.x-pad-x, x2=w.x+w.w+pad-x, y1=w.y-pad-y, y2=w.y+w.h+pad-y;
    if ((x1>0 && dx<x1) || (x2<0 && dx>x2) || (y1>0 && dy<y1) || (y2<0 && dy>y2)) continue;
    let enter=0, exit=1;
    if (dx) {
      enter = Math.max(enter,(dx>0?x1:x2)/dx);
      exit = Math.min(exit,(dx>0?x2:x1)/dx);
    }
    if (dy) {
      enter = Math.max(enter,(dy>0?y1:y2)/dy);
      exit = Math.min(exit,(dy>0?y2:y1)/dy);
    }
    if (enter<=exit && enter<hit) hit=enter;
  }
  return hit;
}
const clear = (walls,p,q,pad) => firstWall(walls,p.x,p.y,q.x-p.x,q.y-p.y,pad)===Infinity;

function openPoint(walls,x,y,pad) {
  return x>=pad && y>=pad && x<=W-pad && y<=H-pad && firstWall(walls,x,y,0,0,pad)===Infinity;
}

// Visibility graph of the corners of the cover. Build it once per round.
// A bot can then change its mind cheaply, even on a player-drawn course.
function buildNav(walls) {
  const points=[{x:80,y:CY},{x:W-80,y:CY}];
  if (openPoint(walls,CX,CY,R)) points.push({x:CX,y:CY});
  for (const w of walls) {
    for(const x of [w.x-R-2,w.x+w.w+R+2]) for(const y of [w.y-R-2,w.y+w.h+R+2]) {
      if (openPoint(walls,x,y,R)) points.push({x,y});
    }
  }
  const n=points.length, lengths=new Float64Array(n*n).fill(Infinity);
  for(let i=0;i<n;i++){
    lengths[i*n+i]=0;
    for(let j=0;j<i;j++) if(clear(walls,points[i],points[j],R-.1)) {
      lengths[i*n+j]=lengths[j*n+i]=dist(points[i],points[j]);
    }
  }
  for(let k=0;k<n;k++) for(let i=0;i<n;i++){
    const a=lengths[i*n+k];
    if (!Number.isFinite(a)) continue;
    for(let j=0;j<n;j++) {
      const d=a+lengths[k*n+j];
      if(d<lengths[i*n+j]) lengths[i*n+j]=d;
    }
  }
  return {points,lengths,n};
}

function nextPoint(g,p,target) {
  if (clear(g.walls,p,target,R-.1)) return target;
  const {points,lengths,n}=g.nav;
  let best=Infinity, first=target;
  const ends=[];
  for(let j=0;j<n;j++) if(clear(g.walls,target,points[j],R-.1)) ends.push([j,dist(target,points[j])]);
  for(let i=0;i<n;i++) {
    const a=dist(p,points[i]);
    if(a>=best || a<.1 || !clear(g.walls,p,points[i],R-.1)) continue;
    for(const [j,b] of ends) {
      const cost=a+lengths[i*n+j]+b;
      if(cost<best-.05 || (cost<best+.05 && a>dist(p,first))) {
        first=points[i];
        best=cost;
      }
    }
  }
  return first;
}

function cleanWalls(input,mode) {
  if(!Array.isArray(input)) return [];
  const walls=[];
  for(const w of input.slice(0,12)) {
    if(!w || ![w.x,w.y,w.w,w.h].every(Number.isFinite)) continue;
    const x=clamp(Math.round(w.x),145,W-145), y=clamp(Math.round(w.y),0,H);
    const x2=clamp(Math.round(w.x+w.w),145,W-145), y2=clamp(Math.round(w.y+w.h),0,H);
    if(x2-x<16 || y2-y<16) continue;
    if(mode && length(CX-clamp(CX,x,x2),CY-clamp(CY,y,y2))<86) continue;
    walls.push({x,y,w:x2-x,h:y2-y});
  }
  // Reject a barrier that seals off a team or the point, not the whole course.
  const validMap=boxes=>{
    const {lengths}=buildNav(boxes);
    return Number.isFinite(lengths[1]) && (!mode || Number.isFinite(lengths[2]));
  };
  if(validMap(walls)) return walls;
  const playable=[];
  for(const w of walls) if(validMap([...playable,w])) playable.push(w);
  return playable;
}
export function cleanOptions(options) {
  const map=valid(options?.map,3),mode=valid(options?.mode,1),level=valid(options?.level,2,1);
  return {map,mode,level,walls:map===3 ? cleanWalls(options?.walls,mode) : []};
}

function spawn(p) {
  const k=KITS[p.kit];
  Object.assign(p, {
    x:p.team?W-80:80, y:[CY,171,549][p.unit>>1], a:p.team?PI:0,
    hp:100, respawn:0, protect:1.5, guard:0, ammo:k.mag, reload:0, recoil:0, delay:0,
    vx:0, vy:0, roll:0, rollX:0, rollY:0, hurt:0, regen:0, ai:null,
  });
}
export function setPlayer(game,slot,profile) {
  if(valid(slot,5,-1)<0) return;
  const old=game.players[slot], bot=!profile;
  const name=typeof profile?.name==='string' ? Array.from(profile.name.replace(/[<>\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,16).join('') : '';
  const playerName=bot?BOT_NAMES[slot]:name||'Player '+(slot+1);
  if(old && game.t>0) {
    // A bot taking over for a disconnected player inherits their actual state.
    Object.assign(old,{bot,name:playerName,ai:null});
    return;
  }
  const kit=bot?BOT_KITS[game.opts.map][slot>>1]:valid(profile.kit,3);
  const p={id:slot,unit:slot,team:slot%2,name:playerName,bot,
    hero:bot?[0,3,1,2,3,0][slot]:valid(profile.hero,3),kit,gear:valid(profile?.gear,3,kit),
    cd:0,gearCd:0,switchCd:0,switchCursor:slot,kills:0,deaths:0};
  game.players[slot]=p;
  spawn(p);
}

export function createGame(options) {
  const opts=cleanOptions(options);
  const walls=opts.map===3 ? opts.walls : MAPS[opts.map].walls;
  const game={
    t:0, remaining:ROUND, winner:null, opts, walls, nav:buildNav(walls), scores:[0,0], hold:[0,0],
    players:[], shots:[], effects:[], devices:[], recon:[0,0], serial:0, seed:0x921f3751,
    zone:opts.mode ? {x:CX,y:CY,r:ZONE,team:-1,contested:false} : null
  };
  for(let i=0;i<6;i++) setPlayer(game,i,null);
  return game;
}

function fx(g,type,at,team,life,extra) {
  g.effects.push({id:++g.serial,type,x:tenth(at.x),y:tenth(at.y),team,life,age:0,...extra});
}

// Slots are seats, units are figures. Only move the figure's physical state.
// In-flight shots and mines continue to credit the seat that deployed them.
const UNIT_STATE=['unit','hero','kit','gear','x','y','a','vx','vy','hp','respawn','protect','guard',
  'ammo','reload','recoil','delay','hurt','regen','lastHit','cd','gearCd','roll','rollX','rollY'];
function switchUnits(g,inputs,dt,automatic) {
  if(!automatic) for(const p of g.players) p.switchCd=Math.max(0,p.switchCd-dt);
  for(const p of g.players) {
    if(p.bot || p.switchCd>1e-6) continue;
    if(automatic ? p.hp>0 || p.respawn>1.600001 : !p.hp || !inputs?.[p.id]?.switch) continue;
    for(let i=1;i<=3;i++) {
      const q=g.players[(p.switchCursor+2*i)%6];
      if(q.team!==p.team || !q.bot || !q.hp || q.switchCd>1e-6) continue;
      for(const key of UNIT_STATE) [p[key],q[key]]=[q[key],p[key]];
      p.ai=q.ai=null;
      p.switchCursor=q.id;
      p.switchCd=q.switchCd=1;
      for(const enemy of g.players) if(enemy.ai && [p,q].includes(enemy.ai.enemy)) enemy.ai=null;
      fx(g,'switch',p,p.team,.5,{slot:p.id,from:q.id,auto:automatic});
      break;
    }
  }
}

// Used by both targeting and presentation. Smoke blocks acquisition but
// not rounds fired manually. Near contact and a team pulse defeat concealment.
export function canSee(state,observerSlot,targetSlot) {
  const p=state.players[observerSlot], q=state.players[targetSlot];
  if(!p || !q) return false;
  if(p.team===q.team || state.recon?.[p.team]>0) return true;
  const dx=q.x-p.x,dy=q.y-p.y,d2=dx*dx+dy*dy;
  if(d2<=76*76) return true;
  for(const d of state.devices || []) if(d.type==='smoke'){
    const t=clamp(((d.x-p.x)*dx+(d.y-p.y)*dy)/d2,0,1);
    if((p.x+dx*t-d.x)**2+(p.y+dy*t-d.y)**2<=d.r*d.r) return false;
  }
  return true;
}

// The throw preview and the simulation use exactly the same obstacle sweep.
export function gearTarget(opts,p,gearIndex,a,distance) {
  if(gearIndex===3 || gearIndex===2) return {x:p.x,y:p.y,r:gearIndex===3?72:700};
  const walls=opts.map===3 ? opts.walls || [] : MAPS[opts.map].walls;
  const range=Number.isFinite(distance)?clamp(distance,0,410):gearIndex===0?150:270;
  const heading=Number.isFinite(a)?a:p.a;
  const dx=clamp(p.x+Math.cos(heading)*range,6,W-6)-p.x;
  const dy=clamp(p.y+Math.sin(heading)*range,6,H-6)-p.y;
  const t=clamp(firstWall(walls,p.x,p.y,dx,dy,6)-.002,0,1);
  return {x:p.x+t*dx,y:p.y+t*dy,r:gearIndex===0?102:125};
}

function deploy(g,p,cmd,target) {
  if(p.gearCd>1e-6) return;
  const index=p.gear=valid(cmd.gearIndex,3,p.gear);
  p.gearCd=GEAR[index].cd;
  if(index===2) {
    g.recon[p.team]=4;
    fx(g,'recon',p,p.team,.7,{r:700});
    return;
  }
  const range=Number.isFinite(cmd.distance)?cmd.distance:target?dist(p,target)*(index===0?.5:1):undefined;
  const {x,y,r}=gearTarget(g.opts,p,index,p.a,range);
  const device={id:++g.serial,owner:p.id,team:p.team,x,y,r,age:0};
  if(index===0) {
    g.devices.push({...device,type:'smoke',life:4});
  } else if(index===1) {
    g.devices.push({...device,type:'frag',life:1.15,x:p.x,y:p.y,ox:p.x,oy:p.y,tx:x,ty:y});
    p.protect=0;
  } else {
    g.devices.push({...device,type:'mine',life:18});
  }
}

function advanceDevices(g,dt) {
  let n=0;
  for(const d of g.devices) {
    d.age+=dt;
    let detonate=false;
    if(d.type==='frag') {
      const f=Math.min(1,d.age/.38);
      d.x=d.ox+(d.tx-d.ox)*f;
      d.y=d.oy+(d.ty-d.oy)*f;
      detonate=d.age+1e-6>=d.life;
    } else if(d.type==='mine' && d.age>=.65) {
      detonate=g.players.some(q=>q.hp && q.team!==d.team && dist(d,q)<=d.r && clear(g.walls,d,q,0));
    }
    if(detonate) {
      fx(g,'blast',d,d.team,.4,{r:125});
      for(const q of g.players) if(q.hp && q.team!==d.team) {
        const r=dist(d,q);
        if(r<=125 && clear(g.walls,d,q,0)) damage(g,q,g.players[d.owner],Math.round(95-.48*r));
      }
    } else if(d.age+1e-6<d.life) g.devices[n++]=d;
  }
  g.devices.length=n;
  for(const t of [0,1]) g.recon[t]=Math.max(0,g.recon[t]-dt);
}
function slide(g,p,dx,dy) {
  // Axis-separated so sliding along an edge works with a diagonal thumbstick.
  const u=firstWall(g.walls,p.x,p.y,dx,0,R-.01);
  p.x=clamp(p.x+dx*Math.min(1,Math.max(0,u-.002)),R,W-R);
  const v=firstWall(g.walls,p.x,p.y,0,dy,R-.01);
  p.y=clamp(p.y+dy*Math.min(1,Math.max(0,v-.002)),R,H-R);
}
function dash(g,p,x,y,d) {
  // Clip before the sweep. Clipping afterwards can put a diagonal dash
  // inside an object that touches the top or bottom of a captured arena.
  const dx=clamp(p.x+x*d,R,W-R)-p.x, dy=clamp(p.y+y*d,R,H-R)-p.y;
  const t=firstWall(g.walls,p.x,p.y,dx,dy,R-.05);
  const reach=clamp(t-.004,0,1);
  p.x+=dx*reach;
  p.y+=dy*reach;
}
function damage(g,q,by,amount) {
  if(q.hp<=0 || q.team===by.team || q.guard>0 || q.protect>0) return;
  q.hp=Math.max(0,q.hp-amount);
  q.hurt=4;
  if(q.hp>0) {
    // A scatter volley should read as a single hit.
    if(q.lastHit==null || g.t-q.lastHit>.068) {
      fx(g,'hit',q,by.team,.16,{slot:q.id});
      q.lastHit=g.t;
    }
    return;
  }
  q.respawn=2.6;
  q.deaths++;
  q.vx=q.vy=0;
  by.kills++;
  if(!g.opts.mode && g.scores[by.team]<MODES[0].goal) g.scores[by.team]++;
  fx(g,'pop',q,by.team,.58,{slot:q.id,by:by.id});
}
function useSkill(g,p,x,y) {
  if(p.cd>0) return;
  p.cd=KITS[p.kit].cd;
  if(p.kit===0) {
    const at={x:p.x,y:p.y}, d=length(x,y);
    // Sweep the full trajectory first, then travel along it over seven ticks.
    const end={...at};
    dash(g,end,d>.05?x/d:Math.cos(p.a),d>.05?y/d:Math.sin(p.a),160);
    p.roll=7/30;p.rollX=end.x-p.x;p.rollY=end.y-p.y;
    p.guard=Math.max(p.guard,p.roll);
    fx(g,'dash',at,p.team,p.roll,{tx:tenth(end.x),ty:tenth(end.y)});
  } else if(p.kit===1) {
    for(const q of g.players) if(q.hp && q.team===p.team && dist(q,p)<=175) q.hp=Math.min(100,q.hp+46);
    fx(g,'heal',p,p.team,.5,{r:175});
  } else if(p.kit===2) {
    p.guard=1.6;
    fx(g,'shield',p,p.team,.3);
  } else {
    fx(g,'burst',p,p.team,.36,{r:205});
    for(const q of g.players) {
      if(q.team===p.team || !q.hp || q.guard>0 || q.protect>0) continue;
      const d=dist(p,q);
      if(d>205 || !clear(g.walls,p,q,0)) continue;
      damage(g,q,p,38);
      if(q.hp && d>.001) dash(g,q,(q.x-p.x)/d,(q.y-p.y)/d,126-d*.24);
    }
  }
}
function shoot(g,p) {
  const k=KITS[p.kit];
  p.delay=k.interval;
  // Leave a gap between trigger pulls. Keep it on the AI so taking over a
  // bot gives the human their normal fire rate immediately.
  if(p.bot) {
    const tuning=BOT_LEVELS[g.opts.level];
    p.ai.nextShot=g.t+k.interval*tuning.intervalScale+tuning.pause;
  }
  p.recoil=1;
  p.protect=0;
  if(--p.ammo===0) p.reload=k.reload;
  for(let i=0;i<k.count;i++){
    const offset=k.count===1?2*rng(g)-1:(i/(k.count-1))*2-1;
    const a=p.a+offset*k.spread;
    g.shots.push({id:++g.serial,owner:p.id,team:p.team,kit:p.kit,x:p.x,y:p.y,a,
      dx:Math.cos(a),dy:Math.sin(a),left:k.range,newborn:true});
  }
}
function advanceShots(g,dt) {
  let n=0;
  for(const s of g.shots) {
    const k=KITS[s.kit], d=Math.min(s.left,k.speed*dt+(s.newborn?25:0));
    s.newborn=false;
    let hit=firstWall(g.walls,s.x,s.y,s.dx*d,s.dy*d,k.radius)*d;
    let target=null;
    // Sweep the whole segment. Fast rail shots must not skip a small figure.
    for(const q of g.players) {
      if(q.team===s.team || q.hp<=0) continue;
      const dx=q.x-s.x,dy=q.y-s.y,forward=dx*s.dx+dy*s.dy;
      if(forward<0 || forward>d+R+k.radius) continue;
      const side=dx*s.dy-dy*s.dx, rr=(R+k.radius)**2-side*side;
      if(rr<0) continue;
      const contact=Math.max(0,forward-Math.sqrt(rr));
      if(contact<=d && contact<hit){ hit=contact; target=q; }
    }
    const traveled=Math.min(hit,d);
    s.x+=s.dx*traveled;
    s.y+=s.dy*traveled;
    s.left-=traveled;
    if(s.x<0 || s.y<0 || s.x>W || s.y>H) continue;
    if(!target && hit>d && s.left>.01) {
      g.shots[n++]=s;
      continue;
    }
    const owner=g.players[s.owner];
    if(s.kit===3) {
      fx(g,'splash',s,s.team,.3,{r:85});
      for(const q of g.players) if(q.hp && q.team!==s.team) {
        const r=dist(q,s);
        if(q===target || (r<=85 && clear(g.walls,s,q,0))) damage(g,q,owner,q===target?k.damage:Math.round(48-r*.35));
      }
    } else if(target) {
      if(target.guard>0 || target.protect>0) fx(g,'spark',s,s.team,.14);
      else damage(g,target,owner,k.damage);
    } else if(hit<=d) fx(g,'spark',s,s.team,.14);
  }
  g.shots.length=n;
}

function closest(g,p,visibleOnly,hard=false) {
  let best=null, bestValue=Infinity;
  const k=KITS[p.kit];
  for(const q of g.players) {
    if(!q.hp || q.team===p.team || !canSee(g,p.id,q.id)) continue;
    const d=dist(q,p);
    let v=d+(q.protect>0||q.guard>0?140:0);
    if(hard) v+=q.hp*1.2;
    if(v>=bestValue || (visibleOnly && (d>k.range+R || !clear(g.walls,p,q,k.radius)))) continue;
    best=q;
    bestValue=v;
  }
  return best;
}
function lead(g,p,q,amount) {
  const k=KITS[p.kit], t=Math.min(.65,Math.max(0,dist(p,q)-30)/k.speed)*amount;
  const dx=q.x-p.x,dy=q.y-p.y,x=dx+q.vx*t,y=dy+q.vy*t;
  if(firstWall(g.walls,p.x,p.y,x,y,k.radius)<1) return Math.atan2(dy,dx);
  return Math.atan2(y,x);
}

function botInput(g,p,dt) {
  const level=g.opts.level, tuning=BOT_LEVELS[level], expert=level===2, k=KITS[p.kit];
  const ai=p.ai ||= {think:0,focused:0,nextShot:0,enemy:null,side:p.id%3===0?-1:1,turn:g.t+.5,go:null,aimError:0};
  ai.think-=dt;
  if(ai.think<=0) {
    ai.think=tuning.plan*(.86+.28*rng(g));
    if(g.t>ai.turn){
      ai.turn=g.t+.47+rng(g)*.65;
      ai.side*=-1;
    }
    const q=closest(g,p,true,expert);
    if(q!==ai.enemy) ai.focused=0;
    ai.enemy=q;
    ai.aimError=(rng(g)*2-1)*tuning.error;
    ai.shoot=rng(g)<tuning.shoot;
    const enemy=q || closest(g,p,false);
    let goal=null;
    const distance=q?dist(q,p):Infinity;
    if(g.zone) {
      const post=[0,-57,57][p.id>>1];
      goal={x:CX+(p.team?29:-29),y:CY+post};
      if(!openPoint(g.walls,goal.x,goal.y,R)) goal=g.zone;
      if(dist(p,g.zone)<ZONE-9 && q) goal=null;
    } else if(!q || distance>k.ideal+78) {
      // If smoke cuts acquisition, search the last known position instead
      // of chasing the other player's exact hidden coordinates.
      if(enemy) ai.lastSeen={x:enemy.x,y:enemy.y};
      goal=ai.lastSeen;
    }
    ai.go=goal ? nextPoint(g,p,goal) : null;
    // New contacts get the same reaction window before a grenade or
    // knockback as before gunfire. Easy rolls defensively instead of rushing.
    const attackReady=expert || ai.focused>=tuning.reaction;
    ai.skill=false;
    if(p.cd===0 && rng(g)<tuning.skill){
      if(p.kit===0) ai.skill=!!q && ((level>0 && distance>k.ideal+140) || p.hp<55);
      if(p.kit===1) ai.skill=g.players.some(a=>a.team===p.team && a.hp>0 && a.hp<=60 && dist(p,a)<170);
      if(p.kit===2) ai.skill=!!q && p.protect<=0 && (p.hp<78 || distance<300 || expert);
      if(p.kit===3) ai.skill=!!q && attackReady && distance<200;
    }
    ai.gear=false;
    if(p.gearCd<=0 && g.t>1.5 && rng(g)<tuning.gear) {
      if(p.gear===0) ai.gear=!!q && distance>120 && (p.hp<48 || p.reload>.3);
      if(p.gear===1) ai.gear=!!q && attackReady && distance<410 && distance>100;
      if(p.gear===2) ai.gear=!g.recon[p.team] && (g.devices.some(d=>d.type==='smoke') || (q && distance<440));
      if(p.gear===3) ai.gear=distance<270 || (g.zone && dist(g.zone,p)<ZONE);
    }
  }
  const q=ai.enemy?.hp && canSee(g,p.id,ai.enemy.id)?ai.enemy:null;
  let x=0,y=0,a=p.a,fire=false;
  if(q) {
    ai.focused+=dt;
    a=lead(g,p,q,tuning.lead)+ai.aimError;
    fire=ai.shoot && ai.focused>=tuning.reaction && g.t+1e-7>=ai.nextShot && clear(g.walls,p,q,k.radius);
  }
  let maxPace=tuning.pace;
  if(ai.go) {
    x=ai.go.x-p.x;
    y=ai.go.y-p.y;
    const d=length(x,y);
    // Land exactly on a corner before turning. Stopping even a few units
    // early can leave the next edge hidden behind the inflated obstacle.
    if(d<.1) {
      x=y=0;
    } else {
      if(d<=208*dt*maxPace) {
        maxPace=d/(208*dt);
        ai.think=0;
      }
      x/=d; y/=d;
      if(!q) a=Math.atan2(y,x);
    }
  } else if(q) {
    const d=Math.max(1,dist(p,q)), dx=(q.x-p.x)/d, dy=(q.y-p.y)/d;
    const approach=clamp((d-k.ideal)/70,-1,1)-(expert && (p.reload>0||p.hp<25)?.75:0);
    const strafe=ai.side*tuning.strafe;
    x=dx*approach-dy*strafe;
    y=dy*approach+dx*strafe;
    if(expert) {
      for(const s of g.shots) if(s.team!==p.team) {
        const rx=p.x-s.x,ry=p.y-s.y,forward=rx*s.dx+ry*s.dy,side=-rx*s.dy+ry*s.dx;
        if(forward>35 && forward<170 && Math.abs(side)<35) {
          x=-s.dy*Math.sign(side || ai.side);
          y=s.dx*Math.sign(side || ai.side);
          break;
        }
      }
    }
  }
  if(level>0) for(const d of g.devices) {
    if(d.team===p.team || d.type!=='frag' || d.age<(expert?.4:.64)) continue;
    if(dist(p,d)<126 && clear(g.walls,p,d,0)) {
      x=p.x-d.x || ai.side;
      y=p.y-d.y;
      maxPace=tuning.pace;
      break;
    }
  }
  const scale=maxPace/Math.max(1,length(x,y));
  const skill=ai.skill,gear=ai.gear;
  ai.skill=ai.gear=false;
  return {x:x*scale,y:y*scale,a,fire,skill,gear,distance:gear && q?dist(p,q)*(p.gear===0?.5:1):undefined};
}

function tickPlayer(g,p,input,dt) {
  p.cd=Math.max(0,p.cd-dt);
  p.gearCd=Math.max(0,p.gearCd-dt);
  if(p.respawn>0) {
    p.respawn=Math.max(0,p.respawn-dt);
    if(p.respawn===0){
      spawn(p);
      fx(g,'spawn',p,p.team,.45);
    }
    return;
  }
  const k=KITS[p.kit];
  p.guard=Math.max(0,p.guard-dt);
  p.protect=Math.max(0,p.protect-dt);
  p.delay=Math.max(0,p.delay-dt);
  p.recoil=Math.max(0,p.recoil-dt/.14);
  p.hurt=Math.max(0,p.hurt-dt);
  if(p.hurt===0 && p.hp<100){
    p.regen+=dt*7;
    p.hp=Math.min(100,p.hp+Math.floor(p.regen));
    p.regen%=1;
  }
  if(p.reload>0) {
    p.reload=Math.max(0,p.reload-dt);
    if(!p.reload) p.ammo=k.mag;
  }
  const cmd=p.bot?botInput(g,p,dt):input || {};
  const ix=Number.isFinite(cmd.x)?clamp(cmd.x,-1,1):0, iy=Number.isFinite(cmd.y)?clamp(cmd.y,-1,1):0;
  const l=Math.max(1,length(ix,iy)), x=ix/l, y=iy/l;
  const oldX=p.x,oldY=p.y;
  const rolling=p.roll>1e-6;
  if(rolling) {
    const f=Math.min(dt,p.roll)*30/7;
    slide(g,p,p.rollX*f,p.rollY*f);
    p.roll=Math.max(0,p.roll-dt);
  }else slide(g,p,x*208*dt,y*208*dt);
  p.vx=(p.x-oldX)/dt;
  p.vy=(p.y-oldY)/dt;
  let target=null;
  if(Number.isFinite(cmd.a)) p.a=cmd.a%(2*PI);
  else {
    target=closest(g,p,true);
    if(target) p.a=lead(g,p,target,.85);
    else if(x || y) p.a=Math.atan2(y,x);
  }
  if(cmd.reload && !p.reload && p.ammo<k.mag) p.reload=k.reload;
  if(cmd.gear) deploy(g,p,cmd,target);
  if(cmd.skill) useSkill(g,p,x,y);
  if(cmd.fire && !rolling && p.roll<1e-6 && !p.reload && p.ammo && p.delay<1e-7) shoot(g,p);
}

function separate(g) {
  for(const p of g.players) if(p.hp) for(let i=0;i<p.id;i++) {
    const q=g.players[i];
    if(!q.hp) continue;
    const dx=p.x-q.x,dy=p.y-q.y,d=length(dx,dy);
    if(d>=R*2) continue;
    const force=(R*2-d)*.29;
    const x=d?dx*force/d:force,y=d?dy*force/d:0;
    slide(g,p,x,y);
    slide(g,q,-x,-y);
  }
}
function score(g,dt) {
  if(g.zone) {
    let occupied=0;
    for(const p of g.players) if(p.hp && dist(p,g.zone)<=ZONE) occupied|=1<<p.team;
    g.zone.contested=occupied===3;
    const team=g.zone.team=occupied===1?0:occupied===2?1:-1;
    if(team>=0) {
      g.hold[team]+=dt;
      g.scores[team]=Math.floor(g.hold[team]+1e-7);
    }
  }
  const [blue,pink]=g.scores,goal=MODES[g.opts.mode].goal;
  if(g.remaining===0 || blue>=goal || pink>=goal) g.winner=blue===pink?-1:blue>pink?0:1;
}

export function step(game,inputs,dt=1/30) {
  if(game.winner!==null || !Number.isFinite(dt) || dt<=0) return;
  dt=Math.min(dt,.1);
  game.t+=dt;
  if(ROUND-game.t<1e-7) game.t=ROUND;
  game.remaining=ROUND-game.t;
  game.effects=game.effects.filter(e=>(e.age+=dt)<e.life);
  advanceDevices(game,dt);
  switchUnits(game,inputs,dt,false);
  // Alternate the priority of simultaneous player actions.
  const first=Math.round(game.t/dt)%6;
  for(let i=0;i<6;i++) {
    const p=game.players[(first+i)%6];
    tickPlayer(game,p,inputs?.[p.id],dt);
  }
  separate(game);
  advanceShots(game,dt);
  switchUnits(game,inputs,dt,true);
  score(game,dt);
}

export function snapshot(g) {
  return {
    t:timer(g.t),remaining:timer(g.remaining),winner:g.winner,scores:g.scores.slice(),
    players:g.players.map(p=>({
      id:p.id,team:p.team,name:p.name,bot:p.bot,hero:p.hero,kit:p.kit,
      unit:p.unit,roll:timer(p.roll*30/7),gear:p.gear,gearCd:timer(p.gearCd),switchCd:timer(p.switchCd),
      x:tenth(p.x),y:tenth(p.y),vx:Math.round(p.vx),vy:Math.round(p.vy),a:angle(p.a),
      hp:p.hp,respawn:timer(p.respawn),shield:timer(Math.max(p.protect,p.guard)),cd:timer(p.cd),
      kills:p.kills,deaths:p.deaths,ammo:p.ammo,maxAmmo:KITS[p.kit].mag,reload:timer(p.reload),recoil:timer(p.recoil),
    })),
    shots:g.shots.map(s=>({id:s.id,x:tenth(s.x),y:tenth(s.y),a:angle(s.a),team:s.team,kit:s.kit,owner:s.owner})),
    effects:g.effects.map(e=>({...e,age:timer(e.age)})),
    devices:g.devices.map(d=>({id:d.id,type:d.type,x:tenth(d.x),y:tenth(d.y),team:d.team,
      r:d.r,age:timer(d.age),life:d.life,owner:d.owner})),
    recon:g.recon.map(timer),
    zone:g.zone && {...g.zone}
  };
}

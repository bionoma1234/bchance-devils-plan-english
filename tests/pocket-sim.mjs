import assert from 'node:assert/strict';
import {W,H,R,KITS,MAPS,MODES,cleanOptions,createGame,setPlayer,step,snapshot} from '../public/pocket-pals/sim.js';

function arena(kit=0, opts={}) {
  const game=createGame({map:3,...opts});
  for(let i=0;i<6;i++) setPlayer(game,i,{kit:i?0:kit,name:'Player '+i,hero:i%4});
  return game;
}
function tick(game, frames, inputs=[]) {
  for(let i=0;i<frames;i++) step(game,inputs,1/30);
}
function place(p,x,y) { Object.assign(p,{x,y,protect:0}); }

// Treat capture rectangles as untrusted input on both clients and servers.
assert.deepEqual(cleanOptions(null),{map:0,mode:0,level:1,walls:[]});
assert.deepEqual(cleanOptions({map:9,mode:-1,level:4,walls:['bad']}),cleanOptions(null));
const box={x:300,y:0,w:100,h:500};
const custom=cleanOptions({map:3,mode:1,level:2,walls:[
  null, {x:Infinity,y:0,w:21,h:32}, {x:0,y:20,w:149,h:100}, // outside play area
  {...box,texture:'private'}, {x:300,y:500,w:100,h:220}, // would isolate spawns
  {x:530,y:300,w:140,h:120}, // would obstruct the star
  {x:850,y:567,w:300,h:300}, // clip to protected right spawn lane and field
]});
assert.deepEqual(custom.walls,[box,{x:850,y:567,w:205,h:153}]);
assert.deepEqual(cleanOptions(custom),custom);
assert.equal(cleanOptions({map:3,walls:Array(1000).fill(box)}).walls.length,12);

{
  const game=arena(0,{walls:[{x:319,y:660,w:153,h:60}]});
  const p=game.players[0];
  place(p,628,696);
  step(game,[{x:-.86,y:.51,skill:true}]);
  assert.ok(p.x>=472+R-.06 && p.x<500, 'A diagonal dash stays out of cover at the lower edge');
  assert.equal(p.cd,KITS[0].cd);
  assert.ok(snapshot(game).effects.some(e=>e.type==='dash'));
  const x=p.x;
  step(game,[{x:100,y:0,a:Infinity,skill:true}]);
  assert.ok(p.x>x && p.x-x<7 && Number.isFinite(p.a), 'Input magnitude and direction are safe');
}
{
  const game=arena(1);
  const [p,rival,pal,other,far]=game.players;
  place(p,500,300); place(pal,500,380); place(rival,380,300);
  p.hp=rival.hp=pal.hp=far.hp=30;
  step(game,[{skill:true,fire:true,a:0}]);
  assert.equal(game.shots.length,7);
  assert.deepEqual([p.hp,pal.hp,rival.hp,far.hp,other.hp],[76,76,30,30,100]);
  step(game,[{skill:true}]);
  assert.equal(p.hp,76,'Cooldown prevents repeated heal');
}
{
  const game=arena(2);
  const [p,rival]=game.players;
  place(p,450,360); place(rival,650,360);
  tick(game,35,[{skill:true},{fire:true,a:Math.PI}]);
  assert.equal(p.hp,100);
  assert.ok(snapshot(game).players[0].shield>0);
  tick(game,22,[{}, {fire:true,a:Math.PI}]);
  assert.ok(p.hp<100);
}
{
  const game=arena(3,{walls:[{x:350,y:300,w:55,h:130}]});
  const [p,rival,,covered]=game.players;
  place(p,465,360); place(rival,575,360); place(covered,310,360);
  step(game,[{skill:true,fire:true,a:null}]);
  assert.ok(rival.x>650 && rival.hp===62);
  assert.ok(covered.x===310 && covered.hp===100);
  tick(game,15);
  assert.equal(rival.hp,18);
  assert.ok(game.effects.some(e=>e.type==='splash'));
}
{
  const game=arena(2,{walls:[{x:370,y:270,w:40,h:180}]});
  const [p,near,,far]=game.players;
  place(p,295,300); place(near,480,300); place(far,300,560);
  tick(game,36,[{fire:true,a:null}]);
  assert.equal(near.hp,100);
  assert.equal(far.hp,0,'Assisted aim picks the visible opponent');
  assert.deepEqual(game.scores,[1,0]);
  assert.deepEqual([p.kills,far.deaths],[1,1]);
  const old=snapshot(game);
  assert.ok(old.effects.some(e=>e.type==='pop' && e.slot===far.id && e.by===p.id));
  tick(game,82);
  assert.ok(far.hp===100 && far.protect>0 && old.players[3].hp===0);
  const before=snapshot(game).players[0];
  setPlayer(game,0,null);
  const after=snapshot(game).players[0];
  assert.ok(after.bot && !before.bot);
  assert.deepEqual({...after,name:before.name,bot:false},before,'Bot substitution preserves the state');
}
{
  const game=arena(0,{walls:[box]});
  tick(game,70,[{fire:true,a:0}]);
  const p=game.players[0];
  assert.ok(!p.ammo && p.reload>0 && game.players[1].hp===100);
  tick(game,40);
  assert.equal(p.ammo,KITS[0].mag);
  assert.ok(game.shots.length===0);
}
{
  const game=arena(0,{mode:1});
  const [blue,pink]=game.players;
  place(blue,W/2,H/2); place(pink,W/2+65,H/2);
  tick(game,60);
  assert.ok(game.zone.contested && game.zone.team===-1);
  assert.deepEqual(game.scores,[0,0]);
  place(pink,W-100,H/2);
  tick(game,30*MODES[1].goal);
  assert.equal(game.winner,0,'Uncontested control wins the star');
  assert.equal(game.t.toFixed(1),'32.0');
  const result=snapshot(game);
  tick(game,60,[{fire:true,skill:true}]);
  assert.deepEqual(snapshot(game),result,'Game ends cleanly');
}
{
  const game=arena();
  tick(game,90*30);
  assert.equal(game.remaining,0);
  assert.equal(game.winner,-1);
}

// Regression for corner steering on narrow presets and live capture courses.
const kits=new Set();
let matches=0;
for(let map=0;map<MAPS.length;map++) for(let mode=0;mode<MODES.length;mode++) for(let level=0;level<3;level++){
  const game=createGame({map,mode,level,walls:custom.walls});
  for(const p of game.players) kits.add(p.kit);
  for(let frame=0;frame<2700 && game.winner===null;frame++){
    step(game,[],1/30);
    if(frame%15) continue;
    const snap=snapshot(game);
    for(const p of snap.players) {
      assert.ok(p.x>=R && p.x<=W-R && p.y>=R && p.y<=H-R);
      assert.ok(p.hp>=0 && p.hp<=100 && p.ammo>=0 && p.ammo<=p.maxAmmo);
      for(const w of game.walls){
        const depth=Math.min(w.x+w.w+R-p.x,p.x-w.x+R,w.y+w.h+R-p.y,p.y-w.y+R);
        assert.ok(depth<.11,'Collision holds through all bot actions');
      }
    }
  }
  assert.ok([-1,0,1].includes(game.winner));
  assert.ok(Math.max(...game.scores)>=5,'Bots reach and play the objective');
  assert.equal(game.players.reduce((n,p)=>n+p.kills-p.deaths,0),0);
  matches++;
}
assert.equal(kits.size,KITS.length);
console.log('PASS: Pocket Pals movement, kits, cover, capture validation, scoring and '+matches+' full bot matches.');

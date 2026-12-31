import {recover,leader,installDrop,reloadSeat,explicitExit,acrossTurn} from './recovery-live.mjs';
// Opt-in, private production games. No room identifiers or tokens in logs.
import {chromium,webkit,devices} from 'playwright-core';
import assert from 'node:assert/strict';
const count=Number(process.argv[2]);
const home='https://games.bchance.co/devils-plan/';
const chrome=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
const safari=await webkit.launch();
const labels={poker:'Memory Poker',heavy:'Heavy 13',square:'Square Count',cube:'Count the Cubes',roulette:'Russian Roulette'};
const players=[];
let game,host,ids;
const errors=new Set();
const each=fn=>Promise.all(players.map(fn));
const tap=(p,selector)=>p.page.locator(selector).tap();
const seat=id=>players.find(p=>p.id===id);
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function check(flag,msg){if(!flag)errors.add(msg)}
async function until(fn,label,ms=15000){
 const end=Date.now()+ms;
 while(!fn()){
  if(Date.now()>end)throw Error('Timed out: '+label);
  await pause(45);
 }
}
async function layout(p,where) {
 const info=await p.page.evaluate(()=>{
  const w=document.documentElement.clientWidth;
  const items=[...document.querySelectorAll('#play button,#play input,#play select,#lobbyactions button,.game,#join,#create,#room-code')];
  const small=items.filter(e=>{
    const b=e.getBoundingClientRect();
    return b.left < -1 || b.right>w+1 || b.height<43 || b.width<43;
  });
  return {overflow:document.documentElement.scrollWidth-w,bad:small.map(e=>e.id||e.className).slice(0,2)};
 });
 check(info.overflow<=1&&!info.bad.length,where+' player '+p.i+' '+JSON.stringify(info));
}
async function phone(i){
 const ios=(i%2===0);
 const browser=ios?safari:chrome;
 const j=i%8;
 const page=await browser.newPage({...devices[ios?'iPhone 13':'Pixel 5'],
  viewport:{width:[375,360,390,412,320,384,428,393][j],height:[667,740,844,915,640,800,926,851][j]}});
 const p={page,i,name:'Seat'+String(i+1).padStart(2,'0'),score:0};
 await installDrop(page);
 page.setDefaultTimeout(16000);
 page.on('dialog',d=>d.accept(p.name));
 page.on('pageerror',e=>errors.add(e.message.slice(0,80)));
 page.on('console',m=>{if(m.type()==='error'&&/Invalid room update/.test(m.text()))errors.add('Invalid room update')});
 page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
  const d=JSON.parse(payload);
  if(d.type==='error')errors.add(d.message);
  if(d.type!=='state')return;
  p.state=d;p.m=d.match;
  const m=p.m;
  if(!m)return;
  if(!['result','complete'].includes(m.phase))check(!m.results&&m.answer===undefined&&!m.answers,'Answers exposed');
  if(m.phase==='pick')check(m.board===null,'Memory board exposed');
  if(m.phase==='memorize')check(!m.community.length,'Community leaked');
  if(m.phase==='choose')check(!m.choices&&!m.hands&&!m.chips,'Heavy move leaked');
  if(m.phase==='turn')check(!m.chambers&&m.pool==='hidden'&&typeof m.credits==='number','Private seat state exposed');
 }));
 await page.goto(home,{waitUntil:'domcontentloaded'});
 await page.waitForSelector('[data-game]');
 await layout(p,'lobby');
 return p;
}
async function lobby(){
 for(let i=0;i<count;i+=4){
  players.push(...await Promise.all(Array.from({length:Math.min(4,count-i)},(_,j)=>phone(i+j))));
 }
 host=players[0];
 await tap(host,'[data-game="'+game+'"]');
 await tap(host,'#create');
 await host.page.waitForSelector('[data-lobby="ready"]');
 const code=new URL(host.page.url()).searchParams.get('code');
 assert.match(code,/^[A-HJ-NP-Z2-9]{6}$/);
 await each(async p=>{
  if(p===host)return;
  if(p.i%2){
    await p.page.fill('#room-code',code.toLowerCase());
    await tap(p,'#join');
  }else await p.page.goto(host.page.url(),{waitUntil:'domcontentloaded'});
  await p.page.waitForSelector('[data-lobby="ready"]');
 });
 await until(()=>players.every(p=>p.state?.players.length===count),'roster');
 await each(async p=>{
  assert.equal(await p.page.innerText('#title'),labels[game]);
  assert.equal(p.state.room.maxPlayers,({heavy:8,roulette:6})[game]||16);
  assert.equal(p.state.isHost,p===host);
  p.id=p.state.players.find(q=>q.name===p.name).id;
  await layout(p,'room');
 });
 for(const p of players){
  await tap(p,'[data-lobby=ready]');
  await until(()=>p.state.players.find(q=>q.id===p.id)?.ready,'ready '+p.i);
 }
 await until(()=>host.state.players.every(q=>q.ready),'host roster');
 await tap(host,'[data-lobby=start]');
 await until(()=>players.every(p=>p.m?.gameId===game),'start');
 ids=host.m.ids;
 assert.equal(new Set(ids).size,count);
 for(const p of players)assert.equal(p.m.you,p.id);
}
async function phase(name,round){
 await until(()=>players.every(p=>p.m.phase===name && (!round||p.m.round===round)),name+' '+round,name==='pick'?35000:16000);
 const label={memorize:'Memorize the cards',pick:'Choose two cards',result:'Round '+round+' finished',choose:'Select a rock and chip',place:'Place rocks',turn:'Investigation turn',complete:'Match finished',answer:'Enter your answer'}[name];
 await each(async p=>{
  await p.page.locator('#phase').filter({hasText:label}).waitFor();
  await layout(p,name);
 });
}
async function scores(){
 const expected=Object.fromEntries(players.map(p=>[p.name,p.score]));
 await each(async p=>{
  const board=await p.page.locator('#leaders tr').evaluateAll(rows=>Object.fromEntries(rows.slice(1).map(r=>[r.cells[0].textContent,Number(r.cells[1].textContent)])));
  assert.deepEqual(board,expected,'Displayed scores');
  for(const q of players)assert.equal(p.m.points[q.id],q.score,'Server points');
 });
}
async function next(round){
 if(round===1)await explicitExit(players);
 await scores();
 await each(async p=>assert.equal(await p.page.locator('[data-lobby=next]').count(),Number(p.state.isHost)));
 console.log('ROUND',game,count,round,players.map(p=>p.score).join('/'));
 if(round===1)await acrossTurn(players,()=>tap(leader(players),'[data-lobby=next]'));
  else await tap(leader(players),'[data-lobby=next]');
}
async function finish(){
 await phase('complete');
 await scores();
 const top=(game==='heavy'?Math.min:Math.max)(...players.map(p=>p.score));
 const winners=ids.filter(id=>seat(id).score===top);
 const names=winners.map(id=>seat(id).name).join(', ');
 await each(async p=>{
  assert.deepEqual([...p.m.winnerIds].sort(),[...winners].sort());
  const shown=await p.page.innerText('#play .result b');
  assert.equal(shown.split(': ')[1],names);
 });
 assert.equal(errors.size,0,[...errors].join(', '));
 console.log('PASS LIVE',game,count,'players',game==='roulette'?host.m.moveIndex+' turns':host.m.round+' rounds',winners.length,'winner(s)');
}
// Independent rectangle sum check using a summed-area table.
function rectangles(values,n,target){
 const a=Array.from({length:n+1},()=>Array(n+1).fill(0));
 let result=0;
 for(let i=1;i<=n;i++)for(let j=1;j<=n;j++){
  a[i][j]=values[(i-1)*n+j-1]+a[i-1][j]+a[i][j-1]-a[i-1][j-1];
  for(let r=0;r<i;r++)for(let c=0;c<j;c++)if(a[i][j]-a[r][j]-a[i][c]+a[r][c]===target)result++;
 }
 return result;
}
async function puzzle(round){
 await phase('answer',round);
 const m=host.m,cube=game==='cube';
 const answer=cube?m.heights.reduce((a,b)=>a+b,0):rectangles(m.values,m.size,m.target);
 await each(async p=>{
  if(cube){
   assert.deepEqual(p.m.heights,m.heights);
   assert.equal(await p.page.locator('#model polygon').count(),answer*3);
   if(round===1){
    await tap(p,'[data-spin="1"]');
    const inside=await p.page.locator('.cube-svg').evaluate(el=>{
      const {x,y,width,height}=el.viewBox.baseVal;
      return [...el.querySelectorAll('polygon')].every(poly=>[...poly.points].every(pt=>pt.x>=x&&pt.x<=x+width&&pt.y>=y&&pt.y<=y+height));
    });
    assert.ok(inside,'Clipped cubes');
    let layers=0;
    for(let k=1;k<=Math.max(...m.heights);k++){
      await p.page.selectOption('#layer',String(k));
      layers+=await p.page.locator('#model polygon').count()/3;
    }
    assert.equal(layers,answer);
    await p.page.selectOption('#layer','0');
   }
  }else{
   assert.deepEqual((await p.page.locator('#play .cell').allTextContents()).map(Number),m.values);
   assert.equal(Number(await p.page.innerText('#play .banner strong')),m.target);
  }
  p.guess=round===3||(p.i+round)%2===0?answer:0;
  if(p.guess===answer)p.score++;
  await p.page.fill('#guess',String(p.guess));
 });
 if(round===1)await reloadSeat(host);
 await tap(host,'#answerform button');
 if(count>1){
  await host.page.waitForSelector('#play .success');
  if(round===1)await reloadSeat(host);
  await each(async p=>{
   if(p===host)return;
   const draft=await p.page.locator('#guess').evaluate(el=>[el.value,document.activeElement===el]);
   assert.deepEqual(draft,[String(p.guess),true],'Draft or keyboard focus lost');
   await tap(p,'#answerform button');
  });
 }
 await phase('result',round);
 await each(async p=>{
  assert.equal(p.m.answer,answer);
  assert.equal(await p.page.locator('.answers .earned').count(),players.filter(q=>q.guess===answer).length);
  for(const r of p.m.results){
   assert.equal(r.guess,seat(r.id).guess);
   assert.equal(r.correct,r.guess===answer);
  }
 });
 await next(round);
}
async function run(){
 await lobby();
 if(game!=='poker')await recover(players);
 if(game==='roulette')await roulette();
 else{
  for(let r=1;r<=(game==='heavy'?7:3);r++){
   if(game==='poker')await poker(r);
   else if(game==='heavy')await heavy(r);
   else await puzzle(r);
  }
 }
 await finish();
}
for(game of process.argv.slice(3)){
 try{
  errors.clear();
  await run();
 }catch(e){
  process.exitCode=1;
  console.error('FAILED',game,count,host?.m?.phase,host?.m?.round,[...errors].slice(0,3),e.message.replace(/https?:\S+|wss?:\S+/g,'[URL]').slice(0,420),e.stack?.split('\n').filter(l=>l.includes('dp-live.mjs')).slice(0,4));
 }finally{
  await each(p=>p.page.close().catch(()=>{}));
  players.length=0;
 }
}
await Promise.all([chrome.close(),safari.close()]);

// Independent hand check using a histogram and explicitly enumerated straight windows.
function pokerRank(cards){
 const values=cards.map(c=>'--23456789TJQKA'.indexOf(c[0]));
 const groups=Array.from({length:13},(_,i)=>i+2).map(v=>[v,values.filter(n=>n===v).length]).filter(a=>a[1]>0);
 groups.sort(([x,a],[y,b])=>b-a||y-x);
 const ordered=groups.map(g=>g[0]);
 const flush=new Set(cards.map(c=>c[1])).size===1;
 let high=0;
 for(let top=5;top<=14;top++){
  if([0,1,2,3,4].every(offset=>values.includes(top-offset===1?14:top-offset)))high=top;
 }
 if(high)return [flush?8:4,high];
 if(flush)return [5,...ordered];
 const category={41:7,32:6,311:3,221:2,2111:1,11111:0}[groups.map(g=>g[1]).join('')];
 return [category,...ordered];
}
function strength(rank){return Array.from({length:6},(_,i)=>rank[i]||0).reduce((n,v)=>n*16+v,0)}
function display(c){return (c[0]==='T'?'10':c[0])+({H:'♥',D:'♦',S:'♠',C:'♣'})[c[1]]}
async function poker(round){
 await phase('memorize',round);
 const board=host.m.board;
 const began=Date.now();
 await each(async p=>{
  assert.deepEqual(p.m.board,board);
  assert.deepEqual(await p.page.locator('.board .card').allTextContents(),board.map(display));
  assert.equal(await p.page.locator('.community button').count(),0);
 });
 await phase('pick',round);
 assert.ok(Date.now()-began>13000,'Memory window ended prematurely');
 if(round===1)await recover(players);
 const shared=host.m.community;
 assert.equal(new Set([...shared,...board]).size,19);
 await each(async p=>{
  assert.equal(p.m.board,null);
  assert.deepEqual(await p.page.locator('.community button').allTextContents(),shared.map(display));
  assert.equal(await p.page.locator('.board .down').count(),16);
  const i=round===1?0:(p.i*3+round)%16;
  p.pick=[i,(i+3+round)%16];
  p.hand=[...p.pick.map(k=>board[k]),...shared];
  p.rank=pokerRank(p.hand);
  for(const k of p.pick)await tap(p,'.board [data-cardpos="'+k+'"]');
  assert.equal(await p.page.locator('.board .chosen').count(),2);
 });
 const best=Math.max(...players.map(p=>strength(p.rank)));
 for(const p of players)if(strength(p.rank)===best)p.score++;
 if(round===1)await reloadSeat(host);
 await tap(host,'[data-act=poker]');
 if(count>1){
  await host.page.waitForSelector('#play .success');
  if(round===1)await reloadSeat(host);
  assert.deepEqual(host.m.myAnswer,host.pick);
  await each(async p=>{
   if(p===host)return;
   assert.equal(p.m.myAnswer,null);
   assert.equal(await p.page.locator('.board .chosen').count(),2);
   await tap(p,'[data-act=poker]');
  });
 }
 await phase('result',round);
 await each(async p=>{
  assert.deepEqual(p.m.board,board);
  for(const r of p.m.results){
   const q=seat(r.id);
   assert.deepEqual(r.cards,q.hand);
   assert.deepEqual(r.rank,q.rank);
   assert.equal(!!r.won,strength(q.rank)===best);
  }
  assert.equal(await p.page.locator('.answers .earned').count(),players.filter(q=>strength(q.rank)===best).length);
 });
 await next(round);
}

async function heavy(round){
 await phase('choose',round);
 const colors=['red','green','blue'];
 if(round===1){
  host.first=ids[0];
  host.stands={red:[],green:[],blue:[]};
  for(const p of players){p.cards=[0,1,2,3,4,5,6];p.chips={red:2,green:2,blue:2,rainbow:1}}
 }
 const choices={};
 await each(async p=>{
  assert.deepEqual(p.m.myCards,p.cards);
  assert.deepEqual(p.m.myChips,p.chips);
  const idx=ids.indexOf(p.id);
  const chip=['red','red','rainbow','blue','blue','green','green'][(round-1+(idx%3===1?1:0))%7];
  const card=[6,5,1,4,3,0,2][(round-1+idx%4)%7];
  choices[p.id]={card,chip};
  p.cards.splice(p.cards.indexOf(card),1);p.chips[chip]--;
  await tap(p,'[data-rock="'+card+'"]');
  await tap(p,'[data-chip="'+chip+'"]');
 });
 if(round===1)await reloadSeat(host);
 await tap(host,'[data-act="choose"]');
 if(count>1){
  await host.page.waitForSelector('#play .success');
  if(round===1)await reloadSeat(host);
  await each(async p=>{
   if(p===host)return;
   assert.equal(p.m.myChoice,null);
   assert.equal(await p.page.locator('.choice .selected').count(),2);
   await tap(p,'[data-act="choose"]');
  });
 }
 await phase('place',round);
 const priority=[host.first,...ids.filter(id=>id!==host.first)];
 const weight=id=>choices[id].card+(choices[id].chip==='rainbow'?10:0);
 const order=priority.sort((a,b)=>weight(b)-weight(a));
 for(const p of players)assert.deepEqual(p.m.choices,choices);
 let passed=null;
 if(count>1){
  assert.deepEqual(host.m.queue,order);
  passed=order.shift();
  await tap(seat(passed),'[data-act=pass]');
  order.push(passed);
  await until(()=>players.every(p=>p.m.currentId===order[0]),'pass');
 }
 while(order.length){
  const id=order[0],actor=seat(id);
  const {card,chip}=choices[id];
  assert.deepEqual(actor.m.queue,order);
  assert.equal(actor.m.canPass,order.length>1&&id!==passed);
  await actor.page.locator('[data-place]').first().waitFor();
  assert.equal(await actor.page.locator('[data-place]').count(),chip==='rainbow'?3:1);
  const color=chip==='rainbow'?colors[(actor.i+round)%3]:chip;
  const stack=host.stands[color];
  if(card+stack.reduce((sum,x)=>sum+x.card,0)>=13){
   actor.score+=stack.length;
   stack.length=0;
   host.first=id;
  }
  stack.push({id,card});
  await tap(actor,'[data-place="'+color+'"]');
  order.shift();
  await until(()=>players.every(p=>order.length?p.m.currentId===order[0]:p.m.phase==='result'),'placement');
  assert.deepEqual(host.m.stands,host.stands);
 }
 await phase('result',round);
 for(const p of players){
  assert.equal(p.m.myCards.length,7-round);
  assert.deepEqual(p.m.myChips,p.chips);
  for(const row of p.m.results)assert.equal(row.penalty,seat(row.id).score);
 }
 await next(round);
}

async function roulette(){
 await phase('turn',1);
 const plan=[['public',0],['public',2],['public',4],['private',5],['manipulate',0],['manipulate',0],['pass',0],['rotate1',0]];
 const marks=[];
 const credits=Array(6).fill(16);
 const privateNotes=Array(6).fill(0);
 const label=i=>String.fromCharCode(65+i);
 const info=i=>'Seats '+label(i)+' / '+label((i+1)%6)+': '+[marks[i],marks[(i+1)%6]].map(v=>v?'loaded':'empty').join(' / ');
 for(let t=0;t<60;t++){
  const pos=(Math.floor(t/6)+t)%6;
  const actor=seat(ids[pos]);
  for(const p of players){
   assert.equal(p.m.turnId,actor.id);
   assert.equal(p.m.round,1+Math.floor(t/6));
   assert.equal(p.m.credits,credits[ids.indexOf(p.id)]);
  }
  const [move,pair]=plan[t]||[(['pass','public','private','rotate1','rotate2'])[Math.min(4,credits[pos])],2];
  await actor.page.locator('[data-roulette]').first().waitFor();
  if(t===0)await each(async p=>assert.equal(await p.page.locator('[data-roulette]').count(),p===actor?6:0));
  await tap(actor,'[data-seat="'+pair+'"]');
  if(move==='manipulate')await actor.page.selectOption('#manip-amount','3');
  credits[pos]-=({pass:0,public:1,private:2,rotate1:3,rotate2:4,manipulate:3})[move];
  if(move==='rotate1'||move==='rotate2')marks.unshift(...marks.splice(-Number(move.at(-1))));
  const moveTap=()=>tap(actor,'[data-roulette="'+move+'"]');
  if(t===4)await acrossTurn(players,moveTap,actor);
  else await moveTap();
  await until(()=>players.every(p=>p.m.moveIndex===t+1),'turn '+t);
  if(t===3){await reloadSeat(actor);await explicitExit(players);}
  const log=host.m.publicNotes.at(-1);
  if(move==='public'){
   if(t<3){
    const items=log.split(': ').at(-1).split(' / ');
    assert.equal(items.length,2);
    marks.push(...items.map(s=>Number(s==='loaded')));
    if(t===2)assert.equal(marks.reduce((a,b)=>a+b),2);
   }
   assert.ok(log.includes(info(pair)));
  }
  if(move==='private'){
   privateNotes[pos]++;
   assert.equal(actor.m.privateNotes.at(-1),info(pair));
   assert.ok(!log.includes('Seats'));
  }
  if(t===5){
   [marks[0],marks[1]]=[marks[1],marks[0]];
   privateNotes[pos]++;
   assert.match(actor.m.privateNotes.at(-1),/seats A and B exchanged/);
  }
  for(const [i,id] of ids.entries()){
   const m=seat(id).m;
   assert.equal(m.credits,credits[i]);
   assert.equal(m.privateNotes.length,privateNotes[i]);
   assert.equal(m.publicNotes.at(-1),log);
  }
  const done=credits.filter(x=>x===0).length>=3;
  assert.equal(host.m.phase==='complete',done);
  if(done){
   for(const p of players){
    assert.deepEqual(p.m.chambers,marks);
    p.score=1-marks[ids.indexOf(p.id)];
    for(const row of p.m.results){
     const i=ids.indexOf(row.id);
     assert.equal(row.eliminated,!!marks[i]);
     assert.equal(row.credits,credits[i]);
    }
   }
   return;
  }
 }
 throw Error('Credit exhaustion failed');
}

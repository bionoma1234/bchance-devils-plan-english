import {recover,leader,installDrop,reloadSeat,explicitExit,acrossTurn} from './recovery-live.mjs';
// Opt-in production test. Only creates private rooms and uses their own invites.
// node tests/jakbox-live-mobile.mjs 4 clash bluff split
import assert from 'node:assert/strict';
import { chromium, webkit, devices } from 'playwright-core';


const count = Number(process.argv[2]);
assert.ok([2,3,4,5,6,7,8].includes(count));
const home = 'https://games.bchance.co/jakbox/';
const chrome = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' });
const safari=await webkit.launch();
let game;
const labels={clash:'Prompt Clash',bluff:'Truth Trap',draw:'Sketch Bluff',tee:'Shirt Showdown',split:'Split Vote'};
const mapAll=(list,fn)=>Promise.all(list.map(fn));
const seat=id=>players.find(p=>p.id===id);
let ballots=0;
const issues = new Set();
function check(ok, message) {
  if (!ok && !issues.has(message)) {
    issues.add(message);
    console.error('CHECK FAILED', count, message);
  }
}
const names = ['Robin','Parker','Reese','Alex','Drew','Jules','Max','Blair'].slice(0,count);
const players = [];
const each = fn => Promise.all(players.map(fn));
const tap = (p, selector) => p.page.locator(selector).tap();
async function phase(label, limit=15000) {
  await each(p => p.page.locator('#phase').filter({hasText:label}).waitFor({timeout:limit}));
}
async function phone(i) {
  const ios = i%2===0;
  const preset = ios ? 'iPhone 13' : 'Pixel 5';
  const browser = ios && safari || chrome;
  const width = [390,360,375,412,428,393,320,384][i];
  const page = await browser.newPage({...devices[preset],viewport:{width,height:[844,740,667,915,926,851,640,800][i]}});
  await installDrop(page);
  page.setDefaultTimeout(12000);
  const player = {page, name:names[i]||'Late', score:0, history:[]};
  page.on('dialog', d => d.accept(player.name));
  page.on('pageerror', e => check(false,'Client error: '+e.message.slice(0,100)));
  page.on('websocket', ws => ws.on('framereceived', ({payload}) => {
    const d=JSON.parse(payload);
    if(d.type==='error')check(false,d.message);
    if(d.type!=='state')return;
    player.state=d;
    const m=d.match;
    if(!m)return;
    player.m=m;
    if(m.phase!=='result' && m.phase!=='complete')check(!m.results && !m.truth,'Early reveal');
    if(m.phase==='vote' && m.options)check(m.options.every(o=>!('author' in o || 'kind' in o)),'Choice author or truth leaked');
    if(m.gameId==='jak:draw' && m.artist!==m.me && !['result','complete'].includes(m.phase))
      check(!m.prompt,'Secret prompt leaked');
    if(m.phase==='write'||m.phase==='lie'||m.phase==='fake')check(!m.pending,'Drafts leaked');
    check(!('votes' in m || 'fakerOrder' in m || 'faker' in m || 'seed' in m),'Private game data exposed');
  }));
  await page.goto(home);
  await layout(player,'landing');
  return player;
}
async function layout(p, phaseName) {
  const ok=await p.page.evaluate(()=>{
    const w=document.documentElement.clientWidth;
    const visible = [...document.querySelectorAll('#stage button,#stage textarea,#lobbyactions button')];
    return document.documentElement.scrollWidth<=w+1 && visible.every(el=>{
      const box=el.getBoundingClientRect();
      return box.left>=-1 && box.right<=w+1 && box.height>=43;
    });
  });
  check(ok,'Mobile overflow or undersized control: '+phaseName+' '+p.name);
}
async function scores(p) {
  const board=await p.page.locator('#scores tr').evaluateAll(rows=>Object.fromEntries(
    rows.slice(1).map(tr=>[tr.cells[0].textContent,Number(tr.cells[1].textContent)])));
  assert.deepEqual(board,Object.fromEntries(players.map(q=>[q.name,q.score])));
  for(const q of players)assert.equal(p.state.match.points[q.id],q.score);
}
async function lobby(){
  players.push(...await Promise.all(names.map((_,i)=>phone(i))));
  const host=players[0];
  await tap(host,'[data-id="jak:'+game+'"]');
  assert.equal(await host.page.innerText('#selected'),labels[game]);
  assert.equal(await host.page.innerText('#playercount'),(game==='bluff'?'2':'3')+'–8 players');
  await tap(host,'#create');
  await host.page.waitForSelector('[data-ready]');
  const code=new URL(host.page.url()).searchParams.get('code');
  assert.match(code,/^[A-HJ-NP-Z2-9]{6}$/);
  await Promise.all(players.slice(1).map(async p=>{
    await p.page.fill('#roomcode',code);
    await tap(p,'#joinform button');
    await p.page.waitForSelector('[data-ready]');
  }));
  await each(async p=>{
    await p.page.locator('#players .person').nth(count-1).waitFor();
    assert.equal(await p.page.innerText('#title'),labels[game]);
    p.id=p.state.players.find(q=>q.name===p.name).id;
    assert.equal(p.state.isHost,p===host);
    await layout(p,'lobby');
  });
  for(const p of players)await tap(p,'[data-ready]');
  await host.page.waitForFunction(n=>document.querySelectorAll('#players strong').length===n &&
    [...document.querySelectorAll('#players strong')].every(e=>e.textContent.includes('Ready')),count);
  await tap(host,'[data-start]');
}

async function expectStage(label,stage,round){
  await phase(label);
  await each(async p=>{
    assert.equal(p.m.phase,stage);
    assert.equal(p.m.gameId,'jak:'+game);
    assert.equal(p.m.me,p.id);
    assert.equal(p.m.round,round);
    await layout(p,game+' '+stage);
  });
}

// Keep all drafts open while one player submits. Confirm that the rest
// can still type without having to touch the field a second time.
async function write(list,round){
  await mapAll(list,async p=>{
    p.entry=game+' '+round+' '+p.name+(game==='split'?' $& Moon':'');
    await p.page.fill('#entry',p.entry);
  });
  if(round===1){
    await reloadSeat(list[0]);
    assert.equal(await list[0].page.inputValue('#entry'),list[0].entry);
  }
  const submit=p=>tap(p,'#entry-form button');
  await submit(list[0]);
  if(list.length===1)return;
  await list[0].page.locator('#stage .waiting').waitFor();
  await mapAll(list.slice(1),async p=>{
    const draft=await p.page.locator('#entry').evaluate(el=>[el.value,el===document.activeElement]);
    assert.deepEqual(draft,[p.entry,true],'Draft/focus lost on '+p.name);
    await submit(p);
  });
}
async function art(p,i){
  const canvas=p.page.locator('#sketch');
  await canvas.scrollIntoViewIfNeeded();
  const rect=await canvas.boundingBox();
  assert.ok(rect.width>150 && Math.abs(rect.width-rect.height)<2);
  await canvas.tap({position:{x:30,y:30}});
  await tap(p,'#undo');
  await canvas.tap({position:{x:35+i*4,y:40}});
  await canvas.scrollIntoViewIfNeeded();
  const b=await canvas.boundingBox();
  const move=(x,y)=>p.page.mouse.move(b.x+b.width*x,b.y+b.height*y,{steps:5});
  await move(.15,.3);
  await p.page.mouse.down();
  await move(.4,.7);
  await move(.8,.2+i/30);
  await p.page.mouse.up();
}
async function drawings(list){
  await mapAll(list,art);
  await reloadSeat(list[0]);
  await tap(list[0],'#send-art');
  if(list.length>1){
    await list[0].page.locator('#stage .waiting').waitFor();
    await mapAll(list.slice(1),p=>tap(p,'#send-art'));
  }
}
function checkArt(strokes){
  assert.equal(strokes.length,2,'Dot and line must both arrive after undo');
  assert.ok(strokes[1].length>=3 && strokes[1].at(-1)[0]>700);
}
async function sendVotes(voters,picks){
  await mapAll(voters,async (p,i)=>{
    const selector='[data-pick="'+picks[i]+'"]';
    await tap(p,selector);
    assert.equal(await p.page.locator(selector).getAttribute('aria-pressed'),'true');
  });
  await mapAll(voters,p=>tap(p,'[data-submit-vote]'));
  ballots+=voters.length;
}
async function results(round,expected){
  await expectStage('Round results','result',round);
  if(round===1)await explicitExit(players);
  await each(async p=>{
    assert.equal(await p.page.locator('[data-next]').count(),p.state.isHost?1:0);
    const rows=await p.page.locator('.result-row').allTextContents();
    assert.equal(rows.length,expected.length);
    assert.equal(p.m.results.length,expected.length);
    for(const want of expected){
      const r=p.m.results.find(row=>row.id===want.id);
      assert.ok(r,'Missing result');
      for(const key of Object.keys(want))assert.equal(r[key],want[key],game+' '+key);
      if(want.kind==='truth')assert.equal(game==='draw'?p.m.prompt:p.m.truth,want.text);
      if('votes' in r){
        const unit=['draw','bluff'].includes(game)?' pick':' vote';
        const label=r.text??p.m.names[r.id];
        assert.ok(rows.some(line=>line.includes(label)&&line.includes('· '+r.votes+unit)),'Wrong visible tally');
      }else assert.ok(rows[0].includes('Yes '+r.yes+' / No '+r.no+' · +'+r.points));
    }
    await scores(p);
  });
  console.log('ROUND',game,count,round,players.map(p=>p.score).join('/'));
  if(round===1)await acrossTurn(players,()=>tap(leader(players),'[data-next]'));
  else await tap(leader(players),'[data-next]');
}
async function promptClash(round){
  await expectStage('Write your answer','write',round);
  const m=players[0].m;
  assert.deepEqual(m.contestants,[0,1].map(i=>m.ids[(2*(round-1)+i)%count]));
  const authors=m.contestants.map(seat);
  const voters=players.filter(p=>!authors.includes(p));
  assert.ok(players.every(p=>p.m.prompt===m.prompt && m.prompt));
  await write(authors,round);
  await expectStage('Cast your vote','vote',round);
  for(const p of authors)assert.equal(await p.page.locator('[data-pick]').count(),0);
  const options=players[0].m.options;
  assert.equal(options.length,2);
  const tally=[0,0];
  const picks=voters.map((_,i)=>{
    const index=round%2?i%2:round===2?1:0;
    tally[index]++;
    return options.find(o=>o.text===authors[index].entry).id;
  });
  await sendVotes(voters,picks);
  await results(round,authors.map((p,i)=>{
    const winner=tally[i]===Math.max(...tally);
    if(winner)p.score+=300+tally[i]*100;
    return {id:p.id,answer:p.entry,votes:tally[i],winner};
  }));
}
async function guesses(round){
  const draw=game==='draw';
  await expectStage(draw?'Sketch a drawing':'Invent a plausible lie',draw?'draw':'lie',round);
  const m=players[0].m;
  const artist=draw?seat(m.artist):null;
  const voters=players.filter(p=>p!==artist);
  let prompt;
  if(draw){
    assert.equal(m.artist,m.ids[round-1]);
    prompt=artist.m.prompt;
    assert.ok(prompt && (await artist.page.innerText('#stage')).includes(prompt));
    if(round===1){
      await tap(artist,'#display');
      await artist.page.locator('#stage').waitFor({state:'hidden'});
      await tap(artist,'#display');
    }
    await drawings([artist]);
    await expectStage('Make up a title','fake',round);
    await each(async p=>{
      checkArt(p.m.picture);
      assert.equal(await p.page.locator('#stage polyline').count(),2);
      if(p!==artist)assert.ok(!(await p.page.innerText('#stage')).includes(prompt));
    });
  }else assert.ok(players.every(p=>p.m.question===m.question && m.question));
  await write(voters,round);
  await expectStage('Cast your vote','vote',round);
  if(draw)assert.equal(await artist.page.locator('[data-pick]').count(),0);
  const options=players[0].m.options;
  assert.equal(options.length,voters.length+1);
  const trueChoice=options.find(o=>!voters.some(p=>p.entry===o.text));
  if(draw)assert.equal(trueChoice.text,prompt);
  const fakes=voters.map(p=>options.find(o=>o.text===p.entry));
  await mapAll(voters,async (p,i)=>{
    assert.equal(p.m.blockedOptionId,fakes[i].id);
    assert.equal(await p.page.locator('[data-pick]:disabled').count(),1);
    assert.ok(await p.page.locator('[data-pick="'+fakes[i].id+'"]').isDisabled());
  });
  const picks=voters.map((p,i)=>{
    if((round+i)%2===0){
      p.score+=500;
      if(artist)artist.score+=150;
      return trueChoice.id;
    }
    const other=(i+1)%voters.length;
    voters[other].score+=250;
    return fakes[other].id;
  });
  await sendVotes(voters,picks);
  await results(round,options.map(o=>{
    const author=voters.find(p=>p.entry===o.text);
    return {id:o.id,author:author?.id??null,text:o.text,kind:author?(draw?'fake':'lie'):'truth',votes:picks.filter(id=>id===o.id).length};
  }));

}

async function split(round){
  await expectStage('Write your answer','write',round);
  const m=players[0].m;
  assert.equal(m.author,m.ids[round-1]);
  const writer=seat(m.author);
  const voters=players.filter(p=>p!==writer);
  await write([writer],round);
  await expectStage('Cast your vote','vote',round);
  await each(async p=>{
    assert.ok((await p.page.innerText('#stage .prompt')).includes(writer.entry));
    assert.equal(await p.page.locator('[data-split]').count(),p===writer?0:2);
  });
  const yes=round===1?voters.length:Math.floor(voters.length/2);
  const no=voters.length-yes;
  await mapAll(voters,(p,i)=>tap(p,i<yes?'[data-split=yes]':'[data-split=no]'));
  ballots+=voters.length;
  const points=Math.min(yes,no)*350;
  writer.score+=points;
  await results(round,[{id:writer.id,fill:writer.entry,yes,no,points}]);
}
async function design(){
  await expectStage('Sketch a drawing','draw',0);
  await drawings(players);
  await expectStage('Write a slogan','slogan',0);
  await write(players,0);
  await expectStage('Create your shirt','compose',0);
  await each(async (p,i)=>{
    for(const q of players)checkArt(p.m.art[q.id]);
    const artId=players[(i+1)%count].id;
    const sloganId=players[(i+2)%count].id;
    p.shirt={artId,sloganId};
    assert.ok(await p.page.locator('#send-shirt').isDisabled());
    await tap(p,'[data-art="'+artId+'"]');
    assert.ok(await p.page.locator('#send-shirt').isDisabled());
    await tap(p,'[data-slogan="'+sloganId+'"]');
    assert.equal(await p.page.locator('.selected').count(),2);
  });
  await each(p=>tap(p,'#send-shirt'));
}
async function battle(round){
  await expectStage('Shirt showdown','battle',round);
  const m=players[0].m;
  const pair=[m.ids[round-1],m.ids[round%count]];
  assert.deepEqual(m.battlePair,pair);
  const voters=players.filter(p=>!pair.includes(p.id));
  await each(async p=>{
    assert.equal(await p.page.locator('[data-pick]:enabled').count(),pair.includes(p.id)?0:2);
    assert.equal(Object.keys(p.m.art).length,2);
    assert.equal(await p.page.locator('.shirt polyline').count(),4);
    const shown=await p.page.locator('.shirt b').allTextContents();
    for(const [i,id] of pair.entries()){
      const shirt=seat(id).shirt;
      assert.deepEqual(p.m.shirts[id],shirt);
      assert.equal(shown[i],seat(shirt.sloganId).entry);
    }
  });
  const picks=voters.map((p,i)=>pair[round%2?i%2:1]);
  await sendVotes(voters,picks);
  await results(round,pair.map(id=>{
    const votes=picks.filter(target=>target===id).length;
    const win=votes*2>=voters.length;
    const shirt=seat(id).shirt;
    if(win){
      seat(id).score+=500;
      seat(shirt.artId).score+=150;
      seat(shirt.sloganId).score+=150;
    }
    return {id,votes,win,...shirt};
  }));
}
async function play(){
  ballots=0;
  issues.clear();
  await lobby();
  await recover(players);
  const rounds=['bluff','clash'].includes(game)?4:count;
  if(game==='tee')await design();
  for(let r=1;r<=rounds;r++){
    await ({split,clash:promptClash,bluff:guesses,draw:guesses,tee:battle})[game](r);
  }
  await expectStage('Final scores','complete',rounds);
  const high=Math.max(...players.map(p=>p.score));
  const winners=players.filter(p=>p.score===high);
  await each(async p=>{
    await scores(p);
    assert.deepEqual([...p.m.winnerIds].sort(),winners.map(q=>q.id).sort());
    assert.deepEqual((await p.page.innerText('#stage .prompt')).split(', ').sort(),winners.map(q=>q.name).sort());
  });
  assert.equal(issues.size,0,[...issues].join(', '));
  console.log('PASS LIVE',game,count,'players',rounds,'rounds',ballots,'ballots',high,'high score');
}
try{
  console.log('Live mobile WebKit + Chrome',count);
  for(game of process.argv.slice(3)){
    try{await play()}
    catch(e){
      console.error('FAILED',game,count,players.map(p=>p.m?.phase||'lobby').join('/'),e.message.replace(/https?:\S+|wss?:\S+/g,'[URL]').slice(0,500),
        e.stack?.split('\n').filter(line=>line.includes('jakbox-live-mobile.mjs')).slice(0,4));
      process.exitCode=1;
    }finally{
      await each(p=>p.page.close().catch(()=>{}));
      players.length=0;
    }
  }
}finally{await Promise.all([chrome.close(),safari.close()])}

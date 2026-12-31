import {recover,leader,installDrop,reloadSeat,explicitExit,acrossTurn} from './recovery-live.mjs';
// Opt-in production test. Only creates private rooms and uses their own invites.
// node tests/faker-live-mobile.mjs 4   (Chrome and optionally installed WebKit)
import assert from 'node:assert/strict';
import { chromium, webkit, devices } from 'playwright-core';
import { existsSync } from 'node:fs';

const count = Number(process.argv[2]);
assert.ok([3,4,5,6].includes(count));
const home = 'https://games.bchance.co/jakbox/';
const chrome = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' });
let safari;
const issues = new Set();
function check(ok, message) {
  if (!ok && !issues.has(message)) {
    issues.add(message);
    console.error('CHECK FAILED', count, message);
  }
}
const names = ['Robin','Parker','Reese','Alex','Drew','Jules'].slice(0,count);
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
  const width = [390,360,375,412,428,393][i];
  const page = await browser.newPage({...devices[preset],viewport:{width,height:[844,740,667,915,926,851][i]}});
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
    player.history.push(m);
    check(!('votes' in m || 'fakerOrder' in m || 'faker' in m || 'seed' in m),'Private game data exposed');
    if(m.phase==='act')check(!m.responses && (!m.isFaker || m.prompt===null),'Early response or prompt disclosure');
    if(m.phase!=='complete' && !m.result?.done)check(!m.fakerId&&!m.results&&!m.result?.faker,'Early role disclosure');
  }));
  await page.goto(home);
  return player;
}
async function layout(p, phaseName) {
  const ok=await p.page.evaluate(()=>{
    const w=document.documentElement.clientWidth;
    const visible = [...document.querySelectorAll('#stage button,#stage textarea,#lobbyactions button')];
    return document.documentElement.scrollWidth<=w+1 && visible.every(el=>{
      const box=el.getBoundingClientRect();
      return box.left>=-1 && box.right<=w+1 && box.height>=40;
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
async function play(){
  if(existsSync(webkit.executablePath()))safari=await webkit.launch();
  console.log('LIVE mobile', count, safari?'WebKit + Chrome':'Chrome', 'isolated touch contexts');
  players.push(...await Promise.all(names.map((_,i)=>phone(i))));
  const host=players[0];
  await tap(host,'[data-id="jak:faker"]');
  assert.equal(await host.page.innerText('#selected'),'Fake Out');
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
    assert.equal(await p.page.innerText('#title'),'Fake Out');
    p.id=p.state.players.find(q=>q.name===p.name).id;
    assert.equal(p.state.isHost,p===host);
    await layout(p,'lobby');
  });
  for(const p of players)await tap(p,'[data-ready]');
  await host.page.waitForFunction(n=>document.querySelectorAll('#players strong').length===n &&
    [...document.querySelectorAll('#players strong')].every(e=>e.textContent.includes('Ready')),count);
  await tap(host,'[data-start]');
  await recover(players);
  const roles=new Set();
  const categories=new Set();
  let total=0;
  for(let set=1;set<=3;set++){
    const max=count===3?2:3;
    const limit=[max,2,count===3?2:1][set-1];
    let faker;
    for(const p of players)p.correct=0;
    for(let task=1;task<=limit;task++){
      await phase('Perform the secret task');
      const fakers=players.filter(p=>p.state.match.isFaker);
      assert.equal(fakers.length,1);
      if(task===1){
        faker=fakers[0];
        assert.ok(!roles.has(faker),'Faker repeated');
        roles.add(faker);
      }else assert.equal(fakers[0].id,faker.id);
      const detectives=players.filter(p=>p!==faker);
      const {prompt,category}=detectives[0].state.match;
      assert.ok(prompt && prompt.length>12);
      categories.add(category);
      await each(async (p,i)=>{
        const m=p.state.match;
        assert.equal(m.me,p.id);
        assert.equal(m.setNumber,set);
        assert.equal(m.taskNumber,task);
        assert.equal(m.maxTasks,max);
        assert.equal(m.prompt,p===faker?null:prompt);
        assert.equal(m.category,category);
        const stage=await p.page.innerText('#stage');
        assert.equal(stage.includes(prompt),p!==faker);
        assert.equal(stage.includes('YOU ARE THE FAKER'),p===faker);
        await layout(p,category);
        await scores(p);
        p.answer=({hands:i%2?'No':'Yes',number:String(i===0?10:i-1),point:players[(i+1)%count].id,
          face:['🤔','😬','😀','😎','😭','😡'][i],text:'Moon ticket '+i})[category];
      });
      if(set===1 && task===1){
        const detective=detectives[0];
        for(const p of [detective,faker]){
          await tap(p,'#display');
          await p.page.locator('#stage').waitFor({state:'hidden'});
          await tap(p,'#display');
          await p.page.locator('#stage').waitFor({state:'visible'});
        }
        if(count<6){
          const late=await phone(count);
          try{
            await late.page.goto(host.page.url());
            await late.page.getByText('Match in progress',{exact:true}).waitFor();
            assert.ok(!JSON.stringify(late.state.match).includes(prompt));
            assert.equal(late.state.match.phase,'waiting');
            assert.equal(await late.page.locator('#stage button,#stage textarea').count(),0);
          }finally{await late.page.close()}
        }
        await faker.page.reload();
        await faker.page.getByText(/YOU ARE THE FAKER/).waitFor();
        assert.equal(faker.state.match.me,faker.id);
        assert.equal(faker.state.match.prompt,null);
        await detective.page.reload();
        await detective.page.getByText(prompt,{exact:true}).waitFor();
        assert.equal(detective.state.match.me,detective.id);
        console.log('PASS privacy',count,'presentation and both role reloads',count<6?'and late guest':'');
      }
      if(category==='text')await each(p=>p.page.fill('#fake-entry',p.answer));
      for(const [i,p] of players.entries()){
        if(category==='text'){
          const draft=await p.page.inputValue('#fake-entry');
          check(await p.page.locator('#fake-entry').evaluate(e=>document.activeElement===e),'Lost text focus');
          check(draft===p.answer,'Pending text erased after another response');
          if(draft!==p.answer)await p.page.fill('#fake-entry',p.answer);
          await tap(p,'#faker-text-form button');
        }else{
          const val=category==='hands'?String(p.answer==='Yes'):p.answer;
          await tap(p,'[data-fake-answer="'+val+'"]');
        }
        if(i<count-1)await p.page.locator('#stage .waiting').waitFor();
      }
      await phase('Discuss the evidence');
      await each(async p=>{
        const m=p.state.match;
        assert.equal(m.prompt,prompt);
        assert.equal(await p.page.innerText('#stage .prompt'),prompt);
        const shown=await p.page.locator('#stage .answers span').allTextContents();
        for(const q of players){
          assert.equal(m.responses.find(r=>r.id===q.id).answer,q.answer);
          assert.ok(shown.includes(q.name+': '+(category==='point'?m.names[q.answer]:q.answer)));
        }
        await layout(p,'discussion');
      });
      for(const frame of faker.history.filter(m=>m.setNumber===set && m.taskNumber===task && m.phase==='act'))
        assert.ok(!JSON.stringify(frame).includes(prompt),'Faker received private prompt');
      await phase('Cast your vote',45000);
      const catchNow=set!==1 && task===limit;
      const counts=Object.fromEntries(players.map(q=>[q.id,0]));
      await each(async p=>{
        const options=await p.page.locator('[data-fake-accuse]').allTextContents();
        assert.deepEqual(options.sort(),names.filter(n=>n!==p.name).map(n=>'Suspect '+n).sort());
        await layout(p,'vote');
        const target=(p!==faker && (catchNow||p===detectives[0]))?faker:detectives.find(q=>q!==p);
        p.target=target.id;
        counts[target.id]++;
        if(p!==faker && target===faker)p.correct++;
      });
      for(const [i,p] of players.entries()){
        await tap(p,'[data-fake-accuse="'+p.target+'"]');
        if(i<count-1){
          await p.page.locator('#stage .waiting').waitFor();
          assert.equal(p.state.match.myVote,p.target);
          assert.equal(await p.page.locator('[data-fake-accuse]').count(),0);
        }
      }
      await phase('Round results');
      if(set===1&&task===1)await explicitExit(players);
      const done=task===limit;
      if(done){
        for(const p of detectives)p.score+=100*p.correct+(catchNow?300:0);
        faker.score+=250*(task-Number(catchNow))+(catchNow?0:600);
      }
      await each(async p=>{
        const m=p.state.match;
        assert.deepEqual(m.result.counts,counts);
        assert.equal(m.result.done,done);
        assert.equal(m.result.caught,catchNow);
        assert.equal(m.fakerId,done?faker.id:undefined);
        assert.equal(await p.page.locator('[data-next]').count(),p.state.isHost?1:0);
        const result=await p.page.innerText('#stage .result');
        assert.ok(result.includes(done?(catchNow?'Faker caught':'Faker escaped'):'Faker remains hidden'));
        for(const q of players)assert.ok(result.includes(q.name+': '+counts[q.id]+' accusation(s)'));
        await scores(p);
        await layout(p,'results');
      });
      console.log('PASS',count,'set',set,'task',task,category,'Faker',faker.name,done?(catchNow?'caught':'escaped'):'hidden','scores',players.map(p=>p.score).join('/'));
      total++;
      if(set===1&&task===1)await acrossTurn(players,()=>tap(leader(players),'[data-next]'));
  else await tap(leader(players),'[data-next]');
    }
  }
  await phase('Final scores');
  const best=Math.max(...players.map(p=>p.score));
  const top=players.filter(p=>p.score===best);
  await each(async p=>{
    assert.deepEqual([...p.state.match.winnerIds].sort(),top.map(q=>q.id).sort());
    assert.deepEqual((await p.page.innerText('#stage .prompt')).split(', ').sort(),top.map(q=>q.name).sort());
    await scores(p);
  });
  assert.equal(roles.size,3);
  assert.equal(categories.size,5);
  console.log('FINISHED',count,'players',total,'tasks',total*count,'ballots, 3 distinct Fakers, winners',top.map(q=>q.name).join(','));
  assert.equal(issues.size,0,[...issues].join(', '));
}
try { await play(); }
catch(e){
  console.error('Mobile check failed',count,players.map(p=>p.state?.match?.phase||'lobby'),e.message.replace(/https?:\S+|wss?:\S+/g,'[URL]').slice(0,500),e.stack?.split('\n').filter(s=>s.includes('faker-live-mobile.mjs')).slice(-3));
  process.exitCode=1;
}finally{await Promise.all([chrome.close(),safari?.close()])}

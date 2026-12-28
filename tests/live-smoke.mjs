import assert from 'node:assert/strict';
const base=(process.env.JAKBOX_LIVE_BASE||'https://bchance-devils-plan-english.bionoma1954.workers.dev').replace(/\/$/,'');
const origin=base.replace(/^http/,'ws');
const timeout=12000;
async function withTimeout(p,ms=timeout){let timer;try{return await Promise.race([p,new Promise((_,reject)=>timer=setTimeout(()=>reject(new Error('Timed out after '+ms+' ms')),ms))]);}finally{clearTimeout(timer)}}
async function verifyPage(path,expected){
 const r=await withTimeout(fetch(base+path),15000);
 assert.equal(r.status,200,'HTTP '+r.status+' for '+path);
 const page=await r.text();
 assert.ok(page.includes(expected),'Missing expected content on '+path);
 console.log('LIVE OK '+path+' ('+page.length+' bytes)');
}
assert.equal(typeof WebSocket,'function','Node 22+ WebSocket is required');
await verifyPage('/','id="riftcourt"');
await verifyPage('/riftcourt/','https://riftcourt-arena.brian3-kim.chatgpt.site/');
await verifyPage('/jakbox/','Prompt Clash');
await verifyPage('/jakbox/','jak:faker');
console.log('LIVE STEP custom domain sixth-game check');
const custom=await withTimeout(fetch('https://games.bchance.co/jakbox/',{headers:{'cache-control':'no-cache'}}),20000);
assert.equal(custom.status,200,'Custom-domain JakBox must respond HTTP 200');
const customHTML=await custom.text();
assert.ok(customHTML.includes('jak:faker'),'Custom domain is not serving the new sixth game');
console.log('LIVE OK custom domain Fake Out game card ('+customHTML.length+' bytes)');
await verifyPage('/jakbox/room/','PRIVATE PARTY ROOM');
await verifyPage('/devils-plan/','Devil');
console.log('LIVE STEP api health request');
const health=await withTimeout(fetch(base+'/api/health'));
assert.equal(health.status,200);
assert.equal((await health.json()).ok,true);
console.log('LIVE STEP api health 200');
console.log('LIVE STEP creating JakBox room');
const created=await withTimeout(fetch(base+'/api/rooms',{
 method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({gameId:'jak:bluff'})
}));
assert.equal(created.status,201,'Room creation must return HTTP 201');
const data=await created.json();
assert.match(data.code,/^[A-HJ-NP-Z2-9]{6}$/);
assert.ok(data.hostToken);
console.log('LIVE STEP room created: '+data.code);
function client(name,token,session){
 const url=origin+'/api/rooms/'+data.code+'/socket?name='+encodeURIComponent(name)+'&sessionId='+session+'&hostToken='+encodeURIComponent(token||'');
 const ws=new WebSocket(url),messages=[],waiters=[];
 ws.addEventListener('open',()=>console.log('LIVE WS '+name+' connected'));
 ws.addEventListener('close',e=>console.log('LIVE WS '+name+' closed '+e.code+' '+e.reason));
 ws.addEventListener('message',event=>{
  let payload;try{payload=JSON.parse(event.data)}catch{return;}
  messages.push(payload);
  if(payload.type!=='state')console.log('LIVE WS '+name+' message: '+JSON.stringify(payload).slice(0,200));
  else console.log('LIVE WS '+name+' state: players '+payload.players?.length+' game '+payload.match?.gameId+' phase '+payload.match?.phase);
  for(const waiter of [...waiters]){
   if(waiter.test(payload)){waiters.splice(waiters.indexOf(waiter),1);waiter.resolve(payload);}
  }
 });
 ws.addEventListener('error',err=>{for(const waiter of waiters)waiter.reject(Error('WebSocket error '+name));waiters.length=0;});
 const wait=(test,ms=timeout)=>{
  const existing=messages.findLast(test);
  if(existing)return Promise.resolve(existing);
  return withTimeout(new Promise((resolve,reject)=>waiters.push({test,resolve,reject})),ms);
 };
 return {ws,wait,send:msg=>ws.send(JSON.stringify(msg)),close:()=>ws.close()};
}
const host=client('Host',data.hostToken,'jak-live-host-001');
const guest=client('Guest','','jak-live-guest-002');
try{
 console.log('LIVE STEP waiting for 2 player WebSockets');
 await Promise.all([
  host.wait(d=>d.type==='state'&&d.players.length===2),
  guest.wait(d=>d.type==='state'&&d.players.length===2)
 ]);
 console.log('LIVE STEP sending ready');
 host.send({type:'ready',ready:true});guest.send({type:'ready',ready:true});
 await host.wait(d=>d.type==='state'&&d.players.length===2&&d.players.every(p=>p.ready));
 console.log('LIVE STEP starting match');
 host.send({type:'start_match'});
 const game=await host.wait(d=>d.type==='state'&&d.match?.phase==='lie'&&d.match.gameId==='jak:bluff');
 assert.equal(game.match.ids.length,2);
 console.log('LIVE STEP submitting lies');
 host.send({type:'game_action',action:{type:'write',text:'A wild fake answer'}});
 guest.send({type:'game_action',action:{type:'write',text:'An unlikely answer'}});
 const voting=await host.wait(d=>d.type==='state'&&d.match?.phase==='vote');
 assert.equal(voting.match.options.length,3);
 assert.ok(voting.match.options.every(o=>!Object.hasOwn(o,'kind')&&!Object.hasOwn(o,'author')));
 assert.equal(Object.hasOwn(voting.match,'truth'),false);
 const gv=await guest.wait(d=>d.type==='state'&&d.match?.phase==='vote');
 const hostPick=voting.match.options.find(o=>o.id!==voting.match.blockedOptionId).id;
 const guestPick=gv.match.options.find(o=>o.id!==gv.match.blockedOptionId).id;
 console.log('LIVE STEP voting');
 host.send({type:'game_action',action:{type:'vote',choice:hostPick}});
 guest.send({type:'game_action',action:{type:'vote',choice:guestPick}});
 const result=await host.wait(d=>d.type==='state'&&d.match?.phase==='result');
 assert.equal(result.match.results.length,3);
 console.log('LIVE STEP next round');
 host.send({type:'next_round'});
 const next=await guest.wait(d=>d.type==='state'&&d.match?.phase==='lie'&&d.match.round===2);
 assert.equal(next.match.round,2);
 console.log('PASS LIVE: Two player WebSocket room, ready, host start, anonymous bluff submission, voting, scoring, new round');
}finally{
 host.close();guest.close();
}

// Keep smoke clients in a disposable private room. They must never enter the
// public matchmaking queue or share any player-supplied images.
async function verifyPocket(site) {
  const { on } = await import('node:events');
  const page = await withTimeout(fetch(site + '/pocket-pals/', {headers:{'cache-control':'no-cache'}}), 20000);
  assert.equal(page.status, 200, 'Custom-domain Pocket Ops page must load');
  const html = await page.text();
  assert.match(html, /<title>Pocket Ops/);
  assert.ok(html.includes('data-act="quick"') && (html.includes('/api/pocket/') || html.includes('src="app.js"')));
  console.log('LIVE OK ' + site + '/pocket-pals/');

  const sockets = [];
  function enter(action, name, kit) {
    const ws = new WebSocket(site.replace(/^http/, 'ws') + '/api/pocket/' + action);
    sockets.push(ws);
    ws.addEventListener('error',e=>console.log('Pocket Ops transport',name,e.message,e.error?.message));
    ws.addEventListener('open',()=>console.log('Pocket Ops socket open',name));
    ws.addEventListener('close',e=>console.log('Pocket Ops socket closed',name,e.code,e.reason));
    const events = on(ws, 'message', { close:['close','error'] });
    const send = data => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); };
    ws.addEventListener('open', () => send({type:'hello', profile:{name,hero:kit,kit}, opts:{map:0,mode:0,level:1}}));
    async function read(test) {
      for (;;) {
        const { value, done } = await events.next();
        assert.ok(!done, name + ' lost its Pocket Ops connection');
        const msg = JSON.parse(value[0].data);
        assert.notEqual(msg.type, 'error', msg.message);
        if (test(msg)) return msg;
      }
    }
    return { send, wait:test => withTimeout(read(test)) };
  }

  let controls;
  try {
    const a = enter('host', 'Ops A', 0);
    const lobby = await a.wait(m => m.type === 'lobby');
    assert.ok(lobby.host && !lobby.quick);
    assert.match(lobby.code, /^[A-HJ-NP-Z2-9]{6}$/);
    const b = enter('join/' + lobby.code, 'Ops B', 2);
    const ready = m => m.type === 'lobby' && m.players.length === 2;
    const [first, second] = await Promise.all([a.wait(ready), b.wait(ready)]);
    assert.ok(!second.host && second.code === first.code);
    assert.deepEqual(first.players, second.players);
    a.send({type:'start'});
    const start = m => m.type === 'start';
    const [left, right] = await Promise.all([a.wait(start), b.wait(start)]);
    assert.notEqual(left.slot, right.slot);
    assert.equal(left.snap.players.filter(p => p.bot).length, 4);
    assert.equal(right.snap.players[right.slot].kit, 2);
    assert.deepEqual(left.snap, right.snap);

    const before = right.snap.players[right.slot].x;
    controls = setInterval(() => b.send({type:'input', x:-1, y:0, a:null, fire:false, skill:false}), 50);
    const seen = await a.wait(m => m.type === 'state' && m.snap.players[right.slot].x < before - 20);
    const moved = await b.wait(m => m.type === 'state' && m.snap.t === seen.snap.t);
    assert.deepEqual(seen.snap, moved.snap);
    clearInterval(controls);
    a.send({type:'input',gear:true,gearIndex:2});
    const reveal = await b.wait(m=>m.type==='state' && m.snap.recon[0]>0 && m.snap.players[left.slot].gear===2);
    assert.equal(reveal.snap.players[left.slot].gearCd>0,true);
    const unit = reveal.snap.players[left.slot].unit;
    a.send({type:'input',switch:true});
    const change=await b.wait(m=>m.type==='state' && m.snap.players[left.slot].unit!==unit);
    assert.equal(change.snap.players[left.slot].name,'Ops A');
    console.log('PASS LIVE: Pocket Ops private room, two WebSockets, four bots, synchronized movement, recon and squad swap');
  } finally {
    clearInterval(controls);
    for (const ws of sockets) ws.close();
  }
}
// Check the deployed revision before starting either private room. A successful
// upload can precede the edge rollout. Do not accept a previous build as a pass.
if (process.env.GITHUB_SHA) {
  const until = Date.now()+65000;
  const stamp = '<meta name="pocket-build" content="'+process.env.GITHUB_SHA+'">';
  for (;;) {
    const res=await withTimeout(fetch('https://games.bchance.co/pocket-pals/',{headers:{'cache-control':'no-cache'}}),12000);
    assert.equal(res.status,200);
    if ((await res.text()).includes(stamp)) break;
    assert.ok(Date.now()<until,'Expected Pocket Ops revision did not reach the custom domain');
    console.log('Waiting for Pocket Ops to reach the live domain');
    await new Promise(resolve=>setTimeout(resolve,3000));
  }
}
const production = await Promise.allSettled([verifyPocket('https://games.bchance.co'),import('./pocket-live-browser.mjs')]);
for(const result of production) if(result.status==='rejected')console.error(result.reason);
assert.ok(production.every(result=>result.status==='fulfilled'),'Live Pocket Ops verification failed');

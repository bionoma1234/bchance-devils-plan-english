import assert from 'node:assert/strict';

const wait=async (predicate,detail,limit=14000)=>{
  const until=Date.now()+limit;
  while(!predicate()){
    if(Date.now()>until)throw Error('Recovery timeout '+detail);
    await new Promise(r=>setTimeout(r,60));
  }
};
export const leader=players=>players.find(p=>p.state.isHost);
const live=p=>p.page.locator('#net.connected,#network.connected').waitFor();
export async function reloadSeat(p){
  const old=p.state;
  await p.page.reload({waitUntil:'domcontentloaded'});
  await live(p);
  await wait(()=>p.state!==old,'refresh');
  assert.deepEqual(p.state.match,old.match,'Refresh changed personal view');
  assert.equal(p.state.isHost,old.isHost,'Refresh changed host');
}
async function toggle(p,hidden){
  await p.page.evaluate(value=>{
    Object.defineProperty(document,'hidden',{configurable:true,value});
    Object.defineProperty(document,'visibilityState',{configurable:true,value:value?'hidden':'visible'});
    document.dispatchEvent(new Event('visibilitychange'));
  },hidden);
}
async function back(p,url){
  await p.page.goto(url,{waitUntil:'domcontentloaded'});
  await live(p);
}
export async function recover(players){
  const n=players.length,host=players[0],guest=players[1]||host;
  await wait(()=>players.every(p=>p.state?.match),'initial personalized views');
  await Promise.all(players.map(live));
  const game=host.state.match.gameId;
  const snapshots=players.map(p=>p.state.match);
  const full=()=>players.every(p=>p.state.players.length===n && p.state.players.filter(q=>q.host).length===1);
  function verify(){
    players.forEach((p,i)=>{
      assert.deepEqual(p.state.match,snapshots[i],'Seat '+i+' lost state during recovery');
      assert.equal(new Set(p.state.players.map(q=>q.id)).size,n);
    });
  }
  await reloadSeat(host);
  await wait(full,'host refresh');
  await guest.page.context().setOffline(true);
  await guest.page.evaluate(()=>window.dispatchEvent(new Event('offline')));
  await guest.page.locator('#net,#network').filter({hasText:'Offline'}).waitFor();
  if(n>1)await wait(()=>host.state.players.length===n-1,'guest disconnected');
  const old=guest.state;
  await guest.page.context().setOffline(false);
  await guest.page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await live(guest);
  await wait(()=>old!==guest.state && full(),'back online');
  verify();
  // Mobile lifecycle simulation, plus a real WebSocket interruption without offline events.
  for(const p of new Set([host,guest])){
    const previous=p.state;
    await toggle(p,true);
    await p.page.waitForTimeout(250);
    await toggle(p,false);
    await live(p);
    await wait(()=>p.state!==previous && full(),'foreground sync');
  }
  const lost=guest.state;
  await guest.page.evaluate(()=>window.testSocket.close(4100,'QA transport drop'));
  try{await wait(()=>guest.state!==lost && full(),'automatic retry');}
  finally {
    for(const p of [host,guest])console.log('TRACE',JSON.stringify([p.state.players.length,p.state.players.filter(q=>q.host).length,p===guest&&p.state!==lost,await p.page.evaluate(()=>[document.querySelector('#net,#network').textContent,navigator.onLine,window.events,window.testSocket.readyState])]));
  }
  await live(guest);
  verify();
  if(n>1){
    const url=host.page.url();
    await host.page.goto('about:blank');
    const others=players.slice(1);
    await wait(()=>others.every(p=>p.state.players.length===n-1&&!p.state.players.some(q=>q.host)),'grace');
    await wait(()=>others.filter(p=>p.state.isHost).length===1,'promotion',23000);
    const next=leader(others);
    await back(host,url);
    await wait(()=>full()&&!host.state.isHost,'former host rejoined');
    assert.equal(leader(players),next);
    verify();
    await reloadSeat(next);
    await wait(full,'successor refreshed');
    verify();
  }
  console.log('RECOVERED',game,n,'refresh, offline/online, mobile lifecycle, socket retry, private snapshots',n>1?'and host handoff':'solo');
}
export async function installDrop(page){
  await page.addInitScript(()=>{
    window.events=[];
    for(const e of ['online','offline','visibilitychange'])window.addEventListener(e,()=>events.push(e+Math.round(performance.now())));
    window.WebSocket=class extends WebSocket {
      constructor(...args){super(...args);window.testSocket=this;const seq=events.length;
        events.push('start'+seq+' at '+Math.round(performance.now()));
        this.addEventListener('open',()=>events.push('open'+seq+' at '+Math.round(performance.now())));
        this.addEventListener('close',e=>events.push('close'+seq+'='+e.code+' at '+Math.round(performance.now())));}
    };
  });
}

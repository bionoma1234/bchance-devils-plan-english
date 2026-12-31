// An opt-in phone test using normal private rooms. No admin endpoints or bots
// in other players' rooms. Only a redacted report is offered for copying.
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const platform=/iPhone|iPod/.test(navigator.userAgent)?'iPhone':/Android/.test(navigator.userAgent)?'Android':'Other browser';
$('platform').textContent=platform;
const firstStep=new URLSearchParams(location.search).get('network')==='1'?2:0;
if(firstStep){
  $('guide').textContent='Test Wi-Fi to cellular and back across 11 games. Start on Wi-Fi, with cellular data available. Wait for each prompt before changing networks.';
  $('run').textContent='Start network test';
  $('short').textContent='Run all four steps →';
  $('short').href='./';
}
const games=[
  ['jak:clash','Prompt Clash',3],['jak:bluff','Truth Trap',2],
  ['jak:draw','Sketch Bluff',3],['jak:split','Split Vote',3],
  ['jak:tee','Shirt Showdown',3],['jak:faker','Fake Out',3],
  ['heavy','Heavy 13',2],['roulette','Russian Roulette',6],
  ['poker','Memory Poker',2],['square','Square Count',2],['cube','Count the Cubes',2]
].map(([id,name,count])=>{
  const li=document.createElement('li'),label=document.createElement('span'),value=document.createElement('span');
  li.className='row';label.textContent=name;value.textContent='Waiting';
  li.append(label,value);$('rooms').append(li);
  return {id,name,count,people:[],show(text,kind=''){value.textContent=text;li.className='row '+kind;}};
});
const steps=[
  ['Switch apps','Open another app for at least 5 seconds. Return to this tab, then confirm.','I switched apps',5000],
  ['Lock your screen','Lock this phone for at least 10 seconds. Unlock it and return to this tab.','I unlocked the phone',10000],
  ['Switch to cellular','Turn Wi-Fi off. Wait for the cellular indicator, then come back to this tab.','I’m on cellular',0],
  ['Return to Wi-Fi','Turn Wi-Fi back on and wait for it to connect. Return to this tab.','I’m back on Wi-Fi',0]
];
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let stage=-1,record=[],busy=false,ready=false,hiddenAt=0,hiddenMs=0,initialRoute=null,cellRoute=null,expiry,interrupted=false;
function signal(text,warn=false){$('signal').textContent=text;$('signal').dataset.warn=String(warn);}
function screen(step,title,guide,button){
  $('step').textContent=step;$('title').textContent=title;$('guide').textContent=guide;
  $('run').textContent=button;$('run').disabled=false;
}
async function wait(fn,label,limit=14000){
  const end=Date.now()+limit;
  while(!fn()){
    if(Date.now()>end)throw Error(label);
    await sleep(80);
  }
}
async function request(path,options={}){
  const guard=new AbortController(),timer=setTimeout(()=>guard.abort(),10000);
  try{
    const response=await fetch(path,{...options,signal:guard.signal,cache:'no-store'});
    if(!response.ok)throw Error('Unavailable');
    return await response.json();
  }finally{clearTimeout(timer);}
}
// A cached route can outlive a network switch. Sample new connections
// until we have two consistent observations, or label it inconclusive.
function sampleRoute(){
  return new Promise(resolve=>{
    const url=new URL('/api/phone-check/network',location.href);
    url.protocol=location.protocol==='https:'?'wss:':'ws:';
    let ws,done=false;
    function end(network){
      if(done)return;
      done=true;
      clearTimeout(timer);
      resolve(Number.isSafeInteger(network)&&network>0?network:null);
      try{ws?.close();}catch{}
    }
    const timer=setTimeout(()=>end(null),1800);
    try{
      ws=new WebSocket(url.href);
      ws.onmessage=e=>{try{end(JSON.parse(e.data).network);}catch{end(null);}};
      ws.onerror=ws.onclose=()=>end(null);
    }catch{end(null);}
  });
}
async function route(previous=null,target=null){
  let last=null,other=null;
  const start=Date.now();
  for(const delay of [0,250,550,950,1400,1700]){
    if(Date.now()-start>5500)break;
    if(delay)await sleep(delay);
    const current=await sampleRoute();
    if(current && current===last && current!==previous){
      if(!target || target===current)return current;
      other=current;
    }
    last=current;
  }
  return other;
}
function routeEvidence(i,current){
  if(i===2 && initialRoute && current && current!==initialRoute)return 'provider changed';
  if(i===3 && current && cellRoute && current!==cellRoute){
    return current===initialRoute?'original provider restored':'different provider, original unverified';
  }
  return 'provider change unverified';
}
function seat(room,token=''){
  const p={id:crypto.randomUUID(),net:document.createElement('span')};
  room.people.push(p);
  p.connection=window.connectRoom({
    state:p,code:room.code,nick:'Test '+room.people.length,token,net:p.net,
    flash:()=>{p.error=true;},
    receive(data){p.data=data;p.onFrame?.(data);}
  });
  return p;
}
const live=p=>p.net.classList.contains('connected')&&p.socket?.readyState===WebSocket.OPEN;
function close(room){
  for(const p of room.people){
    p.onFrame=null;
    p.connection?.stop();
    const key='room:'+room.code+':'+p.id;
    sessionStorage.removeItem(key);sessionStorage.removeItem(key+':draft');
  }
  room.people=[];
}
async function batch(rooms,fn){
  const results=await Promise.allSettled(rooms.map(fn));
  const failure=results.find(r=>r.status==='rejected');
  if(failure)throw failure.reason;
}
async function prepare(room){
  close(room);
  room.show('Joining…');
  const created=await request('/api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({gameId:room.id})});
  room.code=created.code;
  const host=seat(room,created.hostToken);
  await wait(()=>live(host)&&host.data.isHost,'Host unavailable');
  for(let i=1;i<room.count;i++)seat(room);
  await wait(()=>room.people.every(live)&&host.data.players.length===room.count,'Joining timed out');
  await batch(room.people,p=>wait(()=>live(p)&&p.connection.send({type:'ready',ready:true}),'Ready unavailable'));
  await wait(()=>host.data.players.length===room.count&&host.data.players.every(p=>p.ready),'Ready timed out');
  room.show('Ready');
}
function playing(m){return m && !['complete','result','waiting'].includes(m.phase);}
async function begin(room){
  const host=room.people.find(p=>p.data.isHost);
  if(!host)throw Error('Missing host');
  await wait(()=>live(host),'Host reconnecting');
  const before=host.data.match;
  if(!before)host.connection.send({type:'start_match'});
  else if(before.phase==='result')host.connection.send({type:'next_round'});
  await wait(()=>room.people.every(p=>playing(p.data.match)),'Start timed out');
  // Two independent private connections remain for each game. Extra seats
  // only fill the initial roster, including the six required for Roulette.
  for(const p of room.people.splice(2)){
    p.connection.stop();
    sessionStorage.removeItem('room:'+room.code+':'+p.id);
  }
  await wait(()=>room.people.every(p=>p.data.players.length===2),'Roster timed out');
  if(before)return;
  const m=host.data.match;
  let action;
  if(room.id==='heavy')action={type:'choose',card:3,chip:'red'};
  if(room.id==='cube'||room.id==='square')action={type:'answer',guess:1};
  if(room.id==='jak:bluff'||room.id==='jak:clash'&&m.contestants.includes(host.id))action={type:'write',text:'Cobalt balloons'};
  if(room.id==='jak:tee')action={type:'art',strokes:[[[50,50],[550,650],[900,200]]]};
  if(room.id==='jak:faker'){
    const answer={hands:true,number:5,point:m.ids[1],face:m.faceOptions?.[0],text:'Blue'}[m.category];
    action={type:'respond',answer};
  }
  if(action){
    host.connection.send({type:'game_action',action});
    await wait(()=>{const v=host.data.match;return v.mySubmitted||v.myChoice||v.myAnswer!=null;},'Move not accepted');
  }
}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function assertion(ok,label){if(!ok)throw Error(label);}
function snapshot(room){
  const [a,b]=room.people,m=a.data.match,n=b.data.match;
  assertion(m.id===n.id&&m.gameId===room.id&&n.gameId===room.id,'Match changed');
  assertion(a.data.isHost!==b.data.isHost,'Host mismatch');
  for(const p of room.people){
    const v=p.data.match;
    assertion(live(p)&&!p.error,'Disconnected');
    assertion(v.ids.includes(p.id)&&(v.you||v.me)===p.id&&v.phase!=='waiting','Seat mismatch');
    assertion(v.ids.length===room.count&&new Set(v.ids).size===room.count,'Duplicate seat');
    assertion(!v.chambers||v.phase==='complete','Exposed chambers');
    if(v.phase==='act'&&v.isFaker)assertion(v.prompt===null,'Exposed task');
    if(v.phase==='pick')assertion(!v.board,'Exposed board');
    if(v.phase==='choose')assertion(!v.choices,'Exposed choices');
    if(room.id==='jak:draw'&&v.artist!==p.id&&playing(v))assertion(!v.prompt,'Exposed prompt');
  }
  for(const k of ['ids','round','phase','points','deadline','moveIndex','taskNumber'])assertion(same(m[k],n[k]),'Players out of sync');
  return [m,n];
}
function validate(room,prior){
  const now=snapshot(room);
  let moved=false;
  for(let i=0;i<2;i++){
    const m=now[i],old=prior[i];
    assertion(m.id===old.id&&same(m.ids,old.ids),'Match reset');
    assertion(m.round>=old.round,'Round rolled back');
    if(m.round===old.round&&m.phase===old.phase&&m.taskNumber===old.taskNumber&&m.moveIndex===old.moveIndex&&m.currentId===old.currentId){
      for(const k of ['points','myAnswer','myChoice','mySubmitted','privateNotes','isFaker','prompt','board','myCards','myChips','deadline','credits','myVote']){
        assertion(same(m[k],old[k]),'Changed '+k);
      }
    }else moved=true;
  }
  return moved;
}
// Track the exact request sent after the tap. A delayed reply from before
// confirmation cannot satisfy it. Reissue immediately on a new socket.
function confirmSeat(p){
  return new Promise((resolve,reject)=>{
    let requestedOn,token;
    const timer=setTimeout(()=>{p.onFrame=null;reject(Error('No fresh reply'));},15000);
    p.onFrame=data=>{
      if(token && requestedOn===p.socket && data?.syncId===token){
        clearTimeout(timer);
        p.onFrame=null;
        resolve();
      }else if(!token || requestedOn!==p.socket){
        requestedOn=p.socket;
        token=p.connection.sync();
      }
    };
    p.onFrame();
  });
}
async function confirmSnapshot(room){
  const t=performance.now();
  await Promise.all(room.people.map(confirmSeat));
  return Math.round(performance.now()-t);
}
async function arm(){
  const [title,guide,button,minimum]=steps[stage];
  await batch(games,async room=>{
    const v=room.people[0].data.match;
    if(v?.phase==='complete')await prepare(room);
    await begin(room);
    await confirmSnapshot(room);
    room.prior=snapshot(room);
    room.paths=room.people.map(p=>p.socket);
    room.show('In game');
  });
  hiddenMs=0;hiddenAt=0;ready=true;
  screen('STEP '+(stage-firstStep+1)+' OF '+(steps.length-firstStep),title,guide,button);
  $('run').disabled=minimum>0;
  signal(minimum?'Waiting for you to leave the browser…':'Confirm the network on your phone first.');
  $('finish').hidden=false;
}
function activity(){
  if(!ready)return;
  if(document.hidden){hiddenAt=Date.now();return;}
  if(!hiddenAt)return;
  hiddenMs=Math.max(hiddenMs,Date.now()-hiddenAt);
  hiddenAt=0;
  const need=steps[stage][3];
  $('run').disabled=hiddenMs<need;
  signal('Page hidden for '+(hiddenMs/1000).toFixed(1)+' s.'+(hiddenMs<need?' Please repeat for longer.':''),hiddenMs<need);
}
document.addEventListener('visibilitychange',activity);
function summary(){
  return record.map(x=>x.name+' · '+x.ok+'/11 synced · '+x.evidence).join('\n');
}
function finish(){
  if(busy)return;
  ready=false;clearTimeout(expiry);
  for(const room of games)close(room);
  $('finish').hidden=true;$('report').hidden=false;
  const clean=record.length===steps.length-firstStep&&record.every(r=>r.ok===11);
  const routeSeen=clean&&record.at(-1).evidence==='original provider restored'&&record.at(-2).evidence==='provider changed';
  screen('SESSION CLOSED',clean?(record.length*11)+' room checks synced':'Partial report',
    'This records game recovery. Physical actions are confirmed by the tester. Copy the report to share it.','Run again');
  signal(clean?(routeSeen?'Provider changes observed in both directions.':'One or both network changes could not be independently verified.'):'Review incomplete steps or failures below.',!routeSeen);
  $('short').hidden=false;
  $('text').value=['BChance phone check v2 · '+new Date().toISOString(),platform+' (browser identification only)',
    'Tester-confirmed actions. Provider changes alone cannot identify the radio. Times measure fresh replies after confirmation. Reconnected means at least one test seat replaced its socket.',
    ...record.map(x=>[x.name+' · '+x.ok+'/11 · '+x.evidence,...x.rows].join('\n')),
    interrupted?'Session interrupted.':''].filter(Boolean).join('\n');
  sessionStorage.removeItem('phone-check.running');
}
function timeout(){
  if(busy){expiry=setTimeout(timeout,2000);return;}
  interrupted=true;finish();
}
async function run(){
  if(busy)return;
  busy=true;ready=false;$('run').disabled=true;$('finish').hidden=true;
  try{
    if(stage<0||!$('report').hidden){
      $('short').hidden=true;stage=firstStep;record=[];interrupted=false;$('copy').textContent='Copy report';$('report').hidden=true;$('checks').textContent='';
      sessionStorage.setItem('phone-check.running','1');
      signal('Preparing the private rooms…');
      $('run').textContent='Connecting…';
      expiry=setTimeout(timeout,10*60*1000);
      cellRoute=null;
      const baseline=route();
      for(let i=0;i<games.length;i+=3)await batch(games.slice(i,i+3),prepare);
      initialRoute=await baseline;
    }else{
      $('run').textContent='Checking…';signal('Waiting for fresh game data…');
      const routeCheck=stage===2?route(initialRoute):stage===3?route(cellRoute,initialRoute):null;
      const rows=await Promise.all(games.map(async room=>{
        try{
          const ms=await confirmSnapshot(room);
          const advanced=validate(room,room.prior);
          const result=(advanced?'Advanced':'Synced')+' · '+ms+' ms';
          const rejoined=room.people.some((p,i)=>p.socket!==room.paths[i]);
          room.show(result,'good');
          return {ok:true,line:room.name+' · '+result+(rejoined?' · reconnected':'')};
        }catch(e){
          const issue=e.message.slice(0,44);
          room.show(issue,'bad');return {ok:false,line:room.name+' · '+issue};
        }
      }));
      if(stage>=2)signal('Double-checking the network provider…');
      const current=await routeCheck;
      const evidence=stage<2?'hidden '+(hiddenMs/1000).toFixed(1)+' s':
        routeEvidence(stage,current);
      if(stage===2)cellRoute=current;
      const ok=rows.filter(x=>x.ok).length;
      record.push({name:steps[stage][0],ok,evidence,rows:rows.map(r=>r.line)});
      $('checks').textContent=summary();
      if(++stage===steps.length||ok<11){busy=false;finish();return;}
      signal('Preparing the next check…');
    }
    await arm();
  }catch{
    busy=false;interrupted=true;finish();
    signal('Could not prepare all 11 rooms. Check your connection and retry.',true);
  }finally{busy=false;}
}
$('run').onclick=run;$('finish').onclick=finish;
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('text').value);$('copy').textContent='Copied';}
  catch{$('text').select();$('copy').textContent='Select Copy from the menu';}
};
if(sessionStorage.getItem('phone-check.running'))signal('The previous page was unloaded. That run is incomplete. Start again on Wi-Fi.',true);
})();

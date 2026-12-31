// Exercise actual room alarms and a half-open mobile host with no application traffic.
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
const origin='https://games.bchance.co';
const room=await fetch(origin+'/api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({gameId:'heavy'})});
assert.equal(room.status,201);
const {code,hostToken}=await room.json();
const seat=name=>({name,sessionId:crypto.randomUUID(),resume:crypto.randomUUID()});
const host=seat('Quiet'),guest=seat('Active');
async function wait(test,label,ms=10000){
  const end=Date.now()+ms;
  while(!test()){
    if(Date.now()>end)throw Error('Timeout '+label);
    await sleep(100);
  }
}
async function connect(person){
  const params=new URLSearchParams({name:person.name,sessionId:person.sessionId,resume:person.resume,hostToken:person===host?hostToken:''});
  const ws=new WebSocket('wss://games.bchance.co/api/rooms/'+code+'/socket?'+params);
  person.ws=ws;
  person.state=null;
  person.send=data=>ws.send(JSON.stringify(data));
  ws.onmessage=e=>{
    const msg=JSON.parse(e.data);
    if(msg.type==='state')person.state=msg;
    if(msg.type==='error')throw Error(msg.message);
  };
  ws.onclose=e=>person.closeCode=e.code;
  await wait(()=>person.state,'join');
}
let timer;
try{
  await connect(host);
  await connect(guest);
  timer=setInterval(()=>guest.send({type:'ping'}),8000);
  for(const p of [host,guest])p.send({type:'ready',ready:true});
  await wait(()=>host.state.players.length===2&&host.state.players.every(p=>p.ready),'ready');
  host.send({type:'start_match'});
  await wait(()=>guest.state.match?.phase==='choose','start');
  const matchId=guest.state.match.id;
  guest.send({type:'game_action',action:{type:'choose',card:6,chip:'rainbow'}});
  await wait(()=>guest.state.match?.myChoice,'private choice');
  assert.equal(guest.state.match.choices,undefined);
  await wait(()=>guest.state.match.phase==='place','game alarm with silent host',50000);
  assert.equal(guest.state.match.currentId,guest.sessionId);
  guest.send({type:'game_action',action:{type:'place',color:'blue'}});
  await wait(()=>guest.state.isHost,'silent host replacement',35000);
  assert.equal(host.closeCode,4003);
  assert.equal(guest.state.players.length,1);
  await connect(host);
  assert.equal(host.state.isHost,false);
  assert.equal(host.state.match.id,matchId);
  assert.equal(host.state.match.currentId,host.sessionId);
  const chip=host.state.match.myChoice.chip;
  host.send({type:'game_action',action:{type:'place',color:chip==='rainbow'?'green':chip}});
  await wait(()=>guest.state.match.phase==='result','result');
  assert.deepEqual(Object.values(guest.state.match.points),[0,0]);
  guest.send({type:'next_round'});
  await wait(()=>host.state.match.round===2&&guest.state.match.round===2,'replacement control');
  console.log('PASS LIVE Heavy 13 two seats, silent WebSocket, server timeout, promotion, former host returns, results and next round');
}finally{
  clearInterval(timer);
  for(const p of [host,guest])p.ws?.close();
}

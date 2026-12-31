import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {webcrypto as crypto} from 'node:crypto';

// Control wall time and transport independently. The radio may die even
// when the document stays visible and the browser reports OPEN and online.
const window=new EventTarget(),document=new EventTarget(),connection=new EventTarget();
const navigator={onLine:true,connection};
const items=new Map();
const sessionStorage={
  setItem:(k,v)=>items.set(k,v),getItem:k=>items.get(k)??null,removeItem:k=>items.delete(k)
};
document.hidden=false;
document.querySelector=document.getElementById=()=>null;
let now=100000,next=1;
const timers=new Map();
function schedule(fn,ms,repeat=false){
  const id=next++;
  timers.set(id,{fn,at:now+ms,repeat,ms});
  return id;
}
function tick(ms){
  const end=now+ms;
  for(;;){
    const [id,t]=[...timers].sort((a,b)=>a[1].at-b[1].at)[0]||[];
    if(!t||t.at>end)break;
    now=t.at;
    if(t.repeat)t.at+=t.ms;
    else timers.delete(id);
    t.fn();
  }
  now=end;
}
const sockets=[];
class WS{
  static OPEN=1;
  readyState=1;
  sent=[];
  constructor(url){this.url=url;sockets.push(this);}
  send(msg){this.sent.push(JSON.parse(msg));}
  update(data={}){this.onmessage({data:JSON.stringify({type:'state',players:[],isHost:true,match:{id:'match',round:1,phase:'write',deadline:160000},...data})});}
  close(){this.readyState=3;this.onclose?.({code:1000});}
}
const state={id:crypto.randomUUID()},net={setAttribute(){},classList:{toggle(){}}};
const messages=[];
vm.runInNewContext(readFileSync('public/room-connection.js','utf8'),{
  window,document,navigator,sessionStorage,WebSocket:WS,URL,URLSearchParams,crypto,AbortController,
  location:{href:'https://example.org/jakbox/room/?code=ABCDEF',protocol:'https:'},
  Date:{now:()=>now},setTimeout:schedule,setInterval:(fn,ms)=>schedule(fn,ms,true),
  clearInterval:id=>timers.delete(id),clearTimeout:id=>timers.delete(id),console
});
const api=window.connectRoom({state,net,nick:'Guest',code:'ABCDEF',token:'',flash:()=>{},receive(d){messages.push(d);state.data=d;}});
const emit=(target,name)=>target.dispatchEvent(new Event(name));
const first=sockets[0];
first.update();
document.hidden=true;emit(document,'visibilitychange');
tick(80000);
assert.equal(first.sent.length,0);
document.hidden=false;emit(document,'visibilitychange');
assert.equal(first.sent.at(-1).type,'sync');
const token=first.sent.at(-1).syncId;
assert.equal(api.send({type:'next_round'}),false);
first.update({syncId:token-1});first.update();
assert.equal(messages.length,1,'Stale frames must not replace the editor');
first.update({syncId:token});
assert.equal(messages.length,2);
assert.equal(sockets.length,1,'A healthy socket should survive an app switch');
emit(connection,'change');tick(100);emit(connection,'change');tick(300);
assert.equal(first.sent.length,2);
tick(920);
assert.equal(sockets.length,1,'Do not churn a socket before the one-second minimum');
tick(40);
assert.equal(sockets.length,2,'An OPEN socket that lost its route must be replaced');
const second=sockets[1];
assert.equal(first.url,second.url);
second.update();
assert.equal(second.sent.length,0,'No automatic replay of unconfirmed input');
emit(document,'freeze');
assert.equal(second.readyState,3);
emit(document,'resume');
sockets[2].update();
navigator.onLine=false;emit(window,'offline');tick(5500);
assert.equal(sockets.length,3);
navigator.onLine=true;emit(window,'online');emit(window,'online');
assert.equal(sockets.length,4);
sockets[3].update();
api.send({type:'game_action',action:{type:'write',text:'test'}});
tick(1250);
assert.deepEqual(sockets[3].sent.map(x=>x.type),['game_action','sync']);
sockets[3].update({syncId:sockets[3].sent.at(-1).syncId});
// A control panel overlap may only emit blur/focus.
emit(window,'blur');tick(1350);emit(window,'focus');
assert.equal(sockets[3].sent.length,3);
const probe=sockets[3].sent.at(-1).syncId;
tick(850);sockets[3].update({syncId:probe});
assert.equal(api.sync(),probe+1);
tick(1900);
assert.equal(sockets.length,4,'Allow more time for replies on slow routes');
sockets[3].update({syncId:probe+1});
api.stop();
emit(window,'online');emit(document,'resume');tick(60000);
assert.equal(sockets.length,4);
assert.equal(timers.size,0);
console.log('PASS: background pause, stale frames, open but silent routes, freeze/resume, offline/online and cleanup');

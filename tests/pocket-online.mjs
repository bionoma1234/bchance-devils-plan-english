// Simulated time + in-process sockets exercise both sides of the Worker / DO
// split. Keep production simulation, admission, message handling and timers.
import assert from 'node:assert/strict';
import { routePocket, attachPocket } from '../src/pocket.js';

let now = 100000;
const timers = new Set(), objects = new Map();
Date.now = () => now;
globalThis.setInterval = (fn, ms) => {
  const t = {fn, ms, next:now + ms};
  timers.add(t);
  return t;
};
globalThis.clearInterval = t => timers.delete(t);
function advance(ms) {
  const end = now + ms;
  for (;;) {
    const next = [...timers].sort((a,b) => a.next - b.next)[0];
    if (!next || next.next > end) break;
    now = next.next;
    next.next += next.ms;
    next.fn();
  }
  now = end;
}

const HTTPResponse = Response;
globalThis.Response = class {
  constructor(body, opts) {
    return opts?.status === 101 ? opts : new HTTPResponse(body, opts);
  }
};
globalThis.WebSocketPair = class {
  constructor() {
    const handlers = {};
    const server = {
      accept() {},
      send(data) { client.latest = JSON.parse(data); },
      close() { client.closed = true; },
      addEventListener(k, fn) { handlers[k] = fn; },
    };
    const client = {
      send(msg) { handlers.message?.({data:JSON.stringify(msg)}); },
      close() { handlers.close?.(); },
    };
    return {0:client, 1:server};
  }
};
const env = {ROOMS:{getByName(id) {
  assert.ok(id.startsWith('pocket:'));
  if (!objects.has(id)) objects.set(id,{});
  return {fetch: async request => attachPocket(objects.get(id), new Request(request))};
}}};
const open = (action, headers = {Upgrade:'websocket'}) =>
  routePocket(new Request('https://games.bchance.co/api/pocket/' + action, {headers}), env);
async function enter(action, name, opts = {}) {
  const result = await open(action);
  assert.equal(result.status,101);
  const ws = result.webSocket;
  if (!ws.closed) ws.send({type:'hello',profile:{name,hero:3,kit:2},opts});
  return ws;
}
const move = {type:'input',x:2,y:0,a:null,fire:false,skill:false};

assert.equal((await open('host',{})).status,426);
assert.equal((await open('host',{Upgrade:'websocket',Origin:'https://example.org'})).status,403);
assert.equal((await open('quick?mode=3')).status,400);
assert.equal((await open('join/XXXXXX')).webSocket.latest.type,'error');
const silent = (await open('host')).webSocket;
advance(7000);
assert.ok(silent.closed);

const wall = {x:200,y:200,w:120,h:80};
const host = await enter('host','Mochi<>&',{map:3,mode:1,level:2,walls:[{...wall,image:'private'},null]});
const {code} = host.latest;
assert.match(code,/^[A-HJ-NP-Z2-9]{6}$/);
const join = 'join/'+code, guest = await enter(join,'Kiwi'), extra = await enter(join,'Miso');
assert.equal(host.latest.players[0].name,'Mochi');
assert.deepEqual(extra.latest.opts,{map:3,mode:1,level:2,walls:[wall]});
assert.equal(guest.latest.host,false);
guest.send({type:'start',host:true,slot:0});
assert.equal(host.latest.type,'lobby');
host.close();
assert.equal(guest.latest.host,true);
assert.equal(extra.latest.players.length,2);
guest.send({type:'start'});
assert.equal(guest.latest.type,'start');
assert.equal(extra.latest.slot,2);
assert.equal(guest.latest.snap.players.filter(p=>p.bot).length,4);
assert.equal((await enter(join,'Late')).latest.type,'error');
advance(3000);
assert.equal(extra.latest.type,'start');
extra.send({...move,slot:1,skill:true});
extra.send(move);
advance(200);
assert.equal(extra.latest.type,'state');
assert.deepEqual(guest.latest,extra.latest);
assert.ok(extra.latest.snap.players[2].x > 80);
assert.ok(extra.latest.snap.players[2].cd > 0);
assert.equal(extra.latest.snap.players[1].x,1120);
guest.close();
advance(100);
assert.ok(extra.latest.snap.players[1].bot);
extra.close();
assert.equal(timers.size,0);

const q = 'quick?map=1&mode=0';
const trio = await Promise.all([enter(q,'A'),enter(q,'B'),enter(q,'C')]);
trio[1].close();
assert.notEqual(trio[0].latest.slot % 2,trio[2].latest.slot % 2);
trio.forEach(s=>s.close());
assert.equal(timers.size,0);
const sockets = await Promise.all(Array.from({length:7},(_,i)=>enter(q,'Pal '+i,{level:2,map:0})));
const six = sockets.filter(s => s.latest.type === 'start');
assert.equal(six.length,6);
assert.equal(new Set(six.map(s=>s.latest.slot)).size,6);
assert.equal(six[0].latest.opts.map,1);
assert.ok(six[0].latest.snap.players.every(p=>!p.bot));
const waiting = sockets.find(s => s.latest.type === 'lobby');
const friend = await enter(q,'Bean');
const differentMode = await enter('quick?map=1&mode=1','Choco');
assert.equal(waiting.latest.players.length,2);
assert.equal(waiting.latest.code,friend.latest.code);
assert.equal(differentMode.latest.players.length,1);
assert.equal(friend.latest.opts.level,2);
friend.send({type:'start'});
assert.equal(friend.latest.type,'lobby');
differentMode.close();
six.forEach(s=>s.close());
advance(9000);
assert.equal(waiting.latest.seconds,1);
advance(1000);
assert.equal(waiting.latest.type,'start');
assert.equal(friend.latest.snap.players.filter(p=>p.bot).length,4);
friend.send({type:'input',text:'x'.repeat(600)});
assert.equal(friend.latest.type,'error');
assert.ok(friend.closed);
for (let n=0;n<95 && !waiting.closed;n++) {
  waiting.send({...move,x:0,fire:true});
  advance(1000);
}
assert.equal(waiting.latest.type,'state');
assert.ok([-1,0,1].includes(waiting.latest.snap.winner));
assert.ok(waiting.closed);
assert.equal(timers.size,0);
assert.ok([...objects.values()].every(o=>!o.pocket));
console.log('PASS: Pocket Pals room isolation, matchmaking, bot fill, inputs, host handover, match completion and cleanup.');

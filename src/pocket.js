// Pocket Ops uses short-lived rooms. All game state and sockets are kept together
// in a single GameRoom object per match. No photos, sessions or stats are stored.
import { cleanOptions, createGame, setPlayer, snapshot, step } from '../public/pocket-pals/sim.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BASE = 'https://room.internal/pocket/';
const NAMESPACE = 'pocket:v2:';
const WAIT = 10000, LOBBY_TTL = 5 * 60000, COUNTDOWN = 3000, TICK = 1000 / 30;
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => ALPHABET[b % 32]).join('');
const httpError = (status, text) => new Response(text, { status });
const upgrade = client => new Response(null, { status:101, webSocket:client });

function close(ws, message) {
  if (message) {
    try { ws.send(JSON.stringify({ type:'error', message })); } catch {}
  }
  try { ws.close(message ? 4001 : 1000, message || 'Round complete'); } catch {}
}

function reject(message) {
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  close(server, message);
  return upgrade(client);
}

// The queue only supplies a pointer. Never proxy game traffic through it. A full
// room returns 409 before the upgrade so the Worker can retry in a fresh room.
export async function routePocket(request, env) {
  const url = new URL(request.url), origin = request.headers.get('origin');
  const protocol = url.protocol === 'wss:' ? 'https:' : url.protocol === 'ws:' ? 'http:' : url.protocol;
  if (origin && origin !== protocol + '//' + url.host) return httpError(403, 'Same-origin connections only.');
  if (request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
    return httpError(426, 'WebSocket upgrade required.');
  }
  const path = url.pathname.slice('/api/pocket/'.length);
  const room = (id, action) => env.ROOMS.getByName(NAMESPACE + id).fetch(new Request(BASE + action, request));

  if (path === 'quick') {
    const map = url.searchParams.get('map') || '0', mode = url.searchParams.get('mode') || '0';
    if (!/^[0-3]$/.test(map) || !/^[01]$/.test(mode)) return httpError(400, 'Choose a valid map and mode.');
    const pool = env.ROOMS.getByName(NAMESPACE + 'pool:' + map + ':' + mode);
    let stale = '';
    for (let attempt = 0; attempt < 3; attempt++) {
      const code = await (await pool.fetch(BASE + 'queue?stale=' + stale)).text();
      const result = await room('quick:' + map + ':' + mode + ':' + code, 'quick/' + code + '/' + map + '/' + mode);
      if (result.status !== 409) return result;
      stale = code;
    }
    return reject('Busy right now. Please try again.');
  }
  if (path === 'host') {
    for (let attempt = 0; attempt < 3; attempt++) {
      const code = newCode();
      const result = await room('private:' + code, 'host/' + code);
      if (result.status !== 409) return result;
    }
    return reject('Could not make a room. Please try again.');
  }
  const join = /^join\/([A-HJ-NP-Z2-9]{6})$/i.exec(path);
  if (join) {
    const code = join[1].toUpperCase();
    return room('private:' + code, 'join/' + code);
  }
  return httpError(404, 'Unknown room.');
}

// Only the Worker can call these internal routes. No legacy six-letter room ID
// can collide with a prefixed Pocket Ops object name.
export function attachPocket(object, request) {
  const url = new URL(request.url);
  const [, , action, code, map, mode] = url.pathname.split('/');
  if (action === 'queue') {
    const now = Date.now();
    if (!object.pool || object.pool.expires <= now || object.pool.code === url.searchParams.get('stale')) {
      object.pool = { code:newCode(), expires:now + WAIT + 2000 };
    }
    return new Response(object.pool.code);
  }
  let room = object.pocket;
  if (action === 'join' && !room?.opts) return reject('Room not found. Check the code and try again.');
  if (room && (action === 'host' || room.game || !room.seats.includes(null))) {
    if (action === 'join') return reject(room.game ? 'This round has already started.' : 'Room full. All six spots are taken.');
    return httpError(409, 'Room unavailable.');
  }
  if (!room) {
    const queue = action === 'quick' ? { map:Number(map), mode:Number(mode) } : null;
    room = object.pocket = new Arena(code, queue, () => { object.pocket = null; });
  }
  return room.connect();
}

const index = (value, max, fallback = 0) => Number.isInteger(value) && value >= 0 && value <= max ? value : fallback;
function options(raw, queue) {
  // Pass only the four coordinates of each blocker. Camera imagery is local.
  const walls = Array.isArray(raw?.walls) ? raw.walls.slice(0,12)
    .filter(w => w && [w.x,w.y,w.w,w.h].every(Number.isFinite))
    .map(({x,y,w,h}) => ({x,y,w,h})) : [];
  return cleanOptions({
    map:queue?.map ?? index(raw?.map, 3), mode:queue?.mode ?? index(raw?.mode, 1),
    level:index(raw?.level, 2, 1), walls,
  });
}

function profile(raw) {
  const text = typeof raw?.name === 'string' ? raw.name : '';
  const name = Array.from(text.replace(/[<>&"'\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g,' ').trim()).slice(0,16).join('');
  const kit = index(raw?.kit,3);
  return { name:name || 'Agent', hero:index(raw?.hero,3), kit, gear:index(raw?.gear,3,kit) };
}

function input(raw, previous) {
  const axis = v => Number.isFinite(v) ? Math.max(-1, Math.min(1,v)) : 0;
  const x = axis(raw.x), y = axis(raw.y), size = Math.max(1, Math.hypot(x,y));
  // A release or movement packet may overtake a simulation tick. Preserve
  // the first throw's aim and equipment until that tick consumes the pulse.
  const aim = Number.isFinite(raw.a) ? raw.a % (2*Math.PI) : null;
  const gear = previous?.gear ? previous : raw.gear === true ? raw : null;
  return {
    x:x/size, y:y/size, a:previous?.gear ? previous.a : aim, aim,
    fire:raw.fire === true, skill:raw.skill === true || previous?.skill === true,
    reload:raw.reload === true || previous?.reload === true,
    switch:raw.switch === true || previous?.switch === true,
    gear:!!gear, gearIndex:index(gear?.gearIndex,3,null),
    distance:Number.isFinite(gear?.distance) ? Math.max(0, Math.min(410,gear.distance)) : null,
  };
}

class Arena {
  constructor(code, queue, release) {
    this.code = code;
    this.queue = queue;
    this.release = release;
    this.seats = Array(6).fill(null);
    this.inputs = Array(6).fill(null);
    this.expires = Date.now() + LOBBY_TTL;
    this.timer = setInterval(() => this.poll(), 1000);
  }

  connect() {
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    const now = Date.now(), id = this.seats.indexOf(null);
    const seat = this.seats[id] = { id, ws, joined:now, last:now, since:now, count:0 };
    ws.addEventListener('message', event => this.message(seat, event.data));
    ws.addEventListener('close', () => this.drop(seat));
    ws.addEventListener('error', () => this.drop(seat));
    return upgrade(client);
  }

  message(s, raw) {
    if (this.seats[s.id] !== s) return;
    const now = Date.now();
    if (now - s.since >= 1000) { s.since = now; s.count = 0; }
    if (typeof raw !== 'string' || raw.length > (s.profile ? 512 : 4096) || ++s.count > 90) {
      return this.drop(s, 'Too much data. Rejoin to play.');
    }
    let msg;
    try { msg = JSON.parse(raw); } catch { return this.drop(s, 'Invalid message.'); }
    if (!s.profile) {
      if (msg?.type !== 'hello') return this.drop(s, 'Please reconnect.');
      s.profile = profile(msg.profile);
      if (!this.opts) {
        this.opts = options(msg.opts, this.queue);
        if (this.queue) {
          // Anchor the countdown to the first ready player rather than the
          // upgrade request, which can precede the first message by seconds.
          this.deadline = now + WAIT;
          clearInterval(this.timer);
          this.timer = setInterval(() => this.poll(), 1000);
        }
        else this.host = s;
      }
      this.lobby();
      if (this.queue && this.seats.every(p => p?.profile)) this.start();
    } else if (msg?.type === 'start' && this.host === s && !this.game) {
      this.start();
    } else if (msg?.type === 'input' && this.game) {
      s.last = now;
      this.inputs[s.id] = input(msg, this.inputs[s.id]);
    }
  }

  drop(s, reason) {
    if (this.seats[s.id] !== s) return;
    this.seats[s.id] = null;
    this.inputs[s.id] = null;
    close(s.ws, reason);
    if (!this.seats.some(Boolean)) return this.stop();
    if (this.game) {
      if (s.profile) setPlayer(this.game, s.id, null);
      return;
    }
    if (this.host === s) this.host = this.seats.find(p => p?.profile);
    if (!this.seats.some(p => p?.profile)) {
      this.opts = null;
      this.deadline = null;
      return;
    }
    this.lobby();
  }

  stop(reason) {
    if (this.stopped) return;
    this.stopped = true;
    clearInterval(this.timer);
    for (const s of this.seats.splice(0)) if (s) close(s.ws, reason);
    this.release();
  }

  send(s, data) {
    try { s.ws.send(data); } catch { this.drop(s); }
  }

  // A last-second departure in the queue shouldn't strand the remaining
  // humans on one team. Move the last ready player, retaining their socket.
  balance() {
    const teams = [[],[]];
    for (const s of this.seats) if (s?.profile) teams[s.id % 2].push(s);
    const diff = teams[0].length - teams[1].length;
    if (Math.abs(diff) < 2) return;
    const move = teams[diff > 0 ? 0 : 1].pop();
    const id = this.seats.findIndex((s,i) => !s?.profile && i%2 !== move.id%2);
    const pending = this.seats[id];
    if (pending) pending.id = move.id;
    this.seats[move.id] = pending;
    move.id = id;
    this.seats[id] = move;
  }

  lobby() {
    if (this.queue) this.balance();
    const players = this.seats.filter(s => s?.profile).map(s => ({ id:s.id, ...s.profile, host:s === this.host }));
    const seconds = this.queue ? Math.max(1, Math.round((this.deadline - Date.now()) / 1000)) : null;
    for (const s of this.seats) if (s?.profile) {
      this.send(s, JSON.stringify({
        type:'lobby', code:this.code, quick:!!this.queue, slot:s.id, host:s === this.host,
        players, opts:this.opts, seconds,
      }));
    }
  }

  poll() {
    const now = Date.now();
    if (now >= this.expires) return this.stop('Room expired. Make a new room to keep playing.');
    for (const s of this.seats) if (s && !s.profile && now - s.joined >= 6000) this.drop(s, 'Connection timed out.');
    if (this.stopped || !this.deadline) return;
    if (now + 5 >= this.deadline) this.start();
    else this.lobby();
  }

  start() {
    if (this.stopped || this.game || !this.opts) return;
    clearInterval(this.timer);
    this.game = createGame(this.opts);
    for (const s of this.seats) if (s) {
      if (!s.profile) this.drop(s, 'The round has started.');
      else setPlayer(this.game, s.id, s.profile);
    }
    const now = Date.now(), snap = snapshot(this.game);
    this.startAt = now + COUNTDOWN;
    this.ticks = 0;
    for (const s of this.seats) if (s) {
      s.last = now;
      this.send(s, JSON.stringify({ type:'start', slot:s.id, opts:this.opts, snap, seconds:COUNTDOWN/1000 }));
    }
    if (!this.stopped) this.timer = setInterval(() => this.update(), Math.floor(TICK));
  }

  update() {
    const now = Date.now();
    const target = Math.floor((now - this.startAt) / TICK);
    if (target <= this.ticks) return;
    if (now - this.startAt > 120000) return this.stop('Timed out. Please try another match.');
    for (const s of this.seats) if (s) {
      if (now - s.last > 15000) this.drop(s, 'Lost connection.');
      else if (now - s.last > 350) this.inputs[s.id] = null;
    }
    if (this.stopped) return;
    // The server advances at 30 Hz independent of input rates. Catch up in
    // bounded steps when a timer is delayed. Send a shared snapshot at 15 Hz.
    const previous = this.ticks;
    while (this.ticks < Math.min(previous + 5, target) && this.game.winner === null) {
      step(this.game, this.inputs, 1/30);
      for (const v of this.inputs) if (v) {
        v.skill = v.switch = v.gear = v.reload = false;
        v.gearIndex = v.distance = null;
        v.a = v.aim;
      }
      this.ticks++;
    }
    const done = this.game.winner !== null;
    if (done || Math.floor(previous/2) !== Math.floor(this.ticks/2)) {
      const data = JSON.stringify({ type:'state', snap:snapshot(this.game) });
      for (const s of this.seats) if (s) this.send(s, data);
    }
    if (done) this.stop();
  }
}

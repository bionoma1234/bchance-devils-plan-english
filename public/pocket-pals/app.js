import {icon} from './icons.js';
import {drawMap,drawHero} from './render.js';
import {W,H,HEROES,KITS,MAPS,MODES,cleanOptions} from './sim.js';
const $=s=>document.getElementById(s);
for(const i of document.querySelectorAll('[data-icon]'))i.innerHTML=icon(i.dataset.icon);
import {toggleScreen,screenControls} from './display.js';
function paintPal(canvas,hero,kit) {
 const c=canvas.getContext('2d'),size=canvas.width;
 c.save();c.clearRect(0,0,size,size);c.translate(size*.5,size*.95);c.scale(size/152,size/152);drawHero(c,hero,kit);c.restore();
 canvas.style.backgroundColor=HEROES[hero].color+'35';
}
function paintMap(canvas,opts,bg){
 const c=canvas.getContext('2d');
 c.save();c.scale(canvas.width/W,canvas.height/H);drawMap(c,opts,bg);c.restore();
}
import {play} from './match.js';
import {audible,toggleSound,unlock,sound} from './sound.js';
import * as cam from './capture.js';

const panel=$('panel'),levels=['Easy','Normal','Hard'];
let stored={};
try{stored=JSON.parse(localStorage.getItem('pocket-pals-1'))||{}}catch{}
const trimName=s=>typeof s==='string'?Array.from(s.replace(/[<>&"'\p{Cc}\p{Cf}]/gu,'').trim()).slice(0,16).join(''):'';
let opts=cleanOptions(stored.opts);
if(opts.map===3)opts.map=0;
let profile={name:trimName(stored.name),kit:Number.isInteger(stored.kit)&&KITS[stored.kit]?stored.kit:0,hero:Number.isInteger(stored.hero)&&HEROES[stored.hero]?stored.hero:0};
let socket=null,match=null,room=null,kind='',gear,arena,returnTo='home',toastTimer,handshake;
const user=()=>({...profile,name:profile.name||HEROES[profile.hero].name});
const esc=s=>String(s).replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';');
const act=(id,label,cls='',ico='')=>'<button class="solid '+cls+'" data-act="'+id+'">'+(ico?icon(ico):'')+label+'</button>';
const tile=(id,i,pressed,body)=>'<button class="tile" data-act="'+id+'" data-i="'+i+'" aria-pressed="'+pressed+'">'+body+'</button>';
const actions=body=>'<div class="actions">'+body+'</div>';
const pic=(hero,kit)=>'<canvas width="144" height="144" data-hero="'+hero+'" data-kit="'+kit+'"></canvas>';
const freezeButton=()=>cam.streaming()?'<p class="notes"><button class="live" data-act="stopcamera">Freeze camera</button></p>':'';
function paint(){
 for(const el of panel.querySelectorAll('[data-hero]'))paintPal(el,+el.dataset.hero,+el.dataset.kit);
 for(const el of panel.querySelectorAll('[data-map]'))paintMap(el,{...opts,map:+el.dataset.map},cam.background());
}
function sync(){
 $('palTitle').textContent=HEROES[profile.hero].name;
 $('gunTitle').textContent=KITS[profile.kit].gun;
 $('mapTitle').textContent=MAPS[opts.map].name;
 $('modeTitle').textContent=MODES[opts.mode].name;
 paintPal($('avatar'),profile.hero,profile.kit);
 paintMap($('thumbnail'),opts,cam.background());
 document.querySelector('#home>.live').hidden=!cam.streaming();
 document.querySelector('[data-act=sound]').innerHTML=icon(audible()?'sound':'mute');
 document.querySelector('[data-act=sound]').setAttribute('aria-pressed',audible());
 try{localStorage.setItem('pocket-pals-1',JSON.stringify({...profile,opts:{...opts,walls:[]}}))}catch{}
}
function tell(s){
 if(panel.open){$('feedback').textContent=s;return}
 clearTimeout(toastTimer);$('toast').textContent=s;$('toast').hidden=false;
 toastTimer=setTimeout(()=>$('toast').hidden=true,3700);
}
function openPage(page,title,body,close='back'){
 const same=panel.open&&panel.dataset.page===page,top=same?panel.scrollTop:0;
 panel.dataset.page=page;
 panel.innerHTML='<div class="dialogHead"><h2 id="panelTitle">'+title+'</h2><button class="round" aria-label="Close" data-act="'+close+'">'+icon('close')+'</button></div>'+body+'<div id="feedback" role="status"></div>';
 if(!panel.open)panel.showModal();
 panel.scrollTop=top;paint();
}
function closePanel(){panel.close();panel.innerHTML='';panel.dataset.page=''}
function goBack(){
 switch(panel.dataset.page){
  case 'capture':cam.shutdown();sync();return mapsPage();
  case 'gear':case 'arenas':return previous();
  case 'pause':return resume();
  case 'lobby':case 'connect':case 'end':case 'error':return home();
  default:closePanel();
 }
}
panel.oncancel=e=>{e.preventDefault();goBack()};
panel.addEventListener('click',e=>{
 if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)goBack()}
});
function previous(){
 const target=returnTo;returnTo='home';sync();
 if(target==='bots')return bots();
 if(target==='rooms')return rooms();
 closePanel();
}
function gearPage(){
 const k=KITS[gear.kit];
 openPage('gear','Operator loadout',
 '<div class="pals">'+HEROES.map((p,i)=>tile('hero',i,i===gear.hero,pic(i,gear.kit)+p.name)).join('')+'</div>'+
 '<label for="nick">Display name</label><input id="nick" maxlength="16" autocomplete="off" placeholder="'+HEROES[gear.hero].name+'" spellcheck="false">'+
 '<div class="eyebrow">Weapon sets</div><div class="grid">'+KITS.map((set,i)=>tile('kit',i,i===gear.kit,
 '<i style="background:'+set.color+'">'+icon(set.skill)+'</i><span><b>'+set.gun+'</b><small>'+set.name+' · '+set.skill+'</small></span>')).join('')+'</div>'+
 '<p class="notes">'+k.desc+'</p>'+actions(act('savegear','Equip set','gold','check')));
 $('nick').value=gear.name;$('nick').oninput=e=>gear.name=e.target.value;
 $('nick').onkeydown=e=>{if(e.key==='Enter')action('savegear')};
}
function difficulties(level){
 return '<div class="eyebrow">Bot level</div><div class="row">'+levels.map((s,i)=>'<button class="level" data-act="level" data-i="'+i+'" aria-pressed="'+(level===i)+'">'+s+'</button>').join('')+'</div>';
}
function mapsPage(){
 openPage('arenas','Battle settings',
 '<div class="grid maps">'+MAPS.map((map,i)=>tile('map',i,i===arena.map,
 '<canvas data-map="'+i+'" width="380" height="228"></canvas>'+(i===3?'<i>'+icon('camera')+'</i>':'')+map.name)).join('')+'</div>'+
 '<div class="eyebrow">Game mode</div><div class="grid">'+MODES.map((mode,i)=>tile('mode',i,i===arena.mode,
 '<i>'+icon(i?'Recon':'aim')+'</i><span><b>'+mode.name+'</b><small>'+(i?'Hold for 30s':'First to 12 KOs')+'</small></span>')).join('')+'</div>'+
 difficulties(arena.level)+actions(arena.map===3?act('editmap','Set up Live Capture','aqua','camera'):act('savemap','Use arena','gold','check')));
}
function editMap(){
 openPage('capture','Live Capture',
 '<div class="editorGrid"><canvas id="editor" width="1200" height="720" aria-label="Drag to mark cover on your desk"></canvas><div>'+
 '<div class="capturebar"><button id="camera" class="mini">'+icon('camera')+' Camera</button><button id="photo" class="mini">Choose photo</button><input type="file" accept="image/*" id="source"><button id="freeze" class="mini" hidden>Freeze frame</button></div>'+
 '<p class="notes">Point down at a steady desk. Drag boxes over objects for cover. Tap a box to remove it.</p>'+
 '<p class="notes">Only the layout is shared. Your camera or photo stays on this device. Friends see a play mat.</p>'+
 '<div class="line notes"><div class="row"><button class="mini" id="undo">Undo</button><button class="mini" id="clear">Clear</button></div><b id="count"></b></div>'+
 actions(act('usecapture','Use this course','gold','check'))+'</div></div>');
 cam.setup(arena);
}
function summary(){
 return '<button class="summary" data-act="arenas"><canvas data-map="'+opts.map+'" width="260" height="156"></canvas><span><b>'+MAPS[opts.map].name+'</b><small>'+MODES[opts.mode].name+' · '+levels[opts.level]+' bots</small></span><i>'+icon('swap')+'</i></button>'+
 '<button class="summary" data-act="gear">'+pic(profile.hero,profile.kit)+'<span><b>'+esc(user().name)+'</b><small>'+KITS[profile.kit].gun+' · '+KITS[profile.kit].skill+'</small></span><i>'+icon('edit')+'</i></button>';
}
function bots(){
 openPage('bots','Vs Bots',summary()+difficulties(opts.level)+'<p class="notes">You and two bots against three rivals. '+MODES[opts.mode].desc+'</p>'+actions(act('practice','Start battle','gold','play')));
}
function rooms(code=''){
 openPage('rooms','Play with friends',summary()+
 act('host','Create room','aqua wide','friends')+
 '<label for="roomcode">Or enter a room code</label><div class="row join"><input id="roomcode" maxlength="6" placeholder="ABC234" autocapitalize="characters" autocomplete="off" spellcheck="false">'+act('join','Join','gold')+'</div>'+
 '<p class="notes">Share the six-character code with up to five friends. Bots fill any open spots when the host starts.</p>');
 $('roomcode').value=code;$('roomcode').onkeydown=e=>{if(e.key==='Enter')action('join')};
}
function help(){
 openPage('help','How to play',
 '<p><b>Elimination</b> · First squad to 12 KOs wins.<br><b>Hardpoint</b> · Control the center for 30 seconds total. High score wins at time.</p>'+
 '<div class="helpgrid"><h3>Touch</h3><p>Move with the left stick. Hold the right stick for assisted fire or drag to aim. Tap ammo to reload and the radar to zoom.</p></div>'+
 '<div class="helpgrid"><h3>Keyboard &amp; mouse</h3>'+[['Move','WASD / Arrows'],['Aim and fire','Click'],['Assisted fire','Hold F'],['Reload','R'],['Kit skill','Space'],['Gear wheel','E'],['Switch operator','Tab'],['Overview','V']].map(([key,val])=>'<div class="line">'+key+'<kbd>'+val+'</kbd></div>').join('')+'</div>'+
 '<p><b>Fullscreen</b> · Tap the expand icon or use the match menu. Double-tap the top-right corner to exit. Going Home exits fullscreen and pauses solo play. Online matches keep running.</p>'+
 '<p class="notes">On iPhone, Safari’s Page Menu lets you hide the toolbar. For a borderless launch, choose Share → Add to Home Screen → Open as Web App.</p>'+
 '<p><b>Gear</b> · Pick smoke or frag, then tap the landing spot or use Auto throw. Recon reveals enemies in smoke. Mines arm where you stand. The wheel slows solo rounds only.</p>'+
 '<p><b>Switch</b> · Take over a living bot on your squad, including its weapon. This also happens automatically when you go down.</p>'+
 '<p class="notes">Quick Play pairs people on the same map and mode. Bots fill empty slots after 10 seconds. The first player sets the Live Capture layout.</p>'+actions(act('back','Got it','gold')));
}
function teams(list,slot,results=false){
 return '<div class="teams">'+[0,1].map(t=>'<div class="team"><h3>'+(t?'Red':'Blue')+(results?'<small>KOs / Deaths</small>':'')+'</h3>'+
 [t,t+2,t+4].map(id=>{
  const p=list.find(p=>p.id===id);
  if(!p)return '<div class="seat open"><i>'+icon('bot')+'</i>Open spot</div>';
  const label=(p.id===slot?'You · ':'')+(p.bot?'Bot · ':p.host?'Host · ':'');
  return '<div class="seat '+(id===slot?'me':'')+'">'+pic(p.hero,p.kit)+'<span><b>'+esc(p.name)+'</b><small>'+label+(results?p.kills+' / '+p.deaths:KITS[p.kit].gun)+'</small></span></div>';
 }).join('')+'</div>').join('')+'</div>';
}
function lobby(data){
 const old=room;room=data;
 if(old&&data.quick&&JSON.stringify(old.players)===JSON.stringify(data.players)){
  $('wait').textContent=data.seconds+'s';return;
 }
 const {opts:o,quick,code,host,slot,players,seconds}=data;
 openPage('lobby',quick?'Matchmaking':'Friends lobby',
 (quick?'':'<button id="code" data-act="copy" aria-label="Copy room code">'+esc(code)+icon('copy')+'</button>')+
 '<p class="notes">'+MAPS[o.map].name+' · '+MODES[o.mode].name+' · '+levels[o.level]+' bots</p>'+
 teams(players,slot)+
 (quick?'<div class="line notes"><b>'+players.length+' / 6 players</b><span>Bots join in <b id="wait">'+seconds+'s</b></span></div>':
 '<p class="notes">'+(host?'Share the code. Bots fill open spots when you start.':'Waiting for the host to start the round.')+'</p>')+
 (o.map===3?'<p class="notes">The room uses the first player’s course. Camera images stay private.</p>':'')+freezeButton()+
 actions(act('home',quick?'Cancel':'Leave')+(host&&!quick?act('start','Start battle','gold','play'):'')),'home');
}
function disconnect(){
 clearTimeout(handshake);
 const ws=socket;socket=null;
 if(ws){ws.onopen=ws.onclose=ws.onmessage=ws.onerror=null;ws.close()}
}
function home(){
 disconnect();match?.stop();match=room=null;
 cam.freeze();closePanel();$('battle').hidden=true;$('home').hidden=false;sync();
}
function failure(msg){
 home();openPage('error','Can’t join the battle','<p>'+esc(msg)+'</p>'+actions(act('bots','Vs Bots','lilac','bot')+(kind==='quick'?act('quick','Retry','gold'):act('rooms','Friends','aqua'))));
}
function send(obj){
 if(socket?.readyState===1&&socket.bufferedAmount<8192)socket.send(JSON.stringify(obj));
}
function connect(action,code=''){
 disconnect();room=null;kind=action;
 const url=new URL('/api/pocket/'+(code?'join/'+code:action),location.href);
 url.protocol=location.protocol==='https:'?'wss:':'ws:';
 if(action==='quick'){url.searchParams.set('map',opts.map);url.searchParams.set('mode',opts.mode)}
 openPage('connect','Connecting…','<p>Opening the lobby.</p>'+actions(act('home','Cancel')),'home');
 let ws;
 try{ws=socket=new WebSocket(url)}catch{return failure('Multiplayer is unavailable. Try again or play offline with bots.')}
 handshake=setTimeout(()=>failure('The room took too long to respond. Try again.'),13000);
 ws.onopen=()=>send({type:'hello',profile:user(),opts});
 ws.onmessage=ev=>{
  if(socket!==ws)return;
  clearTimeout(handshake);
  const data=JSON.parse(ev.data);
  if(data.type==='error')failure(data.message);
  else if(data.type==='lobby')lobby(data);
  else if(data.type==='start')begin(data);
  else if(data.type==='state')match?.update(data.snap);
 };
 ws.onclose=()=>{if(socket===ws)failure('The connection closed. Check your network and try again.')};
}
function begin(data){
 closePanel();
 if(!data){kind='practice';data={opts,seconds:2}}
 const useCamera=data.opts.map===3&&kind!=='join'&&(!room?.quick||room.slot===0);
 if(!useCamera)cam.freeze();
 match=play({...data,profile:user(),background:useCamera?cam.background():null,send,menu:pause,finish});
}
function pause(){
 if(!match||panel.open)return;
 match.pause();
 const kit=KITS[match.current.players[match.slot].kit];
 openPage('pause',match.local?'Paused':'Match menu',
 '<p>'+(match.local?'Round suspended.':'The online round keeps running.')+'</p>'+
 '<div class="screenRow">'+act('full','Fullscreen','wide','full')+'<small id="screenNote"></small></div>'+
 '<p class="notes">'+kit.gun+' · '+kit.desc+'</p>'+freezeButton()+
 actions(act('home','Leave')+act('sound',audible()?'Mute':'Sound on','lilac')+act('resume','Resume','gold')),'resume');
 screenControls();
}
function resume(){closePanel();match?.resume()}
function finish(s,slot){
 disconnect();cam.freeze();match=null;
 const win=s.winner===slot%2;
 sound(win?'ready':'ko');
 openPage('end',s.winner===-1?'Draw':win?'Victory':'Defeat',
 '<h3 class="scoreline"><span>'+s.scores[0]+'</span> – <span>'+s.scores[1]+'</span></h3>'+
 teams(s.players,slot,true)+actions(act('home','Home')+(kind==='practice'?act('practice','Play again','gold','play'):kind==='quick'?act('quick','Queue again','gold'):act('rooms','Friends','aqua','friends'))),'home');
}
function action(id,i,btn,event){
 const page=panel.dataset.page;
 switch(id){
 case 'full':
  toggleScreen(btn,event);break;
 case 'sound':
  toggleSound();sync();
  if(page==='pause')btn.textContent=audible()?'Mute':'Sound on';break;
 case 'stopcamera':
  cam.freeze();sync();if(match)match.background=cam.background();
  if(btn)btn.hidden=true;break;
 case 'help':help();break;
 case 'back':goBack();break;
 case 'gear':returnTo=page||'home';gear={...profile};gearPage();break;
 case 'kit':case 'hero':gear[id]=i;gearPage();break;
 case 'savegear':profile={...gear,name:trimName(gear.name)};previous();break;
 case 'arenas':returnTo=page||'home';arena={...opts};mapsPage();break;
 case 'map':case 'mode':arena[id]=i;mapsPage();break;
 case 'level':
  if(page==='bots'){opts.level=i;sync();bots()}
  else{arena.level=i;mapsPage()}break;
 case 'editmap':editMap();break;
 case 'usecapture':opts=cam.done();previous();break;
 case 'savemap':cam.shutdown();opts=cleanOptions(arena);previous();break;
 case 'bots':if(page==='error')home();bots();break;
 case 'rooms':if(page==='end'||page==='error')home();rooms();break;
 case 'join':{
  const code=$('roomcode').value.toUpperCase().trim();
  if(!/^[A-HJ-NP-Z2-9]{6}$/.test(code))return tell('Enter the six-character room code. It won’t include I, O, 0 or 1.');
  cam.freeze();sync();connect(id,code);break;
 }
 case 'host':case 'quick':connect(id);break;
 case 'copy':navigator.clipboard?.writeText(room.code).then(()=>{$('code').innerHTML=room.code+' '+icon('check')}).catch(()=>tell('Share the code shown above.'));break;
 case 'practice':begin();break;
 case 'pause':pause();break;
 case 'resume':resume();break;
 case 'start':send({type:'start'});break;
 case 'home':home();break;
 }
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-act]');
 if(!btn)return;
 unlock();if(btn.dataset.act!=='sound')sound('click',.6);
 action(btn.dataset.act,Number(btn.dataset.i),btn,e);
});
window.addEventListener('pagehide',()=>{disconnect();cam.shutdown()});
window.addEventListener('pageshow',e=>{if(e.persisted)home()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&cam.streaming()){
  cam.freeze();if(match)match.background=cam.background();sync();
  for(const btn of panel.querySelectorAll('.live'))btn.hidden=true;
 }
});
sync();

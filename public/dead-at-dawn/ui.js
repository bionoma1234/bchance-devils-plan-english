const art=$('#art'),title=$('#title'),panel=$('#panel'),scrim=$('#scrim'),touch=$('#touch'),icon=id=>'<svg class="icon" aria-hidden="true"><use href="#'+id+'"/></svg>';
let freeLook=false,shownLookHint=false,edgeTurn=0,toastId=0,previews=[],highPreviews=[],lastX=NaN,lastY=NaN;
function toast(s){$('#notice').textContent=s;clearTimeout(toastId);toastId=setTimeout(()=>$('#notice').textContent='',2800)}
function ready(){
 if(!gl){toast('WebGL is unavailable. Enable hardware acceleration in your browser.');return false}
 if(!initialized){makeGuns();mapBuild();initialized=true}return true
}
function soundIcon(){$('#sound').innerHTML=icon(opts.mute||!opts.vol?'muted':'audio')}
function preset(){
 let q=opts.quality;resize();if(q!=='Auto')resizeGL(min(devicePixelRatio||1,q==='High'?1.55:q==='Balanced'?1:.71,q==='High'?2880/W:1920/W))
}
window.addEventListener('resize',()=>{if(state==='play')preset()});
// Mouse, keyboard and touch each own their hold. Releasing one device
// never cancels a trigger or sight still held by another.
let buttonsHeld=0,blockedButtons=0,aimLatch=false;
const touchTriggers=new Set();
function syncCombat(){
 const shooting=!!(buttonsHeld&1||keys.KeyZ||touchTriggers.size);
 const sighting=!!(buttonsHeld&2||keys.KeyX||aimLatch);
 if(!aim&&sighting)inspect=0;
 aim=sighting;
 if(shooting&&!mouse){mouse=true;pullTrigger()}
 else mouse=shooting
}
function latchSight(){
 if(state!=='play')return;
 if(royale&&BR.map){BR.map=false;return}
 aimLatch=!aimLatch;$('#ta').setAttribute('aria-pressed',String(aimLatch));syncCombat()
}
function disarm(){
 blockedButtons=buttonsHeld=0;touchTriggers.clear();
 keys.KeyZ=keys.KeyX=aimLatch=mouse=aim=false;cancelTrigger();
 $('#ta').setAttribute('aria-pressed','false');
 if(kit.length){action().burst=0;P.turnX=P.turnY=0}
}
function clearInput(){edgeTurn=0;keys={};disarm();joy=[0,0];$('#stick div').style.transform='';lastX=lastY=NaN;fingers.clear()}
function toggleMap(){
 if(!royale||state!=='play')return;
 BR.map=!BR.map;if(BR.map){disarm();edgeTurn=0;lastX=lastY=NaN}
}
function leave(s){if(state==='play'&&s!=='finish')mixFX.flush();clearTimeout(toastId);$('#notice').textContent='';state=s;clearInput();if(document.pointerLockElement)document.exitPointerLock();locked=false;touch.hidden=true;title.hidden=true;document.body.style.cursor=''}
function openPanel(s,html,back,kind=''){
 leave(s);panel.hidden=scrim.hidden=false;panel.className=kind;panel.innerHTML=(back?'<button class="close" title="Back" aria-label="Back">'+icon('close')+'</button>':'')+html;
 if(back)panel.querySelector('.close').onclick=back
}
function home(){
 leave('menu');$('#wins').textContent=(opts.victories||0)+' WINS';panel.hidden=scrim.hidden=true;art.hidden=title.hidden=false;panel.innerHTML='';$('#record strong').textContent=opts.best.toLocaleString('en-US');soundIcon();ctx.clearRect(0,0,W,H)
}
function unlockedLook(){
 if(state!=='play'||touchMode||locked)return;
 freeLook=true;
 if(!shownLookHint){shownLookHint=true;toast('Hold right-click or X to aim. Left-click fires. C toggles aim.')}
}
function setLock(){
 if(touchMode||document.pointerLockElement)return;
 if(!world.requestPointerLock){unlockedLook();return}
 try{let p=world.requestPointerLock();if(p)p.catch(unlockedLook)}catch{unlockedLook()}
}
function play(){
 clearInput();state='play';art.hidden=title.hidden=panel.hidden=scrim.hidden=true;panel.innerHTML='';touch.hidden=!touchMode;$('#troyal').hidden=!royale;if(royale)BR.map=false;
 document.body.style.cursor='none';unlock();preset();setLock();lastStamp=performance.now();elapsed=frameCount=0
}
function launch(p){if(ready())start(p)}
function pause(){
 if(state!=='play'&&state!=='settings'&&state!=='kit')return;
 let hint=royale?'Stay inside the white circle. Loot supplies by walking over them. Sirens lure infected and explode after three seconds.':practice?'Try all ten weapons. Number keys 1–0 select them in order.':'Survive five waves and defeat the Bell Keeper.';
 openPanel('paused','<div class="kicker">'+(royale?'Zombie Royale  /  '+BR.alive+' alive':practice?'Firing range':'Wave '+wave+' of 5')+'</div><h1>Paused</h1><p style="text-align:center">'+hint+'</p><div class="links"><button class="paint" id="resume">'+icon('play')+'Resume</button>'+(practice?'<button id="select">Choose weapon</button>':'')+'<button id="options">Settings &amp; controls</button><button id="again">Restart '+(practice?'range':'run')+'</button><button id="exit">Main menu</button></div>',play);
 $('#resume').onclick=play;$('#options').onclick=()=>settings(true);$('#exit').onclick=home;$('#again').onclick=()=>royale?start(false,true,BR.drop):launch(practice);if(practice)$('#select').onclick=()=>armory(true)
}
function choosePerk(){
 let pool=[0,1,2,3,4],cards='';for(let j=0;j<3;j++){let k=pool.splice(floor(random()*pool.length),1)[0],a=perks[k];cards+='<button class="perk" data-perk="'+k+'">'+icon(a[0])+'<b>'+a[1]+'</b><p>'+a[2]+'</p></button>'}
 openPanel('perk','<div class="kicker">Wave '+wave+' cleared</div><h1>Choose a blessing</h1><div class="perks">'+cards+'</div><p>Pick one to begin wave '+(wave+1)+'. Health and ammunition partially restored.</p>');
 panel.querySelectorAll('.perk').forEach(b=>b.onclick=()=>{perks[b.dataset.perk][3]();newWave();play()})
}
function finish(win){
 if(royale){fieldReport(win);return}
 let record=score>opts.best;opts.best=max(opts.best,score);save();toll();
 openPanel('finish','<div class="kicker">'+(record?'New best score':'Wave '+wave+' of 5')+'</div><h1>'+(win?'Silence at last':'You fell')+'</h1><div class="score">'+[['Score',score.toLocaleString('en-US')],['Kills',kills],['Headshots',critical],['Accuracy',Math.round(100*connections/max(shotCount,1))+'%']].map(a=>'<div><small>'+a[0]+'</small><strong>'+a[1]+'</strong></div>').join('')+'</div><div class="links"><button class="paint" id="again">'+icon('play')+'New run</button><button id="edit">Loadout</button><button id="exit">Main menu</button></div>');
 $('#again').onclick=()=>launch(false);$('#edit').onclick=()=>{home();armory()};$('#exit').onclick=home
}
function settings(paused=false){
 let close=paused?pause:home;
 let html='<div class="kicker">Dead at Dawn</div><h1>Settings</h1><div class="sheet">';
 for(let [k,name,minv,maxv] of [['vol','Sound volume',0,100],['sens','Hip sensitivity',25,220],['ads','ADS sensitivity',10,220],['fov','Field of view',60,100]])html+='<label class="row slider" for="'+k+'"><span>'+name+' <output for="'+k+'" id="'+k+'Val">'+opts[k]+'</output></span><input aria-label="'+name+'" type="range" min="'+minv+'" max="'+maxv+'" value="'+opts[k]+'" id="'+k+'"></label>';
 html+='<label class="row">Render quality<select id="quality">'+['Auto','High','Balanced','Performance'].map(t=>'<option '+(t===opts.quality?'selected':'')+'>'+t+'</option>').join('')+'</select></label>';
 for(let [k,name]of [['shake','Camera shake'],['autos','Auto reload'],['fps','Show FPS'],['film','Filmic lighting'],['bloom','Bloom'],['water','Harbor water & reflections']])html+='<label class="row">'+name+'<input type="checkbox" id="'+k+'" '+(opts[k]?'checked':'')+'></label>';
 html+='<div class="controls">'+(touchMode?[['Move','Stick'],['Look','Drag'],['Fire','Target'],['Toggle aim','Tap Aim'],['Select guns','Pause'],['Dash','Dash']]:[['Move','WASD'],['Look','Mouse / arrows'],['Fire','LMB / Z'],['Hold aim','RMB / X'],['Toggle aim','C'],['Reload','R'],['Inspect','V'],['Swap','Q / 1–2'],['Dash','F'],['Sprint','Shift'],['Jump','Space'],['Map','M'],['Siren bomb','G'],['Medkit','H'],['Range guns','1–0'],['Pause','Esc / P']]).map(a=>'<span>'+a[0]+'<kbd>'+a[1]+'</kbd></span>').join('')+'</div></div><button id="done" class="paint">Done</button>';
 openPanel('settings',html,close,'settings');$('#done').onclick=close;
 panel.querySelectorAll('input,select').forEach(b=>b.oninput=()=>{let k=b.id;opts[k]=b.type==='checkbox'?b.checked:k==='quality'?b.value:Number(b.value);
 if(b.type==='range')$('#'+k+'Val').textContent=b.value;if(k==='vol'){opts.mute=false;unlock();volume()}if(k==='fov')calibrateSights();save()})
}
function armory(inRange=false){
 if(!ready())return;
 let active=0,k=inRange?slot:opts.slots[0],back=inRange?pause:home,localMod=inRange?kit[k].mod:0;
 if(!previews.length)previews=guns.map(g=>makePreview(g.id));
 function draw(){
 let g=guns[k],mod=inRange?localMod:opts.mods[active];
 let html='<header><h1>'+(inRange?'Firing range':'Loadout')+'</h1><div class="tabs">'+(inRange?'':opts.slots.map((id,i)=>'<button data-tab="'+i+'" class="'+(i===active?'on':'')+'"><span>'+(i===0?'Primary':'Secondary')+'</span>'+guns[id].name+'</button>').join(''))+'</div></header><div class="arms"><div class="weapons">';
 for(let a of guns){let pos=opts.slots.indexOf(a.id);html+='<button data-gun="'+a.id+'" class="'+(a.id===k?'on':'')+'"><b>'+(inRange?(a.id+1)%10:pos<0?'':pos+1)+'</b><img alt="" src="'+previews[a.id]+'">'+a.name+'</button>'}
 if(!highPreviews[k])highPreviews[k]=makePreview(k,0,true);
 html+='</div><div class="preview"><small>'+g.kind+'</small><h2>'+g.name+'</h2><canvas width="960" height="365" id="inspect" aria-label="Drag to turn the '+g.name+' weapon model" title="Drag to rotate"></canvas><p>'+g.desc+'</p><div class="arsenalData">';
 for(let [a,b]of [['Damage',g.dmg+(g.pellets>1?' × '+g.pellets:'')],['RPM',g.rpm],['Ammo',g.cap+' / '+g.stock],['Reload',g.reload+'s']])html+='<div><small>'+a+'</small>'+b+'</div>';
 html+='</div><div class="runes">'+runes.map((r,i)=>'<button class="'+(i===mod?'on':'')+'" data-mod="'+i+'">'+r[0]+'</button>').join('')+'</div><div class="runeInfo">'+runes[mod][1]+'</div></div></div><footer><p>'+(inRange?'Unlimited reserves':'Choose two weapons and a rune for each.')+'</p><button id="accept" class="paint">'+(inRange?'Equip':'Done')+'</button></footer>';
 openPanel('kit',html,back,'armory');
 panel.querySelectorAll('[data-gun]').forEach(b=>b.onclick=()=>{let id=+b.dataset.gun;if(inRange)localMod=kit[id].mod;else{if(opts.slots[1-active]===id)opts.slots[1-active]=k;opts.slots[active]=id;save()}k=id;draw()});
 panel.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{active=+b.dataset.tab;k=opts.slots[active];draw()});
 panel.querySelectorAll('[data-mod]').forEach(b=>b.onclick=()=>{if(inRange)localMod=+b.dataset.mod;else{opts.mods[active]=+b.dataset.mod;save()}draw()});
 $('#accept').onclick=()=>{if(inRange){play();kit[k].mod=localMod;swapping=null;requestSwap(k)}else home()};
 let img=$('#inspect'),startX,pending=null,rotation=0;
 function resetPose(){if(pending!==null)cancelAnimationFrame(pending);pending=null;let c=img.getContext('2d');c.globalCompositeOperation='copy';c.drawImage(highPreviews[k],0,0)}
 resetPose();
 img.onpointerdown=e=>{startX=e.clientX;img.setPointerCapture(e.pointerId)};
 img.onpointermove=e=>{if(!img.hasPointerCapture(e.pointerId))return;rotation=(e.clientX-startX)*.012;
 if(pending===null)pending=requestAnimationFrame(()=>{pending=null;if(img.isConnected&&state==='kit')makePreview(k,rotation,true,img)})};
 img.onlostpointercapture=resetPose
 }
 draw()
}
$('#royal').onclick=deployment;$('#run').onclick=()=>launch(false);$('#range').onclick=()=>launch(true);$('#kit').onclick=()=>armory();$('#settings').onclick=()=>settings();
$('#sound').onclick=()=>{if(!opts.vol){opts.vol=65;opts.mute=false}else opts.mute=!opts.mute;unlock();soundIcon();save()};
$('#full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('Use your browser’s full screen command.')}};
function look(dx,dy,isTouch=false){
 if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
 let k=lookSpeed()*.000021*(isTouch?2.05:1);
 if(abs(dx)>max(330,W*.63)||abs(dy)>max(330,H*.67))return;
 P.yaw+=dx*k;P.pitch=clamp(P.pitch-dy*k,-1.38,1.38);
 const weight=.083*k*(1-.84*zoom);
 swayX=clamp(swayX-dx*weight,-.034,.034);swayY=clamp(swayY+dy*weight,-.026,.026)
}
document.addEventListener('pointerlockchange',()=>{let had=locked;locked=!!document.pointerLockElement;if(locked){lastX=lastY=NaN;freeLook=false;edgeTurn=0;clearTimeout(toastId);$('#notice').textContent=''}if(had&&!locked&&state==='play')pause()});
document.addEventListener('pointerlockerror',unlockedLook);
// A mouse sends pointerdown only for the first button of a chord and
// pointerup only for the last. Mouse events cover the intermediate edges.
// The shared mask also accepts a pointer-only press without double firing.
function mouseEdge(e,down){
 if(state!=='play'||e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents)return;
 const bit=e.button===0?1:e.button===2?2:0;
 if(!bit)return;
 if(!down){
  buttonsHeld&=~bit;blockedButtons&=~bit;
  if(!buttonsHeld)edgeTurn=0;
  syncCombat();return
 }
 if((buttonsHeld|blockedButtons)&bit||e.target?.closest?.('button'))return;
 if(royale&&BR.map){BR.map=false;blockedButtons|=bit;return}
 buttonsHeld|=bit;syncCombat()
}
document.addEventListener('pointerdown',e=>{
 if(state!=='play'){touchMode=e.pointerType==='touch';if(e.target.closest('button')){unlock();clack(1.4,.073)}return}
 if(e.pointerType==='touch'||e.target.closest('button'))return;
 if(!locked&&!freeLook)setLock();
 if(!locked&&e.target===world&&world.setPointerCapture)try{world.setPointerCapture(e.pointerId)}catch{}
 mouseEdge(e,true)
});
document.addEventListener('mousedown',e=>mouseEdge(e,true));
document.addEventListener('mouseup',e=>mouseEdge(e,false));
document.addEventListener('pointerup',e=>mouseEdge(e,false));
document.addEventListener('pointermove',e=>{
 if(e.pointerType==='mouse'&&(e.button===0||e.button===2))mouseEdge(e,!!(e.buttons&(e.button===0?1:2)))
});
document.addEventListener('mousemove',e=>{
 if(state!=='play'||touchMode||royale&&BR.map||e.sourceCapabilities?.firesTouchEvents)return;
 // Recover a missed release if a drag left the browser. Never start a
 // shot merely because a held pointer entered the viewport.
 if(!locked&&typeof e.buttons==='number'&&(buttonsHeld&~e.buttons)){
  buttonsHeld&=e.buttons;syncCombat()
 }
 if(locked)look(e.movementX,e.movementY);
 else if(freeLook||e.buttons){
  // Embedded browsers may report a zero relative delta during a drag.
  // Prefer the native movement and retain fine steps when only the
  // cursor position changed. Consume each mouse motion just once.
  const dx=e.movementX||(e.clientX-lastX)||0,dy=e.movementY||(e.clientY-lastY)||0;
  lastX=e.clientX;lastY=e.clientY;look(dx,dy)
 }
 edgeTurn=!locked&&freeLook&&e.buttons?(span(e.clientX/W,.92,.99)-span(1-e.clientX/W,.92,.99)):0
});
document.addEventListener('mouseleave',()=>{lastX=lastY=NaN});
document.addEventListener('pointercancel',e=>{
 if(e.pointerType!=='touch'){
  lastX=lastY=NaN;buttonsHeld=blockedButtons=edgeTurn=0;syncCombat();if(!mouse)cancelTrigger()
 }
});
document.addEventListener('wheel',e=>{if(state==='play'&&e.deltaY)requestSwap((slot+(e.deltaY>0?1:-1)+kit.length)%kit.length)},{passive:true});
document.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('blur',()=>{if(state==='play')pause();else clearInput()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(state==='play')pause();else mixFX.flush()}});
document.addEventListener('keydown',e=>{
 let k=e.code;if(e.metaKey||e.ctrlKey||e.altKey)return;
 if(state!=='play'){
 if(e.repeat)return;
 if((k==='Escape'||k==='KeyP')&&panel.querySelector('.close'))panel.querySelector('.close').click();
 else if(k==='Enter'&&state==='menu'&&!e.target.closest('button'))deployment();return
 }
 if(k==='Escape'||k==='KeyP'){if(!e.repeat)pause();return}
 e.preventDefault();keys[k]=true;if(e.repeat)return;
 if(k==='KeyR')requestReload();
 if(k==='KeyQ')requestSwap((slot+1)%kit.length);
 if(k.startsWith('Digit'))requestSwap((+k.slice(5)+9)%10);
 if(k==='KeyV'&&!aim&&!reload&&!swapping){inspect=1.08;mixFX.handle('check')}
 if(k==='KeyF')dash();if(royale&&k==='KeyM')toggleMap();if(k==='KeyH')useKit();if(k==='KeyG')throwBomb();
 if(k==='Space'&&P.h<=.001)P.vy=6.13;
 if(k==='KeyC')latchSight();
 if(k==='KeyZ'||k==='KeyX'){
  if(royale&&BR.map){BR.map=false;keys[k]=false;return}
  syncCombat()
 }
});
document.addEventListener('keyup',e=>{keys[e.code]=false;if(state==='play'&&(e.code==='KeyZ'||e.code==='KeyX'))syncCombat()});
function hold(id,down,move,up){
 let el=$(id);el.addEventListener('pointerdown',e=>{if(state!=='play'||e.pointerType!=='touch')return;e.stopPropagation();e.preventDefault();el.setPointerCapture(e.pointerId);down(e)});
 el.onpointermove=e=>{if(move&&el.hasPointerCapture(e.pointerId))move(e)};
 el.onlostpointercapture=e=>up?.(e)
}
hold('#stick',stickTo,stickTo,()=>{joy=[0,0];$('#stick div').style.transform=''});
function stickTo(e){let b=$('#stick').getBoundingClientRect(),x=e.clientX-b.left-52,y=e.clientY-b.top-52,d=max(33,hypot(x,y));joy=[x/d,y/d];$('#stick div').style.transform='translate('+joy[0]*32+'px,'+joy[1]*32+'px)'}
let fingers=new Map();function note(e){fingers.set(e.pointerId,[e.clientX,e.clientY])}
function swipe(e){
 const p=fingers.get(e.pointerId);
 if(!p){note(e);return}
 look(e.clientX-p[0],e.clientY-p[1],true);p[0]=e.clientX;p[1]=e.clientY
}
hold('#world',note,swipe,e=>fingers.delete(e.pointerId));hold('#tf',e=>{
 if(royale&&BR.map){BR.map=false;return}
 note(e);touchTriggers.add(e.pointerId);syncCombat()
},swipe,e=>{fingers.delete(e.pointerId);touchTriggers.delete(e.pointerId);syncCombat()});
hold('#ta',latchSight);
$('#theal').onclick=useKit;$('#tlure').onclick=throwBomb;$('#tmap').onclick=toggleMap;$('#tp').onclick=pause;$('#td').onclick=dash;$('#ta').onclick=e=>{if(!e.detail&&!e.pointerType)latchSight()};$('#tr').onclick=()=>requestReload();$('#ts').onclick=()=>requestSwap((slot+1)%kit.length);
world.addEventListener('webglcontextlost',e=>{e.preventDefault();if(state==='play')pause();toast('Graphics paused. Reload the page to restart.')});
world.addEventListener('webglcontextrestored',()=>location.reload());
home();requestAnimationFrame(frame);

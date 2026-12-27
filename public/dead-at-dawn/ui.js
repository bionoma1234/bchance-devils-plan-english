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
window.addEventListener('pagehide',flushRangeBook);
function leave(s){if(practice)flushRangeBook();if(state==='play'&&s!=='finish')mixFX.flush();clearTimeout(toastId);$('#notice').textContent='';state=s;clearInput();if(document.pointerLockElement)document.exitPointerLock();locked=false;touch.hidden=true;title.hidden=true;document.body.style.cursor=''}
function openPanel(s,html,back,kind=''){
 leave(s);panel.hidden=scrim.hidden=false;panel.scrollTop=0;panel.className=kind;panel.innerHTML=(back?'<button class="close" title="Back" aria-label="Back">'+icon('close')+'</button>':'')+html;
 if(back)panel.querySelector('.close').onclick=back
}
function home(){
 leave('menu');
 practice=royale=rangeStock=false;rangeLoan=rangeReturn=siege=null;kit=[];slot=0;
 $('#wins').textContent=(opts.victories||0)+' WINS';panel.hidden=scrim.hidden=true;art.hidden=title.hidden=false;panel.innerHTML='';$('#record strong').textContent=opts.best.toLocaleString('en-US');soundIcon();ctx.clearRect(0,0,W,H)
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
 clearInput();state='play';art.hidden=title.hidden=panel.hidden=scrim.hidden=true;panel.innerHTML='';touch.hidden=!touchMode;$('#troyal').hidden=!royale;$('#jump').hidden=!siege;if(royale)BR.map=false;
 document.body.style.cursor='none';unlock();preset();setLock();lastStamp=performance.now();elapsed=frameCount=0
}
function launch(p){if(ready())start(p)}
// Abbey Siege. Pick the live run or restore the last wave without
// changing the player's normal two-weapon loadout.
const siegeSeals=[
 '<path d="M7 28h34L36 39H12zM8 25V10l9 8 7-13 7 13 9-8v15M14 33h20"/><circle cx="24" cy="23" r="2"/>',
 '<path d="M24 3v42M6 14l36 20M6 34l36-20M18 8l6 6 6-6M18 40l6-6 6 6M6 21l9-2-2-9M42 27l-9 2 2 9M35 10l-2 9 9 2M13 38l2-9-9-2"/>',
 '<path d="M8 28 28 8l10 10-20 20zM24 24l17 17M6 18l11-11M28 40l-3 4M39 6l4-3M41 13l4 1"/>',
 '<path d="M27 4 9 26h13l-4 18 21-25H26zM6 10h10M4 16h7M34 33h10M30 39h11"/>',
 '<circle cx="24" cy="24" r="10"/><path d="M24 2v9M24 37v9M2 24h9M37 24h9M9 9l6 6M33 33l6 6M9 39l6-6M33 15l6-6"/><circle cx="24" cy="24" r="4" fill="currentColor"/>'
];
// Forge previews render on demand into a single canvas. Use the same
// attachment meshes, surfaces and sight alignment as the first-person view.
const forgeMarks={
 addBuild:'<path d="M6 4h20v24l-10-6-10 6zM16 8v10m-5-5h10"/>',
 compare:'<path d="M16 3v26M4 7h7v18H4zM21 7h7v18h-7z"/>',
 flipBuilds:'<path d="M4 11h23l-6-6m7 16H5l6 6"/>',
 can:'<path d="M2 13h6v6H2M8 11h20v10H8zM12 11v10m12-10v10m-8-6h4m-4 3h4"/>',
 brake:'<path d="M3 12h6v8H3M9 10h19v12H9zM15 10l-2 6m7-6-2 6m7-6-2 6M14 6l-2-4m8 4-1-4m7 4V2"/>',
 extended:'<path d="M9 3h12q0 14 7 21l-12 6Q9 21 9 3ZM9 8h12M14 26l11-6M14 12l2 7m2-7 2 6"/>',
 quick:'<path d="M12 4h13v19H12zM10 23h17v4H10zM12 9h13M2 13h6m-5 5h5m-3 5h2M17 13v6m4-6v6"/>',
 vertical:'<path d="M5 4h22v5H5zM11 9v15l-2 4h14l-2-4V9M11 14h7m-7 4h7m-7 4h7"/>',
 angled:'<path d="M3 5h26v5H3zM8 10l8 15h9l-4-15M13 10l6 11m-5 4h13"/>',
 skeletal:'<path d="M3 6h5v21H3zM8 8h20v8h-9L8 25zM8 13h11l-11 6zM23 8v8"/>',
 padded:'<path d="M2 6h6v21H2zM8 8h16v3h5v8h-9L8 25zM10 5h11v3M12 13h7m-7 4h4"/>',
 reflex:'<path d="M6 24V13a10 10 0 1 1 20 0v11M4 24h24v4H4z"/><circle cx="16" cy="14" r="2" fill="currentColor"/>',
 holo:'<rect x="3" y="5" width="26" height="22" rx="5"/><circle cx="16" cy="16" r="6"/><path d="M16 16h.1M16 8v3m0 10v3M8 16h3m10 0h3"/>',
 scope:'<circle cx="16" cy="16" r="12"/><circle cx="16" cy="16" r="9"/><path d="M16 7v6m0 6v6M7 16h6m6 0h6"/>',
 forge:'<path d="m10 7 11-4 5 5-5 4-2-2-7 7-3-3 7-7-2-1-3 3zM3 20h25l-6 5h-4l2 4H9l2-4H7z"/>',
 ember:'<path d="M17 2c1 9-6 10-6 15-3-1-3-6-3-6S1 20 9 27c6 5 16 1 17-7 1-5-4-14-9-18Z"/><path d="m16 15-4 8 4 4 5-5Z" stroke="none" fill="currentColor"/>',
 rail1:'<path d="M4 7h5v18H4zM23 7h5v18h-5zM9 11h14M9 21h14M14 11v10m4-10v10"/>',
 rail2:'<path d="M3 7h15L8 16l6 1-5 8L28 10h-7l3-5H9M3 12h4m-5 9h4"/>',
 core1:'<path d="M19 2 5 18h9l-2 12 15-18h-9zM4 7h6m12 17h6"/>',
 core3:'<path d="M16 2v28M4 9l24 14M4 23 28 9M12 5l4 4 4-4M12 27l4-4 4 4M5 14l5-2-1-5M23 7l-1 5 5 2M5 18l5 2-1 5M23 25l-1-5 5-2"/>',
 lock:'<rect x="7" y="14" width="18" height="14" rx="2"/><path d="M10 14V9a6 6 0 0 1 12 0v5M16 19v4"/>'
};
function stamp(key){
 return forgeMarks[key]?'<svg viewBox="0 0 32 32" class="icon" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">'+forgeMarks[key]+'</svg>':icon(key)
}
function forgeButton(){
 return '<button id="workshop" aria-label="Weapon Forge">'+stamp('forge')+'Weapon Forge<span class="bank">'+stamp('ember')+forge.embers+'</span></button>'
}
const mountLabels={optic:'Optic',muzzle:'Muzzle',mag:'Magazine',grip:'Grip',stock:'Stock',rail:'Rail',core:'Core'};
const mountMarks={optic:['','reflex','holo','scope'],muzzle:['','can','brake'],mag:['','extended','quick'],grip:['','vertical','angled'],stock:['','skeletal','padded'],rail:['','rail1','rail2','target'],core:['','core1','ember','core3']};
function withBuild(id,fit,paint){
 forgePreview={id,fit};
 try{return paint()}finally{forgePreview=null}
}
function forgeStats(g,f){
 const delta=v=>Math.abs(v-1)<.005?'Base':(v>1?'+':'−')+Math.round(Math.abs(v-1)*100)+'%';
 const stat=(name,value,factor=1)=>'<div class="'+(factor>1.004?'gain':factor<.996?'loss':'')+'"><small>'+name+'</small>'+value+'</div>';
 return stat('Damage',Number((g.dmg*rankPower(f)).toFixed(1))+(g.pellets>1?' × '+g.pellets:''),rankPower(f))+
  stat('Ammo',f.capacity,f.capacity/g.cap)+stat('Reload',(g.reload/f.reload).toFixed(2)+' s',f.reload)+
  stat('ADS',Math.round(3890/(g.handle.raise*f.aim))+' ms',f.aim)+stat('Recoil',delta(f.kick),1/f.kick)+
  stat('Draw',Math.round(1000*g.handle.draw/f.draw)+' ms',f.draw)
}
// Build names are player input. Insert them as text or escaped option labels.
function buildText(s){
 return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')
}
function buildOptions(id,at,compare=false){
 const list=buildsFor(id),current=equippedBuild(id);
 const option=(i,text,disabled=false)=>'<option value="'+i+'"'+(at===i?' selected':'')+(disabled?' disabled':'')+'>'+buildText(text)+'</option>';
 return (compare?option(-1,'Current setup')+option(-2,'Factory'):at===-1?option(-1,'Custom',true):'')+
  list.map((b,i)=>option(i,b.name+(compare&&i===current?'  ✓':''))).join('')
}
function buildStrip(id){
 const list=buildsFor(id),at=equippedBuild(id);
 return '<select id="buildSelect" aria-label="Load saved build" '+(!list.length?'disabled':'')+'>'+buildOptions(id,at)+'</select>'+
  '<button id="saveBuild">'+stamp('addBuild')+(list.length<BUILD_LIMIT?'Save build':'Replace')+'</button>'+
  '<button id="manageBuilds" title="Compare stats and manage saved builds">'+stamp('compare')+'Compare</button>'
}
function buildPrompt(id,mode,index,back,accept){
 const list=buildsFor(id),entry=list[index],creating=mode==='save',rename=mode==='rename',naming=creating||rename;
 const title={save:'Save build',rename:'Rename build',update:'Replace build?',delete:'Delete build?'}[mode];
 const confirm={save:'Save',rename:'Rename',update:'Replace',delete:'Delete'}[mode];
 const info=mode==='delete'?'This removes the saved copy. The fitted parts stay on your gun.':
  mode==='update'?'Replace the saved parts with your current setup. The name stays the same.':
  creating?'Saves permanent attachments on this browser. Runes and borrowed cores stay separate.':'Use a different name for each build on this gun.';
 openPanel('naming','<div class="nameBox"><small>'+guns[id].name+' &nbsp; / &nbsp; '+list.length+' of '+BUILD_LIMIT+' saved</small><h1>'+title+'</h1>'+
  (naming?'<label for="buildName">Build name</label><input id="buildName" type="text" maxlength="'+BUILD_NAME_MAX+'" autocomplete="off" spellcheck="false" placeholder="e.g. Night watch">':
  '<strong>'+buildText(entry.name)+'</strong>')+
  '<p id="buildHelp" aria-live="polite">'+info+'</p><div><button id="cancelBuild">Cancel</button><button class="paint" id="confirmBuild">'+confirm+'</button></div></div>',back,'nameScreen');
 const field=naming?$('#buildName'):null;
 const help=$('#buildHelp'),confirmButton=$('#confirmBuild');
 function validate(){
  if(!field)return true;
  const name=cleanBuildName(field.value),error=!name?'Enter a name up to '+BUILD_NAME_MAX+' characters.':buildTaken(list,name,index)?'That name is taken on '+guns[id].name+'.':'';
  help.textContent=error||info;help.className=error?'badName':'';
  field.setAttribute('aria-invalid',String(!!error));return !error
 }
 $('#cancelBuild').onclick=back;
 confirmButton.onclick=()=>{
  if(state!=='naming'||!validate())return;
  const ok=creating?saveBuild(id,field.value):rename?renameBuild(id,index,field.value):
   mode==='update'?saveBuild(id,entry.name,index):deleteBuild(id,index);
  if(ok){clack(mode==='delete'?.88:1.64);accept()}
 };
 if(field){
  field.value=rename?entry.name:'';
  field.oninput=validate;
  field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!e.repeat){e.preventDefault();confirmButton.click()}};
  field.focus();if(rename)field.select()
 }
}

// Range commands are limited to practice and routed through the same pause
// path on pointer, keyboard and touch. Edits stay local until Apply.
let rangeSetupKey;
function rangeSetup(paused=false){
 if(!practice)return;
 let {distance,motion,wall}=rangeLane;
 const a=action(),name=rangeStock?'Factory':a.buildName||'Custom',hint=k=>touchMode?'':'<kbd>'+k+'</kbd>';
 const button=(set,index,label)=>'<button data-'+set+'="'+index+'">'+label+'</button>';
 const back=paused?pause:play;
 openPanel('station','<div class="rangeBox"><header><div><small>Firing range &nbsp; / &nbsp; '+gun().name+'</small><h1>Range setup</h1></div>'+
  '<button id="rangeCompare">'+stamp('compare')+'Results '+hint('J')+'</button></header>'+
  '<div class="rangeModes">'+button('lane',0,stamp('target')+'Targets')+button('lane',1,stamp('rail1')+'Recoil wall '+hint('L'))+'</div>'+
  '<div><div class="rangeCaption">Distance from line '+hint('− / +')+'</div><div class="rangeSteps">'+rangeDistances.map(d=>button('meters',d,d+' m')).join('')+'</div></div>'+
  '<div id="moveSettings"><div class="rangeCaption">Target motion '+hint('M')+'</div><div class="rangeSteps">'+rangeSpeeds.map((v,i)=>button('motion',i,v)).join('')+'</div></div>'+
  '<div class="rangeRead"><strong>'+buildText(name)+'</strong><p id="laneTip" aria-live="polite"></p></div>'+
  '<footer><button id="rangeReset">Reset current test '+hint('Y')+'</button><button id="rangeApply" class="paint">Apply &amp; shoot</button></footer></div>',back,'rangeScreen');
 const modes=panel.querySelectorAll('[data-lane]'),steps=panel.querySelectorAll('[data-meters]'),speeds=panel.querySelectorAll('[data-motion]');
 function update(){
  for(const [buttons,key,value] of [[modes,'lane',+wall],[steps,'meters',distance],[speeds,'motion',motion]]){
   for(const b of buttons)b.setAttribute('aria-pressed',String(+b.dataset[key]===value))
  }
  $('#moveSettings').hidden=wall;
  const changed=distance!==rangeLane.distance||motion!==rangeLane.motion||wall!==rangeLane.wall;
  $('#rangeReset').disabled=changed;
  $('#rangeReset').innerHTML=(wall?'Clear wall ':'Reset test ')+hint('Y');
  $('#laneTip').textContent=wall?'Each square is 25 cm. Width and height measure the last 160 impacts. Wall shots stay out of target stats.':
   'Three targets · 165 HP each. DPS counts health removed in the last second. TTK runs from first damage to kill.';
  if(changed)$('#laneTip').textContent+=' Applying returns you to the line.'
 }
 for(const b of modes)b.onclick=()=>{wall=!!+b.dataset.lane;update()};
 for(const b of steps)b.onclick=()=>{distance=+b.dataset.meters;update()};
 for(const b of speeds)b.onclick=()=>{motion=+b.dataset.motion;update()};
 $('#rangeApply').onclick=()=>{
  if(distance!==rangeLane.distance||motion!==rangeLane.motion||wall!==rangeLane.wall)configureRange(distance,motion,wall);
  play()
 };
 $('#rangeReset').onclick=()=>{clearDrill();play()};
 $('#rangeCompare').onclick=()=>rangeCompare(()=>rangeSetup(paused));
 rangeSetupKey=k=>{
  if(k==='KeyJ')$('#rangeCompare').click();
  if(k==='KeyY')$('#rangeReset').click();
  if(k==='KeyT')$('#rangeApply').click();
  if(k==='KeyL'){wall=!wall;update()}
  if(k==='KeyM'){wall=false;motion=(motion+1)%3;update()}
  if(k==='Minus'||k==='Equal'){distance=clamp(distance+(k==='Minus'?-5:5),5,25);update()}
 };
 update()
}
function rangeCompare(back=play){
 const id=action().id,at=equippedBuild(id);
 const open=()=>back();
 open.rangeLabel=back===play?'Resume':'Range setup';
 if(rangeStock)compareBuilds(id,open,-2,at);else compareBuilds(id,open)
}
// One scale for both plots, centered on each group's bounding box.
// Build the two small vector plots only when the compared choices change.
function groupPlots(a,b){
 const extent=Math.max(8,a?.width||0,a?.height||0,b?.width||0,b?.height||0);
 const step=[1,2,5,10,20,25,50,100].find(v=>8*v>=extent),size=step*100;
 function plot(s){
  if(!s?.points?.length)return '<span>—</span>';
  let x0=6000,y0=4500,x1=0,y1=0;
  const xy=s.points.map(n=>{
   const m=abs(n)-1,x=floor(m/5000),y=m%5000;
   x0=min(x0,x);y0=min(y0,y);x1=max(x1,x);y1=max(y1,y);
   return [x,y,n>0]
  });
  let dots='',path='';
  for(const [i,[x,y,main]] of xy.entries()){
   const u=(50+100*(x-(x0+x1)/2)/size).toFixed(2),v=(50-100*(y-(y0+y1)/2)/size).toFixed(2);
   if(main&&gunPelletPath)path+=(path?'L':'M')+u+' '+v;
   dots+='<circle cx="'+u+'" cy="'+v+'" r="'+(main?2.65:1.45)+'" fill="'+(!i?'#7bf5dc':i===xy.length-1?'#fff5cf':'#ff9756')+'"/>'
  }
  return '<svg class="recoilPlot" viewBox="0 0 100 100" role="img" aria-label="'+s.count+' impacts">'+
   '<path d="M50 0V100 M0 50H100" stroke="#ffe1a348" stroke-width=".7"/>'+
   '<path d="'+path+'" fill="none" stroke="#eb9c69" stroke-width="1.1"/><g stroke="#15121e" stroke-width=".6">'+dots+'</g></svg>'
 }
 const gunPelletPath=[a,b].every(s=>!s||s.shots===s.count&&s.points?.every(n=>n>0));
 return '<div class="matchRow plotRow">'+plot(a)+'<small>'+step+' cm<br>per square</small>'+plot(b)+'</div>'
}
function resultRows(id,l,r,score){
 const latest=(i,wall)=>{
  if(!wall&&score(i)?.shots)return score(i);
  if(wall&&practice&&id===slot&&rangeLane.group&&
    (rangeStock?i===-2:i===-1||i===equippedBuild(id)))return rangeLane.group;
  return rangeRecord(id,i,wall)
 };
 const row=(key,x,y,dir,format=String)=>{
  const lead=x==null||y==null?0:Math.sign((x-y)*dir);
  const b=(v,on)=>'<b class="'+(on?'better':'')+'">'+(v==null?'—':format(v))+'</b>';
  return '<div class="matchRow statLine">'+b(x,lead>0)+'<span>'+key+'</span>'+b(y,lead<0)+'</div>'
 };
 function sheet(wall){
  const a=latest(l,wall),b=latest(r,wall);
  if(!a&&!b)return practice&&rangeLane.wall===wall?'<p class="emptyTest">'+(wall?'Fire at the recoil wall to record a group.':'Shoot a target to record your first test.')+(buildsFor(id).length?' Switch builds from Pause.':' Save a build in the Forge to keep results.')+'</p>':'';
  const same=a&&b&&!a.free&&!b.free&&a.distance===b.distance&&a.stance===b.stance&&a.stance!==3&&
   (wall?a.shots===b.shots&&a.count===b.count:a.motion===b.motion&&a.loan===b.loan&&a.mod===b.mod);
  const describe=s=>{
   if(!s?.distance)return s?'Current':'Untested';
   return s.distance+' m · '+(wall?'Grid':rangeSpeeds[s.motion])+' · '+['','Hip','ADS','Mixed'][s.stance||0]+
    (s.free?' · Off line':'')+(wall?'':'<br>'+runes[s.mod][0]+(s.loan?' + '+sockets.core[s.loan][0]:''))
  };
  const band=a&&b?same?'Matched drill':'Check conditions':wall?'Recoil wall':'Targets';
  let out='<div class="matchRow drillLine"><span>'+describe(a)+'</span><small>'+band+'</small><span>'+describe(b)+'</span></div>';
  const stat=(label,f,dir=0,fmt)=>row(label,a&&f(a),b&&f(b),same?dir:0,fmt);
  if(wall){
   out+=groupPlots(a,b)+stat('Rounds',s=>s.shots)+stat('Impacts',s=>s.count);
   for(const k of ['width','height'])out+=stat('Group '+k,s=>s.count>1?s[k]:null,-1,x=>x+' cm');
   out+='<p class="statKey">Centered groups · Up to 160 impacts, including pellets. Mint marks the first impact and ivory the last.</p>'
  }else{
   out+=stat('Peak DPS',s=>s.peak,1)+stat('Avg TTK',s=>s.kills?+(s.totalTTK/s.kills).toFixed(2):null,-1,v=>v.toFixed(2)+' s');
   out+=stat(practice?'Range hits':'Accuracy',s=>Math.round(100*s.hits/s.shots)+'% · '+s.hits+'/'+s.shots);
   out+=stat('Kills',s=>s.kills)+stat('Damage',s=>s.damage);
   out+='<p class="statKey">Latest test · 165 HP per target. Peak damage in one second, average time from first damage to kill and hits per round.</p>'
  }
  if(practice){
   const test=(i,other,side)=>{
    const d=other?.distance||rangeLane.distance,m=wall?rangeLane.motion:other?.motion??rangeLane.motion;
    return '<button data-trial="'+i+'" data-board="'+(+wall)+'" data-depth="'+d+'" data-pace="'+m+'">Test '+side+' · '+d+' m'+(wall?'':' '+rangeSpeeds[m])+'</button>'
   };
   out+='<div class="matchRow trialButtons">'+test(l,b,'left')+'<span></span>'+test(r,a,'right')+'</div>'
  }
  return out
 }
 const target=sheet(false),wall=sheet(true);
 if(!target&&!wall)return '';
 const choice=(key,label)=>'<button data-report="'+key+'">'+label+'</button>';
 return '<div class="resultTabs">'+(target?choice('targets','Target test'):'')+(wall?choice('wall','Wall group'):'')+choice('specs','Weapon stats')+'</div>'+
  (target?'<div data-sheet="targets">'+target+'</div>':'')+(wall?'<div data-sheet="wall">'+wall+'</div>':'')
}
function runTrial(id,button){
 if(!practice||state!=='builds')return;
 const data=button.dataset,i=+data.trial;
 if(i>=0&&!equipBuild(id,i))return;
 if(rangeStock!==(i===-2))toggleRangeStock();
 slot=id;
 configureRange(+data.depth,+data.pace,!!+data.board);
 if(!rangeLane.wall)newTargetSample(action());
 play();message(rangeStock?'Factory':action().buildName||'Custom',.75)
}

// Only render the column that changed. These temporary canvases share the
// normal gun and attachment buffers and disappear when the sheet closes.
function compareBuilds(id,back,left=-1,right=null){
 const g=guns[id],list=buildsFor(id),at=equippedBuild(id);
 const firstOther=list.findIndex((_,i)=>i!==at);
 if(right===null){
  right=firstOther>=0?firstOther:at>=0?at:-2;
  if(at>=0)left=right===at?-2:at
 }
 const choice=(side,n)=>'<select id="compare'+side+'" aria-label="'+side+' build">'+buildOptions(id,n,true)+'</select>';
 openPanel('builds','<div class="buildSheet"><header><div><small>'+g.name+' &nbsp; / &nbsp; '+list.length+' of '+BUILD_LIMIT+' saved</small><h1>Compare builds</h1></div>'+
  '<button id="closeBuilds">'+(back.rangeLabel||'Back to Forge')+'</button></header>'+
  '<div class="matchRow comparePick">'+choice('Left',left)+'<button id="flipBuilds" aria-label="Swap sides">'+stamp('flipBuilds')+'</button>'+choice('Right',right)+'</div>'+
  '<div class="matchRow matchGuns"><canvas id="leftGun" width="960" height="365"></canvas><small>VS</small><canvas id="rightGun" width="960" height="365"></canvas></div>'+
  '<div id="matchStats"></div><div id="buildActions"></div></div>',back,'compareScreen');
 const L=$('#compareLeft'),R=$('#compareRight');
 $('#closeBuilds').onclick=back;
 function sample(index,canvas){
  const src=index===-2?{...Object.fromEntries(fittingKeys.map(k=>[k,0])),rank:0}:
   index===-1?forge.weapons[id]:{...list[index].parts,rank:forge.weapons[id].rank};
  const f=fittingsFor(id,null,src);
  withBuild(id,f,()=>makePreview(id,0,true,canvas));
  canvas.setAttribute('aria-label',g.name+' · '+(index===-2?'Factory':index===-1?'Current setup':list[index].name));
  return f
 }
 let a,b,page=practice&&rangeLane.wall?'wall':'targets';
 function refresh(side){
  if(side!=='right')a=sample(left,$('#leftGun'));
  if(side!=='left')b=sample(right,$('#rightGun'));
  const signed=n=>n===0?'0%':(n>0?'+':'−')+Math.abs(n)+'%';
  const pct=x=>Math.round(x*100)-100;
  const spreadWeapon=g.pellets>1||id===4;
  const stats=[
   ['Damage',f=>+(g.dmg*rankPower(f)).toFixed(1),1,x=>x+(g.pellets>1?' × '+g.pellets:'')],
   ['Ammo',f=>f.capacity,1],
   ['Reload',f=>+(g.reload/f.reload).toFixed(2),-1,x=>x.toFixed(2)+' s'],
   ['ADS time',f=>Math.round(3890/(g.handle.raise*f.aim)),-1,x=>x+' ms'],
   ['Draw',f=>Math.round(1000*g.handle.draw/f.draw),-1,x=>x+' ms'],
   ['Recoil',f=>pct(f.kick),-1,signed],
   [spreadWeapon?'Spread':'Side kick',f=>pct(spreadWeapon?f.spread:f.kick*f.lateral),-1,signed],
   ['ADS move',f=>pct(f.speed),1,signed],
   ['Zoom',f=>+(Math.tan(opts.fov*PI/360)/Math.tan(opts.fov*PI/360*f.zoom)).toFixed(2),0,x=>x+'×']
  ];
  if(a.rail===3||b.rail===3)stats.push(['Headshots',f=>f.rail===3?15:0,1,signed]);
  let rows='';
  for(const [label,read,dir,format=String] of stats){
   const x=read(a),y=read(b),lead=Math.sign((x-y)*dir);
   rows+='<div class="matchRow statLine"><b class="'+(lead>0?'better':'')+'">'+format(x)+'</b><span>'+label+'</span><b class="'+(lead<0?'better':'')+'">'+format(y)+'</b></div>'
  }
  const different=Object.keys(mountLabels).filter(key=>a[key]!==b[key]);
  const selectedName=list[right]?.name;
  const score=index=>{
   if(!practice||!kit[id]?.tests)return;
   return index===-2?kit[id].tests[1]:index===-1?kit[id].tests[0]:kit[id].buildScores?.get(list[index])
  };
  const reports=resultRows(id,left,right,score);
  const notes=!forgeSaved||!rangeSaved?'Storage unavailable. Changes last for this session.':'<b>Teal</b> marks the better stat. Changes are relative to factory. Loans excluded.';
  $('#matchStats').innerHTML=reports+'<div data-sheet="specs">'+rows+'<div class="matchDiff">'+different.map(k=>'<div class="matchRow"><span>'+sockets[k][a[k]][0]+'</span><small>'+mountLabels[k]+'</small><span>'+sockets[k][b[k]][0]+'</span></div>').join('')+'</div>'+
   '<p class="statKey">'+notes+'</p></div>'+(reports&&!rangeSaved?'<p class="statKey">Storage unavailable. Measurements last for this visit.</p>':'');
  if(reports){
   const tabs=panel.querySelectorAll('[data-report]'),sheets=panel.querySelectorAll('[data-sheet]');
   function show(key){
    page=key;
    panel.classList.toggle('plotView',key==='wall'&&reports.includes('recoilPlot'));
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.report===key));
    for(const section of sheets)section.hidden=section.dataset.sheet!==key
   }
   for(const tab of tabs)tab.onclick=()=>show(tab.dataset.report);
   for(const button of panel.querySelectorAll('[data-trial]'))button.onclick=()=>runTrial(id,button);
   if(tabs.length)show(Array.from(tabs).some(tab=>tab.dataset.report===page)?page:tabs[0].dataset.report)
  }
  const equipped=right===at;
  $('#buildActions').innerHTML=(right<0?'<p>'+(list.length?'Choose a saved build on the right to equip or edit it.':'Save your first build in the Forge.')+'</p>':
   '<div><strong class="editTarget">'+buildText(selectedName)+'</strong><button id="renameBuild">Rename</button><button id="updateBuild" '+(sameParts(forge.weapons[id],list[right].parts)?'disabled':'')+' title="Replace with current setup">Replace</button><button id="deleteBuild">Delete</button></div>'+
   '<button id="equipBuild" class="paint" '+(equipped?'disabled':'')+'>'+(equipped?'Equipped':'Equip right')+'</button>');
  if(right<0)return;
  const go=()=>compareBuilds(id,back,left,right);
  $('#renameBuild').onclick=()=>buildPrompt(id,'rename',right,go,go);
  $('#updateBuild').onclick=()=>buildPrompt(id,'update',right,go,()=>back('Updated '+selectedName+'.'));
  $('#deleteBuild').onclick=()=>buildPrompt(id,'delete',right,go,()=>compareBuilds(id,back));
  $('#equipBuild').onclick=()=>{
   if(state==='builds'&&equipBuild(id,right)){clack(1.54);back(selectedName+' equipped.')}
  }
 }
 L.onchange=()=>{left=Number(L.value);refresh('left')};
 R.onchange=()=>{right=Number(R.value);refresh('right')};
 $('#flipBuilds').onclick=()=>{
  [left,right]=[right,left];L.value=String(left);R.value=String(right);refresh()
 };
 refresh()
}
// Only show the quick controls for weapons with named builds.
function quickOptions(id,range){
 if(range&&rangeStock)return '<option value="-1" disabled selected>Factory</option>'+buildsFor(id).map((b,j)=>'<option value="'+j+'">'+buildText(b.name)+'</option>').join('');
 return buildOptions(id,equippedBuild(id))
}
function quickBuilds(range){
 const items=(range?[action()]:kit).map((a,i)=>{
  if(!buildsFor(a.id).length)return '';
  return '<label><small>'+guns[a.id].name+'</small><select id="quickBuild'+i+'" aria-label="'+guns[a.id].name+' build">'+quickOptions(a.id,range)+'</select></label>'
 }).join('');
 return items?'<div class="quickBuilds">'+items+'</div>':''
}
function wireQuickBuilds(range){
 (range?[action()]:kit).forEach((a,i)=>{
  if(!buildsFor(a.id).length)return;
  const select=$('#quickBuild'+i);
  select.onchange=()=>{
   if(!equipBuild(a.id,Number(select.value)))return;
   clack(1.47);
   if(range){play();message(a.buildName)}
   else{select.innerHTML=quickOptions(a.id,false);select.blur()}
  }
 })
}
function advanceBuild(step){
 let index=slot;
 if(state==='perk'&&!buildsFor(kit[index].id).length)index=1-index;
 const a=kit[index];
 if(!cycleBuild(a.id,step)){
  if(practice)message('Save a build in the Forge  ·  G');
  return
 }
 clack(1.44);
 if(practice)message(a.buildName);
 else{
  const menu=$('#quickBuild'+index);
  menu.innerHTML=quickOptions(a.id,false);
  menu.value=String(equippedBuild(a.id))
 }
}
let rangeReturn=null;
// G opens the same workbench for the gun in hand. Normal and comparison
// mode share a profile, so editing stock never overwrites the equipped gun.
function rangeForge(id=slot){
 if(!practice)return;
 forgeSheet(guns.map(g=>g.id),rangeLoan?.wave||0,rangeLoan,setRangeLoan,(_,chosen)=>{
  if(rangeStock)toggleRangeStock();
  slot=chosen;resetRangeWeapon();
  play();message(gun().name+'   ·   Forge build')
 },id,'range')
}
function testInRange(id,ids,loan,mods,run,back){
 const restore=run?suspendSiege():null;
 const runes=ids.map((k,i)=>[k,mods?.[i]??opts.mods[i]]);
 rangeReturn=()=>{
  const borrowed=rangeLoan;
  rangeReturn=rangeLoan=null;rangeStock=false;
  if(restore)restore();else{practice=false;kit=[];siege=null;slot=0}
  back(borrowed)
 };
 start(true,false,0,null,loan);slot=id;
 for(const [k,r] of runes)kit[k].mod=r;
 announce(gun().name+'   ·   Firing range',1.3)
}
function forgeSheet(ids,n,loan,set,back,selected=0,context='siege',mods=null,category='optic',notice=''){
 if(!ready())return;
 const range=context==='range',live=context==='live';
 let pos=selected,rotation=0,pending=null,purchaseLock=false,focusKey='',tab=category;
 const done=()=>{if(state==='forge')back(loan,ids[pos])};
 const source=range?'Firing range':n?'Abbey Siege &nbsp; / &nbsp; Wave '+n:'Siege &nbsp; / &nbsp; Loadout';
 const shell='<div class="smith"><header><div><small>'+source+'</small><h1>Weapon Forge</h1></div>'+
  '<div class="bank" id="balance"></div></header><div class="workbench"><div class="benchMain">'+
  '<div id="forgeTabs"'+(range?' class="picker"':'')+'></div><div id="buildBar"></div><div class="gunStage"><canvas id="forgeModel" width="960" height="365" title="Drag to rotate"></canvas>'+
  '<div class="forgeStats" id="forgeStats"></div></div><div id="forgeLevel"></div></div>'+
  '<div class="mounts" id="mounts"></div></div><footer><p class="forgeNote" id="forgeNote" aria-live="polite"></p>'+
  (range?'':'<button id="testBuild">'+stamp('target')+'Test in range</button>')+
  '<button id="forgeDone" class="paint">'+(range?'Equip &amp; test':'Done')+'</button></footer></div>';
 openPanel('forge',shell,done,'forgeScreen');$('#forgeDone').onclick=done;
 if(!range)$('#testBuild').onclick=()=>{
  if(state!=='forge')return;
  testInRange(ids[pos],ids,loan,mods,live,value=>{
   if(loan!==value)set(value);
   forgeSheet(ids,n,value,set,back,pos,context,mods,tab)
  })
 };
 const canvas=$('#forgeModel');
 const trial=n&&!range?trialCore(n):0;
 function model(){
  if(state!=='forge'||!canvas.isConnected)return;
  const id=ids[pos];
  withBuild(id,fittingsFor(id,loan),()=>makePreview(id,rotation,true,canvas))
 }
 let drag=0;
 canvas.onpointerdown=e=>{drag=e.clientX-rotation/.012;canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return;
  rotation=(e.clientX-drag)*.012;
  if(pending===null)pending=requestAnimationFrame(()=>{pending=null;model()})
 };
 function group(key,fit,borrowed,g){
  const isCore=key==='core',sel=fit[key],catalog=sockets[key];
  let html='<div class="socketGroup"><div class="socketLabel"><small>'+mountLabels[key]+'</small><span>'+
   catalog[sel][0]+(isCore&&borrowed?' · Loan':'')+'</span></div>';
  for(let i=1;i<catalog.length;i++){
   const [label,info,limit]=catalog[i],on=i===sel,blocked=fit.rank<limit,offer=isCore&&i===trial&&blocked;
   const desc=key==='mag'&&i===1?info.replace('+33% capacity',g.cap+' → '+extendedCapacity(g)+' rounds'):
    g.pellets===1&&g.id!==4?info.replace('spread','horizontal kick'):info;
   const tag=on?(borrowed&&isCore?'On loan':'Fitted'):offer?'Try · W'+n:blocked?stamp('lock')+grade[limit]:'+';
   html+='<button type="button" data-part="'+key+i+'" class="socket '+key+i+(on?' fitted':offer?' offered':'')+'" aria-pressed="'+on+'"'+
    (blocked&&!offer&&!on?' disabled':'')+' title="'+(on?'Remove':offer?'Borrow for wave '+n:blocked?'Unlock at rank '+grade[limit]:'Equip')+' '+label+'">'+
    stamp(mountMarks[key][i])+'<span><b>'+label+'</b><em>'+desc+'</em></span><strong>'+tag+'</strong></button>'
  }
  return html+'</div>'
 }
 function render(note='',redraw=true){
  const id=ids[pos],g=guns[id],fit=fittingsFor(id,loan),r=fit.rank,cost=rankCosts[r],borrowed=loan?.id===id;
  const [skill,desc]=masterwork[id];
  const unlock=r===0?sockets.rail[3][0]:r<4?sockets.core[r][0]:skill;
  $('#balance').innerHTML=stamp('ember')+'<b>'+forge.embers+'</b> Embers';
  $('#forgeTabs').innerHTML=range?'<button aria-label="Previous weapon" data-pos="'+((pos+9)%10)+'">‹</button><div><small>'+g.kind+' &nbsp; / &nbsp; '+(id+1)+' of '+ids.length+'</small>'+g.name+'</div><button aria-label="Next weapon" data-pos="'+((pos+1)%10)+'">›</button>':
   ids.map((k,j)=>'<button data-pos="'+j+'" aria-pressed="'+(pos===j)+'"><small>'+(j?'Secondary':'Primary')+'</small>'+guns[k].name+'</button>').join('');
  $('#buildBar').innerHTML=buildStrip(id);
  const reopen=(note='')=>forgeSheet(ids,n,loan,set,back,pos,context,mods,tab,typeof note==='string'?note:'');
  $('#buildSelect').onchange=e=>{
   const mag=fit.mag;
   if(!equipBuild(id,Number(e.target.value)))return;
   focusKey='#buildSelect';clack(1.54);
   const changed=live&&mag!==1&&forge.weapons[id].mag===1&&siege.cleared!==wave;
   render(buildsFor(id)[equippedBuild(id)].name+' equipped.'+(changed?' Reload for the extra rounds.':''))
  };
  $('#saveBuild').onclick=()=>{
   if(buildsFor(id).length===BUILD_LIMIT){compareBuilds(id,reopen);return}
   buildPrompt(id,'save',-1,reopen,()=>reopen(buildsFor(id)[equippedBuild(id)].name+' saved on this browser.'))
  };
  $('#manageBuilds').onclick=()=>compareBuilds(id,reopen);
  canvas.setAttribute('aria-label',g.name+' · '+fittingKeys.filter(k=>fit[k]).map(k=>sockets[k][fit[k]][0]).join(', ')+'. Drag to rotate.');
  $('#forgeStats').innerHTML=forgeStats(g,fit);
  $('#forgeLevel').innerHTML='<div class="rankRow"><span class="gradeBar" aria-label="Rank '+r+' of 5">'+
    rankCosts.map((_,j)=>'<i class="'+(j<r?'filled':'')+'"></i>').join('')+'</span>'+
    '<small>'+(r<5?'Per rank · +5% damage · +3% reload speed':'+25% damage · +15% reload speed')+'</small></div>'+
    (r<5?'<button class="smithUpgrade" id="temper" aria-label="Upgrade to rank '+grade[r+1]+' for '+cost+' Embers. Unlock '+unlock+'" '+(forge.embers<cost?'disabled':'')+'>Upgrade '+grade[r+1]+' · '+unlock+'<span>'+stamp('ember')+cost+'</span></button>':
     '<div class="mastered">'+stamp('trophy')+' Masterwork</div>')+
    '<p class="signature"><b>Rank V &nbsp; · &nbsp; '+skill+'</b> &nbsp;'+desc+'</p>';
  $('#mounts').innerHTML='<div class="mountHead"><small>Attachments</small><span>'+fittingKeys.filter(k=>fit[k]).length+' / 7 fitted</span></div>'+
    '<div class="mountTabs">'+Object.keys(mountLabels).map(k=>'<button data-socket="'+k+'" aria-pressed="'+(k===tab)+'" class="'+(fit[k]?'installed':'')+'">'+
    stamp(mountMarks[k][fit[k]||1])+'<span>'+mountLabels[k]+'</span><em>'+sockets[k][fit[k]][0]+'</em></button>').join('')+'</div>'+group(tab,fit,borrowed,g);
  const loanCopy=loan?sockets.core[loan.core][0]+' on '+guns[loan.id].name+' for wave '+n+'.':trial&&r<sockets.core[trial][2]?'Borrow a core for one wave.':'Earn Embers in Siege.';
  $('#forgeNote').textContent=!forgeSaved?'Storage unavailable. Changes last for this session.':note||
   (tab==='core'||borrowed?loanCopy:buildsFor(id).length?'Manage saved builds in Compare.':'Save up to six builds per gun.');
  panel.querySelectorAll('[data-pos]').forEach(b=>b.onclick=()=>{
   pos=+b.dataset.pos;focusKey='[data-pos="'+pos+'"]';rotation=0;render()
  });
  panel.querySelectorAll('[data-socket]').forEach(b=>b.onclick=()=>{
   tab=b.dataset.socket;focusKey='[data-socket="'+tab+'"]';render('',false)
  });
  panel.querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>{
   const part=b.dataset.part,key=part.slice(0,-1),v=+part.slice(-1),item=sockets[key][v];
   focusKey='[data-part="'+part+'"]';
   if(key==='core'&&borrowed&&fit.core===v){
    loan=null;set(null);clack(1);render('Loan returned. Your permanent core is restored.');return
   }
   if(key==='core'&&v===trial&&item[2]>r){
    loan={id,core:v,wave:n};set(loan);clack(1.66);
    render(item[0]+' on loan to '+g.name+' for wave '+n+'. One loan per wave.');return
   }
   if(!fitWeapon(id,key,fit[key]===v?0:v))return;
   if(key==='core'&&borrowed){loan=null;set(null)}
   clack(fit[key]===v?.88:1.47);
   render(item[0]+(fit[key]===v?' removed.':' fitted to '+g.name+'.')+(live&&key==='mag'&&v===1&&fit.mag!==v?' Reload to fill the extra space.':''))
  });
  if(cost)$('#temper').onclick=()=>{
   if(purchaseLock||state!=='forge'||!upgradeWeapon(id))return;
   purchaseLock=true;setTimeout(()=>purchaseLock=false,340);
   if(borrowed&&r+1>=sockets.core[loan.core][2]){
    fitWeapon(id,'core',loan.core);loan=null;set(null)
   }
   clack(1.9);focusKey='#temper';render(g.name+' reached rank '+grade[r+1]+'. '+unlock+' unlocked.')
  };
  if(redraw)model();
  if(focusKey&&document.activeElement===document.body)panel.querySelector(focusKey)?.focus?.({preventScroll:true})
 }
 render(notice)
}
function runForge(back,n,selected=slot){
 // In the blessing screen, the next wave is the only eligible loan.
 const ids=kit.map(w=>w.id);
 forgeSheet(ids,n,validLoan(siege.loan,n,ids),setLoan,back,selected,'live',kit.map(a=>a.mod))
}

function siegeBrief(freshLoan=null){
 const c=readSiegeSave(),w=c?.nextWave||1;
 const ids=c?c.kit.map(a=>a.id):opts.slots;
 let loan=validLoan(c?c.loan:freshLoan,w,ids);
 const loanName=loan?guns[loan.id].name+' · '+sockets.core[loan.core][0]+' on loan for wave '+w:'';
 let track=bossKinds.map((id,i)=>{
  const at=(i+1)*10,cls=w>at?'past':w>at-10?'current':'';
  return '<div class="'+cls+'"><small>Wave '+at+'</small><span><svg viewBox="0 0 48 48" aria-hidden="true">'+siegeSeals[i]+'</svg></span><b>'+siegeKinds[id][0]+'</b></div>'
 }).join('');
 const resume=c?'<div class="saved"><small>Checkpoint &nbsp; / &nbsp; '+c.score.toLocaleString('en-US')+' pts</small><p>'+c.kit.map(g=>guns[g.id].name).join(' &nbsp; + &nbsp; ')+' &nbsp; · &nbsp; '+c.hp+' HP</p></div>':'';
 openPanel('siegeBrief','<div class="kicker">Survival &nbsp; / &nbsp; 50 waves</div><h1>Abbey Siege</h1>'+
  '<p class="briefCopy">Clear waves to earn Embers for permanent upgrades. Collect glowing relics for temporary buffs.</p>'+
  '<div class="siegeTrack">'+track+'</div>'+resume+'<div class="siegeStart">'+
  (c?'<button id="continueSiege" class="paint">'+icon('play')+'Continue wave '+w+'</button>':'')+
  '<button id="beginSiege" class="'+(c?'':'paint')+'">'+(c?'Start over':icon('play')+'Begin siege')+'</button></div>'+forgeButton()+
  (loanName?'<small class="onLoan">'+loanName+'</small>':'')+
  '<p class="saveNote">'+(c?'Starting over replaces this save after your first blessing.':'Each blessing saves your next wave on this device.')+'</p>',home,'siegeMenu');
 if(c)$('#continueSiege').onclick=()=>{if(ready())start(false,false,0,c)};
 $('#workshop').onclick=()=>forgeSheet(ids,w,loan,value=>{
  loan=value;
  if(c){c.loan=value;saveLoan(resumeId(c),w,value)}
 },()=>siegeBrief(loan),0,'siege',c?.kit.map(a=>a.mod));
 $('#beginSiege').onclick=()=>{if(ready())start(false,false,0,null,c?null:loan)}
}
function showBuild(back){
 let rows=siege.ranks.map((v,i)=>v?'<li><span>'+icon(perks[i][0])+perks[i][1]+'</span><b>'+v+' / '+perks[i][3]+'</b></li>':'').join('');
 openPanel('build','<div class="kicker">Abbey Siege &nbsp; / &nbsp; Wave '+wave+'</div><h1>Your build</h1>'+
  '<div class="buildGuns">'+kit.map(w=>{
   const n=siege.cleared===wave?wave+1:wave,f=fittingsFor(w.id,siege.loan?.wave===n?siege.loan:null);
   return '<div><b>'+guns[w.id].name+' &nbsp; '+grade[f.rank]+(w.buildName?'<em>'+buildText(w.buildName)+'</em>':'')+'</b><span>'+(fittingKeys.filter(k=>f[k]).map(k=>sockets[k][f[k]][0]).join(' · ')||'Factory parts')+(siege.loan?.wave===n&&siege.loan.id===w.id?' (loan)':'')+'</span></div>'
  }).join('')+'</div><small>Run blessings &nbsp; · &nbsp; '+P.hp+' / '+P.max+' HP</small>'+
  (rows?'<ul class="buildList">'+rows+'</ul>':'<p>Choose your first blessing after wave 1.</p>')+
  '<div class="boonGuide"><small>Temporary relics</small>'+boons.map((b,i)=>'<div><b style="color:'+b[2]+'">◆ &nbsp;'+b[0]+(siege.buffs[i]>0?' · '+Math.ceil(siege.buffs[i])+'s':'')+'</b><span>'+b[1]+'</span></div>').join('')+'</div>'+
  '<button id="backBuild" class="paint">Back</button>',back,'buildMenu');
 $('#backBuild').onclick=back
}
function pause(){
 if(!['play','settings','kit','build','forge','station'].includes(state))return;
 let hint=royale?'Stay inside the white circle. Loot supplies by walking over them. Sirens lure infected and explode after three seconds.':practice?(touchMode?'Test all ten weapons with unlimited reserves.':'T  Range setup   ·   J  Results   ·   G  Forge'):siege.tip;
 let retry=siege?.saved?readSiegeSave():null;
 openPanel('paused','<div class="kicker">'+(royale?'Zombie Royale  /  '+BR.alive+' alive':practice?'Firing range':'Wave '+wave+' of '+SIEGE_MAX)+'</div><h1>Paused</h1><p style="text-align:center">'+hint+'</p>'+(practice?quickBuilds(true):'')+'<div class="links"><button class="paint" id="resume">'+icon('play')+'Resume</button>'+(practice?'<button id="rangeSetup">Range setup &amp; results</button>'+forgeButton()+'<button id="compare">'+(rangeStock?'Use Forge build':'Compare with factory')+'</button><button id="select">Choose weapon</button>':siege?forgeButton()+'<button id="pack">Your build</button>':'')+'<button id="options">Settings &amp; controls</button><button id="again">Restart '+(practice?'range':retry?'wave':'run')+'</button><button id="exit">'+(practice&&rangeReturn?'Return to Forge':'Main menu')+'</button></div>'+
  (siege?'<small class="saveNote">'+(retry?'Saved at the start of wave '+wave:wave===1?'First save after wave 1':'Local saves unavailable')+'</small>':''),play);
 $('#resume').onclick=play;$('#options').onclick=()=>settings(true);$('#exit').onclick=practice&&rangeReturn?rangeReturn:home;
 $('#again').onclick=()=>royale?start(false,true,BR.drop):retry?start(false,false,0,retry):launch(practice);
 if(practice){
  wireQuickBuilds(true);
  $('#rangeSetup').onclick=()=>rangeSetup(true);
  $('#select').onclick=()=>armory(true);$('#workshop').onclick=()=>rangeForge();
  $('#compare').onclick=()=>{toggleRangeStock();play()};
  $('#again').onclick=()=>{
   const gunId=slot,mods=kit.map(a=>a.mod),stock=rangeStock;
   start(true,false,0,null,rangeLoan);slot=gunId;kit.forEach((a,i)=>a.mod=mods[i]);if(stock)toggleRangeStock()
  }
 }
 if(siege){$('#pack').onclick=()=>showBuild(pause);$('#workshop').onclick=()=>runForge(pause,wave)}
}
function choosePerk(previous=[],shown=null){
 const plan=siegePlan(wave+1),r=siege.ranks;
 let pool=shuffled(r.map((_,i)=>i).filter(i=>r[i]<perks[i][3]));
 // Prefer a fresh set on a reroll. Every offer has a damage or handling
 // choice, so a defensive streak never traps a player in a weak build.
 let fresh=pool.filter(i=>!previous.includes(i));
 if(fresh.length>=3)pool=fresh;
 const offense=pool.find(i=>[0,1,3,5,6,9,11,14].includes(i));
 if(offense!==undefined)pool.unshift(pool.splice(pool.indexOf(offense),1)[0]);
 const choices=shown||shuffled(pool.slice(0,3));
 let cards=choices.map(i=>{
  const [sym,title,tip,cap,branch]=perks[i];
  return '<button class="perk" data-perk="'+i+'"><small>'+branch+'</small>'+
   '<span class="seal">'+icon(sym)+'</span><b>'+title+'</b><p>'+tip+'</p>'+
   '<span class="rank">Rank '+(r[i]+1)+' / '+cap+'</span></button>'
 }).join('');
 let refill=wave%10===0?'Full heal':'+24 HP';
 let hint=plan.boss?'Boss   /   ':plan.elite?'Miniboss   /   ':'';
 let html='<div class="kicker">Wave '+wave+' cleared &nbsp; / &nbsp; '+refill+' &amp; ammo</div>'+
  '<h1>Choose a blessing</h1><div class="forgeAward">'+
  (siege.earned?'<span>+'+siege.earned+' Embers</span>':'')+forgeButton()+
  (siege.loan?.wave===wave+1?'<span>'+sockets.core[siege.loan.core][0]+' loan</span>':'')+
  '</div>'+quickBuilds(false)+'<div class="perks">'+cards+'</div>'+
  '<div class="nextWave"><small>Wave '+(wave+1)+' &nbsp; '+hint+plan.name+'</small><p>'+plan.hint+'</p></div>'+
  '<div class="altarActions"><button id="reroll" '+(!siege.rerolls?'disabled':'')+'>Reroll &nbsp; ×'+siege.rerolls+'</button><span>'+(touchMode?'Pick one to continue':'Select 1–3')+'</span><button id="pack">Your build</button></div>';
 openPanel('perk',html,null,'altar');wireQuickBuilds(false);
 panel.querySelectorAll('[data-perk]').forEach(b=>b.onclick=()=>{
  if(state!=='perk'||!bless(+b.dataset.perk))return;
  newWave();play()
 });
 $('#reroll').onclick=()=>{if(siege.rerolls){siege.rerolls--;choosePerk(choices)}};
 $('#pack').onclick=()=>showBuild(()=>choosePerk([],choices));
 $('#workshop').onclick=()=>runForge(()=>choosePerk([],choices),wave+1)
}

function finish(win){
 if(royale){fieldReport(win);return}
 const record=score>opts.best,c=!win&&siege.saved?readSiegeSave():null;
 opts.best=max(opts.best,score);save();toll();
 const stats=[['Score',score.toLocaleString('en-US')],['Kills',kills],['Bosses',siege.major],['Headshots',critical],['Accuracy',Math.round(100*connections/max(shotCount,1))+'%']];
 openPanel('finish','<div class="kicker">Wave '+wave+' of '+SIEGE_MAX+(record?' &nbsp; / &nbsp; New best':'')+'</div><h1>'+(win?'Dawn breaks':'You fell')+'</h1>'+
  '<p>'+(win?'All 50 waves cleared. The abbey stands.':siege.tip)+'</p>'+
  '<div class="score">'+stats.map(a=>'<div><small>'+a[0]+'</small><strong>'+a[1]+'</strong></div>').join('')+'</div><div class="links">'+
  forgeButton()+(c?'<button class="paint" id="retry">'+icon('play')+'Retry wave '+wave+'</button>':'')+
  '<button class="'+(c?'':'paint')+'" id="again">New run</button><button id="edit">Loadout</button><button id="exit">Main menu</button></div>',null,'siegeEnd');
 $('#workshop').onclick=()=>{
  const saved=readSiegeSave(),ids=saved?saved.kit.map(w=>w.id):opts.slots,n=saved?.nextWave||1;
  forgeSheet(ids,n,validLoan(saved?.loan,n,ids),value=>{
   if(saved)saveLoan(resumeId(saved),n,value)
  },loan=>siegeBrief(loan),slot,'siege',saved?.kit.map(a=>a.mod))
 };
 if(c)$('#retry').onclick=()=>start(false,false,0,c);
 $('#again').onclick=()=>siege.saved&&!win?siegeBrief():launch(false);
 $('#edit').onclick=()=>{home();armory()};$('#exit').onclick=home
}
function settings(paused=false){
 let close=paused?pause:home;
 let html='<div class="kicker">Dead at Dawn</div><h1>Settings</h1><div class="sheet">';
 for(let [k,name,minv,maxv] of [['vol','Sound volume',0,100],['sens','Hip sensitivity',25,220],['ads','ADS sensitivity',10,220],['fov','Field of view',60,100]])html+='<label class="row slider" for="'+k+'"><span>'+name+' <output for="'+k+'" id="'+k+'Val">'+opts[k]+'</output></span><input aria-label="'+name+'" type="range" min="'+minv+'" max="'+maxv+'" value="'+opts[k]+'" id="'+k+'"></label>';
 html+='<label class="row">Render quality<select id="quality">'+['Auto','High','Balanced','Performance'].map(t=>'<option '+(t===opts.quality?'selected':'')+'>'+t+'</option>').join('')+'</select></label>';
 for(let [k,name]of [['shake','Camera shake'],['autos','Auto reload'],['fps','Show FPS'],['film','Filmic lighting'],['bloom','Bloom'],['water','Harbor water & reflections']])html+='<label class="row">'+name+'<input type="checkbox" id="'+k+'" '+(opts[k]?'checked':'')+'></label>';
 html+='<div class="controls">'+(touchMode?[['Move','Stick'],['Look','Drag'],['Fire','Target'],['Toggle aim','Tap Aim'],['Select guns','Pause'],['Dash','Dash'],['Sprint','Full stick'],['Siege jump','Jump']]:[['Move','WASD'],['Look','Mouse / arrows'],['Fire','LMB / Z'],['Hold aim','RMB / X'],['Toggle aim','C'],['Reload','R'],['Inspect','V'],['Swap','Q / 1–2'],['Dash','F'],['Sprint','Shift'],['Jump','Space'],['Map','M'],['Siren bomb','G'],['Medkit','H'],['Range guns','1–0'],['Range Forge','G'],['Factory','B'],['Cycle builds','[ / ]'],['Range setup','T'],['Results','J'],['Distance','− / +'],['Motion','M'],['Recoil wall','L'],['Reset test','Y'],['Pause','Esc / P']]).map(a=>'<span>'+a[0]+'<kbd>'+a[1]+'</kbd></span>').join('')+'</div></div><button id="done" class="paint">Done</button>';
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
 const fit=inRange?kit[k].fit:fittingsFor(k),key=fit?fittingKeys.map(name=>fit[name]).join('')+fit.rank:'base';
 let html='<header><h1>'+(inRange?'Firing range':'Loadout')+'</h1><div class="tabs">'+(inRange?'':opts.slots.map((id,i)=>'<button data-tab="'+i+'" class="'+(i===active?'on':'')+'"><span>'+(i===0?'Primary':'Secondary')+'</span>'+guns[id].name+'</button>').join(''))+'</div></header><div class="arms"><div class="weapons">';
 for(let a of guns){let pos=opts.slots.indexOf(a.id);html+='<button data-gun="'+a.id+'" class="'+(a.id===k?'on':'')+'"><b>'+(inRange?(a.id+1)%10:pos<0?'':pos+1)+'</b><img alt="" src="'+previews[a.id]+'">'+a.name+'</button>'}
 if(highPreviews[k]?.key!==key)highPreviews[k]={key,image:withBuild(k,fit,()=>makePreview(k,0,true))};
 html+='</div><div class="preview"><small>'+g.kind+'</small><h2>'+g.name+'</h2><canvas width="960" height="365" id="inspect" aria-label="Drag to turn the '+g.name+' weapon model" title="Drag to rotate"></canvas><p>'+g.desc+'</p><div class="arsenalData">';
 for(let [a,b]of [['Damage',Number((g.dmg*rankPower(fit)).toFixed(1))+(g.pellets>1?' × '+g.pellets:'')],['RPM',g.rpm],['Ammo',(fit?.capacity||g.cap)+' / '+g.stock],['Reload',(g.reload/(fit?.reload||1)).toFixed(2)+' s']])html+='<div><small>'+a+'</small>'+b+'</div>';
 html+='</div><div class="runes">'+runes.map((r,i)=>'<button class="'+(i===mod?'on':'')+'" data-mod="'+i+'">'+r[0]+'</button>').join('')+'</div><div class="runeInfo">'+runes[mod][1]+'</div></div></div><footer><p>'+(inRange?'Unlimited reserves':'Choose two weapons and a rune for each.')+'</p>'+forgeButton()+'<button id="accept" class="paint">'+(inRange?'Equip':'Done')+'</button></footer>';
 openPanel('kit',html,back,'armory');
 panel.querySelectorAll('[data-gun]').forEach(b=>b.onclick=()=>{let id=+b.dataset.gun;if(inRange)localMod=kit[id].mod;else{if(opts.slots[1-active]===id)opts.slots[1-active]=k;opts.slots[active]=id;save()}k=id;draw()});
 panel.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{active=+b.dataset.tab;k=opts.slots[active];draw()});
 panel.querySelectorAll('[data-mod]').forEach(b=>b.onclick=()=>{if(inRange)localMod=+b.dataset.mod;else{opts.mods[active]=+b.dataset.mod;save()}draw()});
 $('#workshop').onclick=()=>{
  if(inRange){setRune();rangeForge(k)}
  else forgeSheet(opts.slots,0,null,()=>{},draw,active,'loadout')
 };
 function setRune(){
  if(kit[k].mod===localMod)return;
  kit[k].mod=localMod;
  rangeBook.delete(kit[k]);resetBuildScores(kit[k],true);if(k===slot)resetTargets()
 }
 $('#accept').onclick=()=>{if(inRange){setRune();play();swapping=null;requestSwap(k)}else home()};
 let img=$('#inspect'),startX,pending=null,rotation=0;
 function resetPose(){if(pending!==null)cancelAnimationFrame(pending);pending=null;let c=img.getContext('2d');c.globalCompositeOperation='copy';c.drawImage(highPreviews[k].image,0,0)}
 resetPose();
 img.onpointerdown=e=>{startX=e.clientX;img.setPointerCapture(e.pointerId)};
 img.onpointermove=e=>{if(!img.hasPointerCapture(e.pointerId))return;rotation=(e.clientX-startX)*.012;
 if(pending===null)pending=requestAnimationFrame(()=>{pending=null;if(img.isConnected&&state==='kit')withBuild(k,fit,()=>makePreview(k,rotation,true,img))})};
 img.onlostpointercapture=resetPose
 }
 draw()
}
$('#royal').onclick=deployment;$('#run').onclick=()=>siegeBrief();$('#range').onclick=()=>launch(true);$('#kit').onclick=()=>armory();$('#settings').onclick=()=>settings();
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
 let k=e.code;if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
 if(state==='naming'&&k!=='Escape')return;
 if(state==='station'&&['KeyT','KeyJ','KeyY','KeyL','KeyM','Minus','Equal'].includes(k)){
  e.preventDefault();if(!e.repeat)rangeSetupKey(k);return
 }
 if((k==='BracketLeft'||k==='BracketRight')&&(state==='perk'||practice&&state==='play')){
  e.preventDefault();if(!e.repeat)advanceBuild(k==='BracketLeft'?-1:1);return
 }
 if(e.target?.tagName==='SELECT'&&k!=='Escape')return;
 if(state!=='play'){
 if(e.repeat)return;
 if(state==='perk'&&/^Digit[1-3]$/.test(k)){panel.querySelectorAll('[data-perk]')[Number(k.slice(-1))-1]?.click();return}
 if((k==='Escape'||k==='KeyP')&&panel.querySelector('.close'))panel.querySelector('.close').click();
 else if(k==='Enter'&&state==='menu'&&!e.target.closest('button'))deployment();return
 }
 if(k==='Escape'||k==='KeyP'){if(!e.repeat)pause();return}
 e.preventDefault();keys[k]=true;if(e.repeat)return;
 if(k==='KeyR')requestReload();
 if(k==='KeyQ')requestSwap((slot+1)%kit.length);
 if(k.startsWith('Digit'))requestSwap((+k.slice(5)+9)%10);
 if(k==='KeyV'&&!aim&&!reload&&!swapping){inspect=1.08;mixFX.handle('check')}
 if(k==='KeyF')dash();if(royale&&k==='KeyM')toggleMap();if(k==='KeyH')useKit();if(k==='KeyG'){if(practice)rangeForge();else if(royale)throwBomb()}
 if(practice){
  const {distance:d,motion:m,wall:w}=rangeLane;
  if(k==='KeyB')toggleRangeStock();
  if(k==='KeyT')rangeSetup();
  if(k==='KeyJ')rangeCompare();
  if(k==='KeyY')clearDrill();
  if(k==='KeyL')configureRange(d,m,!w);
  if(k==='KeyM')configureRange(d,(m+1)%3,false);
  if(k==='Minus'||k==='Equal'){
   const next=clamp(d+(k==='Minus'?-5:5),5,25);
   if(next!==d)configureRange(next,m,w)
  }
 }
 if(k==='Space'&&P.h<=.001&&!(practice&&rangeLane.wall))P.vy=6.13;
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
hold('#jump',()=>{if(P.h<=.001)P.vy=6.13});
$('#theal').onclick=useKit;$('#tlure').onclick=throwBomb;$('#tmap').onclick=toggleMap;$('#tp').onclick=pause;$('#td').onclick=dash;$('#ta').onclick=e=>{if(!e.detail&&!e.pointerType)latchSight()};$('#tr').onclick=()=>requestReload();$('#ts').onclick=()=>requestSwap((slot+1)%kit.length);
world.addEventListener('webglcontextlost',e=>{e.preventDefault();if(state==='play')pause();toast('Graphics paused. Reload the page to restart.')});
world.addEventListener('webglcontextrestored',()=>location.reload());
home();requestAnimationFrame(frame);

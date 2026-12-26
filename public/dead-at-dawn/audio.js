// Dead at Dawn | CC0 recording sources and credits in sound-credits.txt.
// Keep mixing and its random variations independent of the simulation clock and RNG.
const mixFX=(()=>{
 const cues={"drum":[0,0,388],"pistol":[0,398,363],"marksman":[0,771,720],"smg":[0,1501,213],"lever":[0,1724,490],"triple":[0,2224,600],"burst":[0,2834,265],"double":[0,3109,710],"distant":[0,3829,775],"blast":[0,4614,970],"release":[1,0,129],"insert":[1,139,205],"round":[1,354,112],"rack":[1,476,404],"catch":[1,890,134],"slide":[1,1034,222],"ratchet":[1,1266,251],"strap":[1,1527,330],"fabric":[1,1867,315],"open":[1,2192,300],"brass":[1,2502,327],"glass":[1,2839,131],"strike":[1,2980,117],"chip":[1,3107,251],"twist":[1,3368,345],"ding":[1,3723,303],"thud":[1,4036,256],"body":[1,4302,195],"timber":[1,4507,174],"gravel":[1,4691,172],"snap":[1,4873,201],"hinge":[1,5084,244],"step0":[2,0,253],"step1":[2,263,253],"step2":[2,526,253],"wet0":[2,789,347],"wet1":[2,1146,306],"landing":[2,1462,390],"snarl":[2,1862,325],"growl":[2,2197,725],"groan":[2,2932,990],"rasp":[2,3932,639],"hiss":[2,4581,477],"rip":[2,5068,421]};
 const files=['reports.flac','hardware.flac','district.flac'],pcm=Object.create(null);
 const playing=new Set(),loads=[],busCount=26;
 let ac,master,bed,hiss,seed=0xbea7,echoAt=0,caseAt=0,alertAt=0,stepAt=0,closeAt=0,scanAt=0,deathAt=0,shotAt=0;
 const dice=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
 const jitter=(amount=.05)=>1+(2*dice()-1)*amount;
 const active=()=>ac&&!opts.mute&&Number(opts.vol)>0&&document.hidden!==true;
 // One asynchronous decode per bank. Slice at source time, so transposition
 // never draws from the next effect, even if the device resamples to 48 kHz.
 function loadBanks(){
  if(!active()||typeof fetch!=='function')return;
  files.forEach((path,i)=>{
   if(loads[i])return;
   loads[i]=fetch(path).then(r=>{if(!r.ok)throw Error(path);return r.arrayBuffer()})
   .then(b=>ac.decodeAudioData(b)).then(block=>{
    let data=block.getChannelData(0),rate=block.sampleRate;
    for(let name in cues){
     let [bank,ms,len]=cues[name];if(bank!==i)continue;
     let a=Math.round(ms*.001*rate),b=Math.round((ms+len)*.001*rate);
     let clip=ac.createBuffer(1,b-a,rate);
     clip.getChannelData(0).set(data.subarray(a,b));pcm[name]=clip
    }
   }).catch(()=>{loads[i]=null})
  })
 }
 function unlock(){
  const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
  if(!ac){
   try{ac=new Context({latencyHint:'interactive'})}catch{return}
   master=ac.createGain();bed=ac.createGain();bed.connect(master);
   const comp=ac.createDynamicsCompressor();
   comp.threshold.value=-12;comp.knee.value=8;comp.ratio.value=6;
   comp.attack.value=.002;comp.release.value=.145;
   master.connect(comp);comp.connect(ac.destination);
   hiss=ac.createBuffer(1,ac.sampleRate*1.5,ac.sampleRate);
   let n=hiss.getChannelData(0);for(let i=0;i<n.length;i++)n[i]=2*dice()-1;
   master.gain.value=0
  }
  if(ac.state==='suspended'||ac.state==='interrupted')ac.resume().catch(()=>{});
  volume();loadBanks()
 }
 function stop(v){
  let t=ac.currentTime;
  v.gain.cancelScheduledValues(t);v.gain.setTargetAtTime(0,t,.004);
  try{v.src.stop(t+.021)}catch{}
  playing.delete(v)
 }
 function flush(){
  if(!ac)return;
  for(let v of playing)stop(v);
  bed.gain.cancelScheduledValues(ac.currentTime);bed.gain.value=1;
  echoAt=caseAt=alertAt=stepAt=closeAt=scanAt=deathAt=shotAt=0
 }
 function volume(){
  if(!ac)return;
  if(opts.mute||!Number(opts.vol))flush();
  master.gain.setTargetAtTime(opts.mute?0:Number(opts.vol)*.0075,ac.currentTime,.012)
 }
 // Reserve headroom for a close attack and the player's own shot. Tiny
 // debris and off-axis reports drop first, with a short fade to avoid ticks.
 function room(priority){
  if(!active())return false;
  if(playing.size<(priority<2?17:priority<4?22:busCount))return true;
  if(priority<3)return false;
  let lowest;
  for(let v of playing)if(v.priority<priority&&(!lowest||v.priority<lowest.priority))lowest=v;
  if(lowest)stop(lowest);return !!lowest
 }
 function route(src,env,pan,priority){
  let output=env;
  if(abs(pan)>.015&&ac.createStereoPanner){
   output=ac.createStereoPanner();output.pan.value=clamp(pan,-1,1);env.connect(output)
  }
  output.connect(priority<2?bed:master);
  let voice={src,gain:env.gain,priority};playing.add(voice);
  src.onended=()=>{playing.delete(voice);src.disconnect();env.disconnect();if(output!==env)output.disconnect()}
 }
 function duck(){
  let t=ac.currentTime;
  bed.gain.cancelScheduledValues(t);
  bed.gain.setTargetAtTime(.38,t,.014);bed.gain.setTargetAtTime(1,t+.16,.105)
 }
 function cue(key,vol,rate=1,pan=0,delay=0,priority=2,cut=0){
  let clip=pcm[key];if(!clip)return false;
  if(!room(priority))return true;
  const s=ac.createBufferSource(),gain=ac.createGain();
  gain.gain.value=vol;s.buffer=clip;s.playbackRate.value=rate;
  if(cut>0){let lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=cut;lp.Q.value=.5;s.connect(lp);lp.connect(gain)}
  else s.connect(gain);
  route(s,gain,pan,priority);s.start(ac.currentTime+delay);return true
 }
 function sfx(freq,end,dur,gain,type='sine',wait=0,pan=0,priority=2){
  if(!room(priority))return;
  let t=ac.currentTime+wait,env=ac.createGain(),osc,src;
  if(type==='noise'||type==='bandpass'){
   osc=ac.createBufferSource();osc.buffer=hiss;src=ac.createBiquadFilter();
   src.type=type==='noise'?'lowpass':'bandpass';src.Q.value=.82;osc.connect(src)
  }else{osc=src=ac.createOscillator();osc.type=type}
  src.frequency.setValueAtTime(freq,t);src.frequency.exponentialRampToValueAtTime(max(18,end),t+dur);
  env.gain.setValueAtTime(.0001,t);env.gain.exponentialRampToValueAtTime(gain,t+.002);
  env.gain.exponentialRampToValueAtTime(.0001,t+dur);src.connect(env);route(osc,env,pan,priority);
  if(osc.buffer)osc.start(t,dice()*.21);else osc.start(t);osc.stop(t+dur+.01)
 }
 function clack(s=1,v=.25){
  if(!cue(s>1.75?'catch':s>1?'round':'release',v*.74,s*.82*jitter(),.09)){
   sfx(6500*s,480,.072,v,'bandpass');sfx(820*s,270*s,.041,v*.48,'triangle')
  }
 }
 function handle(gesture){
  if(!active())return;
  if(gesture==='draw'){cue('fabric',.119,1.1*jitter(),.22);clack(1.37,.19)}
  else if(gesture==='check')cue('strap',.126,.92*jitter(),.14);
  else if(gesture==='aim')cue('fabric',.077,1.64*jitter(),.16);
  else if(!cue('strap',.14,1.11*jitter(),-.24))clack(.75)
 }
 const mechanisms=[
  ['catch','ratchet','insert','twist','hinge'],['release','slide','insert','hinge','round'],
  ['hinge','open','insert','slide','snap'],['strap','slide','round','ratchet','catch'],
  ['release','slide','insert','snap','catch'],['catch','open','insert','hinge','ratchet'],
  ['release','open','round','hinge','snap'],['release','open','insert','snap','slide'],
  ['glass','twist','insert','ding','catch'],['catch','open','round','hinge','snap']
 ];
 function reloadStage(g,phase){
  if(!active())return;
  let rate=[.93,1.26,.88,1.19,1.17,.86,.97,1.1,1.16,.83][g.id]*jitter(.04)*min(1.24,sqrt(loadMult));
  let k=mechanisms[g.id][phase];
  if(!cue(k,[.177,.31,.34,.32,.16][phase],rate,phase===2?-.16:.12,0,4))clack(rate);
  if(phase===1)cue('fabric',.127,.92,-.28,.012);
  if(phase===2&&g.pellets>1)for(let i=1;i<weaponCap()-reload.old;i++)cue('round',.21,rate*jitter(.07),-.15+i*.145,.068*i,3);
  if(phase===3){cue('thud',.23,rate,0,.02);if(g.id===8)sfx(185,1080,.34,.09,'triangle')}
 }
 const reports=['drum','pistol','marksman','','smg','lever','triple','burst','','double'];
 const pitches=[.91,1.14,.87,1,1.2,.85,.99,1.06,1,.88];
 // Precedence effect. Place the early return on the side of the closest
 // reflecting facade. Probe at most five times a second, never per pellet.
 function reflection(loud){
  let now=ac.currentTime;
  if(now<echoAt)return;
  echoAt=now+(loud?.34:.2);
  let near=18,side=0;
  for(let b of walls){
   if(b.h<1.48)continue;
   let x=clamp(P.x,b.x-b.w,b.x+b.w)-P.x,z=clamp(P.z,b.z-b.d,b.z+b.d)-P.z,d=x*x+z*z;
   if(d>=near*near)continue;
   near=sqrt(d);side=(x*cos(P.yaw)+z*sin(P.yaw))/max(.1,near)
  }
  cue('distant',(loud?.166:.084)*(1.14-near*.028),jitter(.075)*.88,.73*side,.036+near*.0058,1,2050+near*97)
 }
 function boom(g){
  if(!active())return;
  const id=g.id,rate=pitches[id]*jitter(.036),heavy=id===2||id===5||g.pellets>1;
  if(action().fit?.muzzle===1){
   // A short, filtered report leaves the moving action audible.
   const sample=reports[id]||(id===3?'timber':'rip');
   cue(sample,.24,rate*1.13,0,0,5,heavy?1230:1580);
   sfx(heavy?181:236,58,heavy?.147:.091,heavy?.26:.17,'sine',0,0,4);
   sfx(2100,420,.077,.116,'bandpass',.003);
   cue(id===3?'ratchet':id===8?'glass':'slide',.113,rate*1.25,.15,.027,2)
  }else if(id===3){
   cue('slide',.42,1.42*rate,.13,0,4);cue('timber',.26,1.24*rate,.1,.008);
   sfx(392*rate,61,.258,.23,'triangle',.003,0,4);sfx(3900,420,.206,.26,'bandpass',.009);
   cue('ratchet',.105,1.24,-.14,.144,1)
  }else if(id===8){
   cue('rip',.122,2.22*rate,.11,0,4);sfx(1160*rate,99,.128,.071,'sawtooth',0,0,4);
   sfx(4460,790,.126,.23,'bandpass');sfx(139,42,.167,.24)
  }else{
   const level=[.71,.77,.89,0,.59,.78,.86,.65,0,.91][id];
   if(!cue(reports[id],level*jitter(.035),rate,0,0,5)){
    sfx(9750,137,.148/rate,.72,'noise');sfx(765*rate,82,.33/rate,.64,'bandpass',.014)
   }
   sfx((heavy?148:203)*rate,heavy?33:49,heavy?.34:.184,heavy?.61:.39,'sine',.004,0,4);
   reflection(heavy);
   if(id===5)cue('rack',.24,1.16,.21,.135);
   else if(id===2)cue('ratchet',.18,.93,-.23,.189);
   else if(g.pellets===1)cue(id===1?'slide':'strike',.102*rate,jitter(.085)*rate,.22,.031,1)
  }
  let left=action().ammo;
  if(!left)cue(id===8?'ding':'snap',.28,.88*rate,.13,.082,4);
  else if(weaponCap()>=6&&left<=Math.ceil(weaponCap()*.16)){
   // The follower grows more audible as the magazine empties.
   cue(id===8?'glass':'round',.24-.028*left,1.67-left*.109,.21,.044,3)
  }
 }
 function toll(){
  for(let [f,a] of [[148,.28],[294,.115],[353,.058],[616,.039],[943,.031]])sfx(f,f*.985,2.3,a);
  sfx(2100,190,.151,.25,'noise')
 }
 function whoosh(){sfx(200,1700,.28,.33,'bandpass');sfx(280,50,.27,.16,'sine');cue('fabric',.125,1.33,-.13)}
 function hitSnd(crit){
  if(!active())return;
  if(!cue('body',crit?.415:.32,jitter(.1)*(crit?1.26:1.06),0,.029,4))sfx(3350,450,.094,.21,'bandpass');
  if(crit)cue('glass',.255,1.23,0,.051,4);
  sfx(crit?1750:750,380,.096,crit?.145:.087,'triangle',.034,0,3)
 }
 function position(x,z){
  let dx=x-P.x,dz=z-P.z,d=hypot(dx,dz),side=(dx*cos(P.yaw)+dz*sin(P.yaw))/max(.1,d);
  return {d,pan:side*.93,rear:dx*sin(P.yaw)-dz*cos(P.yaw)<0}
 }
 function spatial(e,key,gain,pitch,priority,falloff,wait=0){
  let {d,pan,rear}=position(e.x,e.z),clear=d<1.1||los(eye(),point(e,1.18));
  let level=gain/(1+(d/falloff)**1.55)*(clear?1:.46);
  if(level<.014)return;
  let cut=clear?(rear?4650:max(3200,17200-d*535)):1150;
  if(!cue(key,level,pitch,pan,wait,priority,cut))sfx(736,63,.25,level*.65,'bandpass',wait,pan,priority)
 }
 function killSound(e,crit){
  if(!active()||ac.currentTime<deathAt)return;deathAt=ac.currentTime+.09;
  cue('thud',.245,.85,0,.055,3);
  if(!practice&&(!royale||e.kind!==5)&&distance(e,P)<7)spatial(e,'snarl',.165,crit?.75:.58,1,5,.045)
 }
 function damage(x,z,broken){
  let {pan}=position(x,z);
  sfx(227,34,.42,.37,'sine',0,pan*.34,4);sfx(1300,60,.35,.293,'noise',0,pan,4);
  cue('body',.32,.78*jitter(),pan,0,4);
  if(broken){cue('strike',.36,.83,pan,.01,4);cue('glass',.37,.7,-pan*.5,.031,4)}
 }
 function crack(type,p){
  if(!active())return;
  let {pan,d}=position(p[0],p[2]),wait=min(.11,.015+d/350),rate=jitter(.112);
  if(type==='keg'){
   let a=1/(1+d*.044);
   if(!cue('blast',.91*a,rate,pan,wait,4))sfx(2500,98,1.1,.94*a,'noise',wait,pan);
   sfx(164,23,.68,.81*a,'sine',wait,pan*.5,4);return
  }
  let key=type==='metal'?'chip':type==='box'||type==='wood'?'timber':type==='water'?'wet1':'gravel';
  if(!cue(key,.31/(1+d*.047),rate*(key==='wet1'?1.42:1),pan,wait,2))sfx(3270,180,.13,.15,'bandpass',wait,pan);
  if(type==='metal')cue('ding',.12/(1+d*.043),1.73*rate,pan,wait+.017,1)
 }
 function casing(p,shell){
  if(!active()||ac.currentTime<caseAt)return;
  caseAt=ac.currentTime+.135;
  let {pan,d}=position(p[0],p[2]);if(d>9)return;
  let wet=royale&&inPuddle(p[0],p[2]);
  cue(wet?'wet0':shell?'round':'brass',.122/(1+d*.17),jitter(.145)*(wet?1.82:shell?.84:1.39),pan,0,1)
 }
 function step(land=false){
  if(!active()||(!land&&ac.currentTime<stepAt))return;stepAt=ac.currentTime+.147;
  let foot=floor(stride/PI),wet=royale&&inPuddle(P.x,P.z);
  if(land)cue('landing',.239,jitter(),0,0,3);
  if(!land||wet){
   if(!cue(wet?'wet'+(foot%2):'step'+(foot%3),(.083+.084*moveSpeed)*(land?1.36:1),jitter(.094)*(.93+moveSpeed*.12),foot%2?-.111:.111,0,1))
    sfx(219,69,.12,.139,'noise')
  }
 }
 function rival(e,miss){
  if(!active())return;
  let {d,pan}=position(e.x,e.z);
  if(d>32||d>15&&shotAt>ac.currentTime)return;
  shotAt=ac.currentTime+.105;
  spatial(e,d>13?'distant':e.id%2?'burst':'pistol',.63,.89*jitter(.086),d<9?3:1,9,d/350);
  if(miss){
   // Pass-by sound runs across the listener, following the actual tracer.
   let near=position(miss[0],miss[2]);
   if(near.d<1.7&&abs(miss[1]-P.h-1.55)<1.35){
    duck();sfx(4500,690,.196,.19,'bandpass',.009,pan,4);
    cue('hiss',.134,2.3,near.pan,.032,3)
   }
  }
 }
 function warn(e){
  if(!active())return;
  let d=distance(e,P),t=ac.currentTime;
  if(d>13||t<alertAt&&d>2.7||t<closeAt)return;
  alertAt=t+.38;closeAt=t+.105;
  if(d<5)duck();
  let kind=e.kind;
  let sound=kind===1?'snarl':kind===2||kind===4?'growl':kind===3?'hiss':e.id%2?'rasp':'snarl';
  spatial(e,sound,.44,jitter(.09)*(kind===1?1.13:kind===2||kind===4?.68:.9),d<6?5:3,7)
 }
 // Probe a small neighborhood at 12 Hz. Track actual movement so stalled
 // actors stay quiet. Only two sets of nearby feet compete for the mix.
 function listen(){
  if(!active()||practice||time<scanAt)return;scanAt=time+.083;
  let a=null,b=null,d1=145,d2=145;
  for(let e of enemies){
   if(e.dead||e.appear<.3||e.wind>0||(!royale&&e.kind===1))continue;
   let d=(e.x-P.x)**2+(e.z-P.z)**2;if(d>=145)continue;
   let moved=(e.x-e.heardX)**2+(e.z-e.heardZ)**2;
   e.heardX=e.x;e.heardZ=e.z;
   if(!(moved>.0016)||d>=d2)continue;
   if(d<d1){b=a;d2=d1;a=e;d1=d}else{b=e;d2=d}
  }
  if(a)footfall(a);
  if(b&&d2<75)footfall(b)
 }
 function footfall(e){
  if(time<e.footAt)return;
  const human=royale&&e.kind===5,runner=e.kind===1||!royale&&(e.kind===4||e.kind===7),d=distance(e,P);
  e.footAt=time+(runner?.29:human?.38:.54)*jitter(.093);
  let wet=royale&&inPuddle(e.x,e.z),key=(wet?'wet':'step')+(e.footNo=(1+(e.footNo||0))%(wet?2:3));
  if(d<3.6)duck();
  spatial(e,key,human?.28:.243,(human?1:runner?1.12:.91/e.s)*jitter(.078),d<6?4:2,5);
  if(!human&&d<8&&ac.currentTime>=alertAt&&time>=(e.voiceAt||0)){
   alertAt=ac.currentTime+1.36;e.voiceAt=time+3+dice()*2;
   spatial(e,['growl','rasp','groan','hiss','groan','rasp','growl','hiss','rasp','hiss','groan','growl','growl'][e.kind],.216,(runner?1.15:.92/e.s)*jitter(.09),3,5,.028)
  }
 }
 return {unlock,volume,flush,sfx,clack,boom,toll,whoosh,hitSnd,crack,handle,reloadStage,step,casing,warn,rival,damage,listen,killSound}
})();
const {unlock,volume,sfx,clack,boom,toll,whoosh,hitSnd,crack}=mixFX;

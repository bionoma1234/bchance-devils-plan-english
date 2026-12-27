const goldUI='#ffcb7b',cream='#fff0cf',verm='#ff4b42',uiInk='#190e20';
let fr=60,avg=16.67,elapsed=0,frameCount=0,lastStamp=0,angle=0;
function paintGun(){
 const a=action(),g=gun(),i=g.id,h=weaponMotion[i],sw=swapping?.t||0,stow=!!swapping&&sw<.49;
 // A canceled reload stows directly from the current hand placement.
 const service=stow?swapping.previous:reload,r=service?.t||0,old=service?.old??a.ammo;
 const cap=weaponCap(a),fill=r&&r<=.51?min(cap,old+(practice?cap:a.stock)):a.ammo;
 const cycle=clamp(a.age/min(.51,60/(g.rpm*rateMult))),compact=i===1||i===4;
 const drop=stow?span(sw,.032,.485):sw?1-span(sw,.492,.897):0;
 if(drop>.999){muzzle=null;return}
 const steady=1-zoom,arc=4*steady*zoom,soft=opts.shake?1:.32;
 const study=sin((stow?swapping.inspection||0:inspect)*PI/1.08);
 const work=r?span(r,0,old?.194:.223)*(1-span(r,old?.717:.776,1)):0;
 const carry=P.sprint*steady*(1-work)*(1-study),mount=h.aim;
 // The sights follow a curved shoulder path. All offsets reach zero at
 // full ADS, with the established optic height locked to the center.
 let x=(compact?.257:i===0?.362:.318)*steady+arc*mount[0];
 const sight=a.fit?.optic?models[i].glass.height:models[i].sight;
 let y=lerp(i===0?-.333:-.284,-sight,zoom)-arc*mount[1];
 let z=-.696+(compact?-.018:0)+.071*zoom-abs(mount[1])*arc;
 let ax=.087*steady-.028*arc,ay=.221*steady+mount[0]*arc,az=(-.054+(i===3?.07:0))*steady+mount[2]*arc;
 if(carry){
  const p=h.run;
  x=lerp(x,p[0],carry);y=lerp(y,p[1],carry);z=lerp(z,p[2],carry);
  ax=lerp(ax,p[3],carry);ay=lerp(ay,p[4],carry);az=lerp(az,p[5],carry)
 }
 if(r){
  const pose=h.load;
  x=lerp(x,pose[0],work);y=lerp(y,pose[1],work);z=lerp(z,pose[2],work);
  ax=lerp(ax,pose[3],work);ay=lerp(ay,pose[4],work);az=lerp(az,pose[5],work);
  // Pull free, seat, close, and relax. The small secondary impulses
  // match the latch, insertion, and closing sounds at .24, .51 and .746.
  const tug=motionPulse(r,.159,.251,.421),seat=motionPulse(r,.462,.53,.642);
  const close=motionPulse(r,.665,.751,.866),settle=motionPulse(r,.759,.882,.976);
  const force=old?.65:1,hinge=g.pellets>1;
  x+=.029*tug-.019*seat+mount[0]*close;
  y+=.012*tug+.024*seat-(hinge?.056:.021)*close*force+.013*settle;
  z+=.03*tug-.027*seat+.039*close*force;
  ax+=(hinge?.122:.049)*tug-.032*seat-(hinge?.16:.055)*close*force+.032*settle;
  ay+=.036*(tug-seat)-.03*close;
  az+=pose[5]*(.112*tug-.17*seat+.092*close)
 }
 const phase=stride+mount[2],side=sin(phase),beat=cos(phase*2),land=P.land*steady;
 const bob=soft*moveSpeed*steady*(1-.71*work)*(1-drop),sway=steady*(1-work);
 const offset=shotKick*(opts.shake?1:.54)*(1-.9*zoom),roll=P.drift*(opts.shake?1:.54)*(1.06-.77*zoom);
 x+=side*(.019+.022*carry)*bob+(swayX+sin(time*1.92)*.004)*sway-.152*study;
 y+=(beat*(.013+.013*carry)-.008*abs(side)*carry)*bob+(swayY+sin(time*2.32)*.004)*sway+offset*.14-.046*land*soft+.092*study;
 z+=offset*.68-.345*study+(.012*beat*bob-.022*land)*soft;
 ax+=offset*1.11+.114*study+.042*land*soft+.037*carry*bob*sin(phase*2);
 ay+=-roll*.4+side*bob*(.021+.016*carry)+.754*study;
 az+=-roll+(side*.031+.055*carry*cos(phase))*bob+shake*steady*.13*sin(time*107)*soft+.47*study+sin(cycle*PI)*.026*steady;
 if(sw||cinema>0){
  const d=sw?drop:clamp(cinema*2)*steady,path=h.swap,arc=d*(1-d)*4;
  // Stow down and away. The incoming barrel leads the grip on the
  // reverse stroke and settles before the trigger becomes available.
  x+=path[0]*d+(stow?.063:-.053)*arc;
  y=lerp(y,-.913,d);z-=d*.051;
  ax=lerp(ax,-.364,d)+(stow?-.068:.072)*arc;
  ay+=path[2]*arc*.68;
  az+=path[3]*d+(stow?-1:1)*path[1]*arc*.6;
  if(!stow&&sw){const catchUp=motionPulse(sw,.826,.926,1);y+=.014*catchUp;ax+=.027*catchUp}
 }
 if(ratio<.94){x*=.62;ay*=.63;z-=.085}
 gl.clear(gl.DEPTH_BUFFER_BIT);gunVP=proj(1.13+clamp(1.35-ratio,0,.9)*.61,ratio,.013);pass(gunVP,[0,0,0],1,flash/.094*(a.fit?.muzzle===1?.1:1));
 const mat=M(x,y,z,ax,ay,az);
 muzzle=project(gunVP,gunPose(i,mat,a.ammo,cycle,r,true,old,fill))
}
// Sphere/clip-plane tests before building transforms. The scale of each
// side plane depends on the live scope zoom, FOV and screen aspect.
let clipSide,clipTop,fxScale,leanFX;
function effectVisible(p,r,threshold=0){
 const v=viewProj,x=p[0],y=p[1],z=p[2],w=v[3]*x+v[7]*y+v[11]*z+v[15];
 return w+r>.025&&w*threshold<r*fxScale&&
  abs(v[0]*x+v[4]*y+v[8]*z+v[12])<=w+r*clipSide&&
  abs(v[1]*x+v[5]*y+v[9]*z+v[13])<=w+r*clipTop
}
// Pack flying chips into one reusable buffer. Keep the larger spent cases as distinct meshes.
const debrisBuffer=new Float32Array(205*36*10),debrisCorners=new Float32Array(24);
const stoneSpark=col(0xffbd54),criticalSpark=col(0xffd575);
function drawDebris(){
 let index=0,b=debrisBuffer,u=debrisCorners;
 for(let f of splinters){
 let t=f.size*min(1,f.t*7),ang=f.t*f.spin,c=f.color;
 let heat=!leanFX&&(c===stoneSpark||c===criticalSpark)?clamp((.205-f.start+f.t)*7):0;
 if(!effectVisible(f.p,t*1.72+heat*.09,leanFX?.9:.32))continue;
 if(f.casing){(f.casing===1?brassMesh:shellMesh).draw(M(...f.p,ang,f.t*5,ang,t));continue}
 // Hot flecks taper into tumbling chips in the existing depth-tested batch.
 let m=M(...f.p,ang,f.t*5,ang,t*.5,t*.5*f.long,t*.5);
 if(heat){
  for(let k=0;k<3;k++){
   m[k]*=1-.55*heat;m[k+8]*=1-.55*heat;
   m[k+4]=m[k+4]*(1-heat)+f.v[k]*.018*heat
  }
 }
 for(let i=0;i<8;i++){let p=corner[i];for(let j=0;j<3;j++)u[i*3+j]=p[0]*m[j]+p[1]*m[j+4]+p[2]*m[j+8]+m[j+12]}
 for(let i=0;i<6;i++){let a=boxFaces[i],k=.74+(i%3)*.13,red=c[0]*k,green=c[1]*k,blue=c[2]*k;
 for(let j=0;j<6;j++){let v=a[j<3?j:j===3?0:j-2],q=v*3;
 b[index++]=u[q];b[index++]=u[q+1];b[index++]=u[q+2];b[index++]=0;b[index++]=1;b[index++]=0;
 if(heat&&corner[v][1]>0){b[index++]=red+heat*.24;b[index++]=green+heat*.34;b[index++]=blue+heat*.46}
 else{b[index++]=red;b[index++]=green;b[index++]=blue}
 b[index++]=1
 }}}
 if(index){chunkMesh.len=index/10;gl.bindBuffer(gl.ARRAY_BUFFER,chunkMesh.buf);gl.bufferData(gl.ARRAY_BUFFER,b.subarray(0,index),gl.DYNAMIC_DRAW);chunkMesh.draw()}
}
// [tracer, flash, radiance] indexed by the weapon's core socket.
const cellLight=[null,[[.11,.58,1],'#53baff','58,147,255'],
 [[1,.36,.055],'#ff7a2b','255,91,15'],[[.22,1,.73],'#74ffdc','68,255,178']];
const forgeNumerals=['','  ·  I','  ·  II','  ·  III','  ·  IV','  ·  V'];
// The warning rings are real depth-tested geometry, so they stay on
// the courtyard floor and disappear behind cover. Share the geometry
// across every active cast and every wave of the siege.
let siegeRing,sealMesh,gemMeshes,relicGlow;
function makeSiegeFX(){
 if(siegeRing)return;
 siegeRing=new Mesh();sealMesh=new Mesh();
 for(let k=0;k<48;k++){
  let p=(d,r)=>[cos(d*T/48)*r,0,sin(d*T/48)*r];
  siegeRing.quad(p(k,1),p(k,.951),p(k+1,.951),p(k+1,1),0xff6633,1);
  if(k%3===0){
   sealMesh.quad(p(k,.92),p(k,.87),p(k+2,.87),p(k+2,.92),0xffdf82,1);
   sealMesh.tri(p(k+.5,.94),p(k+1,.77),p(k+1.5,.94),0xffdd99,1)
  }
 }
 siegeRing.bake();sealMesh.bake();
 relicGlow=boons.map(b=>[b[3]>>16&255,b[3]>>8&255,b[3]&255].join(','));
 gemMeshes=boons.map(b=>{
  const m=new Mesh(),c=b[3];
  for(let k=0;k<6;k++){
   const v=t=>[.233*cos(t*T/6),.014,.233*sin(t*T/6)],a=v(k),z=v(k+1);
   m.tri(a,[0,.418,0],z,k%2?c:light,k%2?1:0);
   m.tri(a,z,[0,-.351,0],c,k%2);
   m.tube(a,z,.021,gold,5,.021,2)
  }
  m.cyl(0,.521,0,.058,.187,light,4,.002,1);return m.bake()
 })
}
function drawSiegeFX(){
 makeSiegeFX();
 for(let a of siege.hazards){
  const c=col(a.color);
  siegeRing.draw(M(a.x,.064,a.z,0,0,0,a.r),c);
  if(!a.ring)sealMesh.draw(M(a.x,.069,a.z,0,time,0,a.r*(.2+.86*(1-a.t/a.max))),c)
 }
 for(let e of enemies){
  if(!e.wind||e.dead)continue;
  const q=1-e.wind/e.castTime;
  if(e.kind===7){
   const r=e.elite?3.9:2.72;
   siegeRing.draw(M(e.x,.064,e.z,0,0,0,r));sealMesh.draw(M(e.x,.075,e.z,0,-time,0,r*q))
  }
  if(e.kind===4){
   const l=e.elite?10.58:8.28;
   for(let d of [-.5,.5]){
    let x=e.x+d*cos(e.heading),z=e.z-d*sin(e.heading);
    boltMesh.draw(axis([x,.083,z],[x+l*sin(e.heading),.083,z+l*cos(e.heading)],.018+.016*q),col(0xff5726))
   }
  }
  if(e.kind===8){
   const p=point(e,1.37),v=norm([e.lockX-e.x,e.lockH+1.19-p[1],e.lockZ-e.z]);
   let d=raySolid(p,v,34).t;
   boltMesh.draw(axis(p,add(p,times(v,d)),.011+q*.012),col(0xff3662))
  }
 }
}
function siegeOverlay(E){
 let closest=11,drop=null;
 for(let a of power){
  if(a.boon==null)continue;
  const d=distance(P,a);
  if(d<closest&&los(E,[a.x,.74,a.z])){drop=a;closest=d}
 }
 if(drop){
  const p=project(viewProj,[drop.x,1.32,drop.z]),b=boons[drop.boon];
  if(p&&p[2]>1&&p[0]>41&&p[0]<W-41&&p[1]<H*.82){
   ctx.save();ctx.shadowBlur=4;ctx.shadowColor='#080a10';
   label(b[0].toUpperCase(),p[0],p[1],clamp(H*.017,12,18),b[2]);ctx.restore()
  }
 }
}
// The newest relic lights up once on collection. Keep the pulse at
// the edge of the view, away from hit confirmation and sight marks.
let relicRight=0,relicBottom=0;
function relicTimers(sc,m,top){
 let count=0;
 for(const t of siege.buffs)if(t>0)count++;
 if(!count){relicRight=relicBottom=0;return}
 const compact=H<470,step=compact?17:max(18,25*sc);
 const columns=W>=540&&count>4&&top+step*count>H*.49;
 const rows=columns?Math.ceil(count*.5):count;
 const w=max(96,115*sc),size=max(10,12*sc);
 relicRight=m+(columns?w*2+5:w);relicBottom=top+rows*step;
 let idx=0;
 for(let i=0;i<boons.length;i++){
  const t=siege.buffs[i];if(t<=0)continue;
  const b=boons[i],x=m+(idx>=rows?w+5:0),y=top+(idx++%rows)*step;
  const q=clamp(t/(b[4]+2*siege.ranks[10])),pulse=siege.pulseId===i?siege.pulse:0;
  ctx.fillStyle='#100b18cb';ctx.fillRect(x,y-step*.42,w,step*.84);
  ctx.fillStyle=b[2];ctx.fillRect(x,y+step*.38,w*q,2*sc);
  if(pulse>0){
   ctx.globalAlpha=pulse*.26;
   ctx.fillRect(x,y-step*.42,w,step*.84);
   ctx.globalAlpha=pulse;
   const d=(1-pulse)*step*.43;
   ctx.lineWidth=1.5;ctx.strokeStyle=b[2];
   ctx.beginPath();ctx.arc(x+w*q,y+step*.38,d,0,T);ctx.stroke();
   ctx.globalAlpha=1
  }
  label(b[0].toUpperCase(),x+4*sc,y,size,b[2],'left');
  label(Math.ceil(t)+'s',x+w-4*sc,y,size,t<=2?goldUI:cream,'right')
 }
}
// Reserve room for the timers and touch pause button on smaller screens.
function statusLabel(text,x,y,size,c,font='sans'){
 if(siege){
  const l=(y<relicBottom?relicRight:0)+9,r=W-(touchMode?W*.03+48:9);
  const half=min((r-l)*.5,text.length*size*.395);
  x=clamp(x,l+half,r-half);
  label(text,x,y,size,c,'center',font,'bold',2*min(x-l,r-x))
 }else label(text,x,y,size,c,'center',font)
}
// Buff time always refers to simulation seconds. Pausing freezes it.
function siegeHud(sc,m,pad,bottom){
 const narrow=W<610,mid=W*.5,champ=siege.boss,active=champ&&!champ.dead;
 // Give the boss its own row when a late-wave score crowds the center.
 const stacked=active&&W<460;
 label('WAVE  '+wave+' / '+SIEGE_MAX,m,pad,21*sc,cream,'left','serif');
 label((enemies.length+queue.length)+' LEFT',m,pad+23*sc,14*sc,goldUI,'left');
 label(score.toLocaleString('en-US'),W-m,pad,25*sc,cream,'right','serif');
 label('SCORE',W-m,pad+23*sc,13*sc,goldUI,'right');
 if(active){
  const bar=min(315*sc,W*(stacked?.56:narrow?.378:.36)),y=pad+(stacked?64:9)*sc;
  const name=champ.name.toUpperCase(),c=champ.phase2?'#ff6531':champ.elite?goldUI:'#ff4843';
  label(name,mid,y-13*sc,min(16*sc,bar/(name.length*.71)),cream,'center','serif');
  ctx.fillStyle='#180d20';ctx.fillRect(mid-bar/2-2,y-2,bar+4,12*sc);
  ctx.fillStyle=c;ctx.fillRect(mid-bar/2,y,bar*clamp(champ.hp/champ.max),7*sc);
  ctx.fillStyle='#140b17';ctx.fillRect(mid-1,y,2,7*sc);
  if(champ.phase2)label('ENRAGED',mid,y+20*sc,max(10,12*sc),goldUI)
 }else if(!touchMode&&!narrow)label('ESC   /   PAUSE',mid,pad,12*sc,'#ffe3c4');
 relicTimers(sc,m,pad+(stacked?108:50)*sc);
 if(siege.ward>0||siege.revive){
  label((siege.ward?'+'+siege.ward+' SHIELD  ':'')+(siege.revive?'+1 LIFE':''),
   m,bottom-65*sc,max(11,13*sc),'#8fe7ff','left')
 }
 let alert=siege.ice>0?'CHILLED':'';
 for(let zone of siege.hazards){
  const d=distance(P,zone);
  if(!zone.ring&&d<zone.r){alert='MOVE';break}
  if(zone.ring&&d>=zone.r-.2&&d-zone.r<6&&!zone.hit&&P.h<.38)alert='JUMP'
 }
 if(!alert)for(let e of enemies){
  if(e.wind>0&&e.kind===7&&squareD(P,e)<(e.elite?16:8)){alert='DASH';break}
  if(e.wind>0&&(e.kind===4||e.kind===8)&&hypot(e.lockX-P.x,e.lockZ-P.z)<.84){alert='SIDESTEP';break}
 }
 if(alert){
  const x=mid,y=H*.5-74*sc;
  ctx.fillStyle='#380f1ae6';ctx.fillRect(x-56*sc,y-13*sc,112*sc,26*sc);
  label(alert,x,y,15*sc,alert==='CHILLED'?'#9be6ff':'#ffce8e')
 }
}

function drawGame(){
 const E=eye(),yaw=viewYaw(),pitch=viewPitch();
 const fov=Number(opts.fov)*PI/180*lerp(1,weaponZoom(gun(),action()),zoom)+P.dash*.58+(opts.shake?.031:0)*P.sprint*(1-zoom);
 const lens=1/Math.tan(fov*.5);
 clipSide=sqrt(1+lens*lens/(ratio*ratio));clipTop=sqrt(1+lens*lens);fxScale=lens*H*.5*renderScale;
 leanFX=opts.quality==='Performance'||opts.quality==='Auto'&&fr<47;
 let vm=mul(M(0,0,0,-pitch),mul(M(0,0,0,0,yaw),M(-E[0],-E[1],-E[2]))),vp=viewProj=mul(proj(fov,ratio),vm);
 if(royale&&opts.water)updateWater(vp,E,yaw,pitch,fov,time,mapMesh);
 beginSky(yaw,pitch,fov,time);pass(vp,E,0,flash/.094*(action().fit?.muzzle===1?.1:1),add(E,times(vec(),1.5)));
 if(practice)drawRangeProps();else mapMesh.draw();
 if(royale){if(opts.water)renderWater(vp,E,time);drawField(vp)}
 else for(let d of [-1,1])bellMesh.draw(M(0,10.99,d*17.82,0,0,sin(time*3)*(.053+bannerTime*.179)));
 for(let b of crates)if(b.hp>0&&(!royale||fieldVisible(vp,b)))(b.type==='box'?crateMesh:kegMesh).draw(M(b.x,0,b.z));
 if(siege)drawSiegeFX();
 for(let a of power){if(royale&&!fieldVisible(vp,a)||siege&&!effectVisible([a.x,.6,a.z],.86))continue;
 if(siege&&a.boon!=null){
  gemMeshes[a.boon].draw(M(a.x,.67+.096*sin(time*3+a.x),a.z,0,time*1.85));
  sealMesh.draw(M(a.x,.057,a.z,0,-time,0,.6),col(boons[a.boon][3]));continue
 }
 let m=M(a.x,.53+.105*sin(time*2.4+a.z),a.z,0,time*1.72);
 shadowMesh.draw(M(a.x,.031,a.z,0,0,0,.53));(a.type>=2?supplyMeshes[a.type]:a.type?heartMesh:lootMesh).draw(m)}
 for(let e of enemies){
 if(e.dead)continue;
 let l=project(vp,point(e,1)),s=e.s*span(e.appear,0,.27);if(!l||l[0]<-H||l[0]>W+H||s<.01)continue;
 if(royale){
 let t=e.flash>0?[1,.78,.55]:e.slow>0?[.21,.53,.82]:e.burn>0?[.51,.13,.04]:e.wind>0&&e.kind!==5?[.42,.055,.025]:noTint;
 if(abs(l[0]-W*.5)>W*.55+H/max(.1,l[2])*e.s)continue;
 if(l[2]<26)shadowMesh.draw(M(e.x,.037,e.z,0,0,0,s*.73));
 drawInfected(e,time,l[2],t);continue
 }
 let turning=e.wind>0||e.charge>0?e.heading:atan2(P.x-e.x,P.z-e.z),animation=time*5+e.phase;
 let tint=e.flash>.01?[1,.88,.66]:e.wind>0?[.82,.23,.085]:e.slow>0?[.19,.51,.79]:e.burn>0?[.42,.112,0]:noTint;
 drawSiegeMob(e,s,tint,turning,animation)
 }
 for(let a of shots)if(effectVisible(a.p,.22))fireMesh.draw(M(...a.p,0,0,time*5));
 for(let h of scars){
 if(!effectVisible(h.p,h.bolt?.64:.084,leanFX?1:.4))continue;
 if(h.bolt)boltMesh.draw(axis(add(h.p,times(h.v,-.61)),h.p,.015));else holeMesh.draw(axis(h.p,add(h.p,h.n),1))
 }
 drawDebris()
 const cell=cellLight[action().fit?.core];
 for(let t of traces){
 let r=t.arc?.019:.009*(t.t/t.max);
 if(t.arc){let p=t.a;for(let k=1;k<=6;k++){let n=mix(t.a,t.b,k/6);if(k!==6)n=add(n,[rnd(-.1,.1),rnd(-.12,.12),rnd(-.1,.1)]);boltMesh.draw(axis(p,n,r),[.1,.95,1]);p=n}}
 else boltMesh.draw(axis(t.a,t.b,r),cell?cell[0]:noTint)
 }
 paintGun();radiancePass();paintWorldFX(E,fov);if(royale)fieldFX(E);drawHud()
}
function disk(x,y,r,c){ctx.beginPath();ctx.arc(x,y,r,0,T);ctx.fillStyle=c;ctx.fill()}
function strokePath(points,color,weight=2,close=false,fill=false){
 ctx.beginPath();for(let i=0;i<points.length;i+=2)ctx[i===0?'moveTo':'lineTo'](points[i],points[i+1]);if(close)ctx.closePath();
 if(fill){ctx.fillStyle=color;ctx.fill()}else{ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.stroke()}
}
function onScreen(x,y,r){return x>-r&&x<W+r&&y>-r&&y<H+r}
function glow(x,y,r,c,alpha){
 if(r<.5||alpha<.006||!onScreen(x,y,r))return;
 let f=ctx.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,'rgba('+c+','+alpha+')');f.addColorStop(1,'rgba('+c+',0)');ctx.fillStyle=f;ctx.fillRect(x-r,y-r,r*2,r*2)
}
function label(str,x,y,sz,c=cream,align='center',family='sans',bold='bold',width=0){
 ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=c;ctx.font=bold+' '+sz+'px '+(family==='sans'?'Arial,sans-serif':'Georgia,serif');
 if(width>0)ctx.fillText(str,x,y,width);else ctx.fillText(str,x,y)
}
function paintWorldFX(E,fov){
 ctx.save();let scale=H/(2*Math.tan(fov*.5));
 let projectFx=(p,s,c,a,occlude=true)=>{
 let u=project(viewProj,p);if(!u||u[2]<.46)return null;
 let r=min(H*.48,s*scale/u[2]);
 if(r<(leanFX?2:1)||!onScreen(u[0],u[1],r)||occlude&&!los(E,p))return null;
 glow(u[0],u[1],r,c,a);return u};
 ctx.globalCompositeOperation='lighter';
 for(let [x,y,z,s] of lamps){
 if(practice&&rangeLane.wall&&z<11.4-rangeLane.distance&&abs(x)*rangeLane.distance/(11.4-z)<3)continue;
 let p=[x,y+.28*s,z],u=projectFx(p,(1.5+.12*sin(12*time+x))*s,'255,98,22',.36);if(u){
 for(let j=0;j<(leanFX?1:4);j++){
 let v=(time*1.19+x*3+j*1.28+69)%1.61;
 disk(u[0]+sin(v*3.71+j)*scale*.15/u[2],u[1]-v*scale*.65/u[2],min(3,scale*.019/u[2]),'#ffac3d')
 }}}
 for(let f of flashes)projectFx(f.p,f.s*(.85+.38*f.t/f.max),f.c,.74*f.t/f.max,false);
 for(let a of shots)projectFx(a.p,.88,'255,72,22',.71);
 for(let a of power)projectFx([a.x,.58,a.z],.82,a.boon!=null?relicGlow[a.boon]:a.type?'255,44,80':'27,230,218',.41);
 for(let e of enemies)if(e.wind>0&&!e.dead)projectFx(point(e,1.42),1.18*e.s,'255,98,14',.34+.28*sin(e.wind*30));
 const cell=cellLight[action().fit?.core],sun=siege&&siege.buffs[7]>0;
 if(flash>0&&muzzle&&gun().id!==3){
 let [x,y]=muzzle,q=flash/.094,g=gun(),tip=action().fit?.muzzle,r=H*q*(g.pellets>1?.153:.094)*(1-.71*zoom),blue=g.id===8;
 if(tip===1)r*=.32;
 else if(tip===2)r*=.68;
 glow(x,y,r*2.06,sun?relicGlow[7]:cell?cell[2]:blue?'65,242,255':'255,125,21',(tip===1?.28:.65)*q);
 if(tip===2){
  const color=cell?cell[1]:blue?'#a3ffff':'#ffb658';
  for(let s of [-1,1])strokePath([x,y,x+s*r*.9,y+r*.12,x+s*r*1.61,y-r*.28,x+s*r*.6,y-r*.17],color,0,true,true)
 }
 if(tip!==1)for(let j=0;j<2;j++){
 let pts=[];for(let k=0;k<18;k++){let a=k*T/18+time,d=r*(k%2?.18:rnd(.58,1.15))*(j?.47:1);pts.push(x+d*cos(a),y+d*sin(a))}
 strokePath(pts,j?'#fffcca':sun?boons[7][2]:cell?cell[1]:blue?'#52f7ff':'#ff9c24',0,true,true)
 }}
 // First-person powder residue follows the barrel and clears the sightline.
 if(!leanFX&&muzzle&&!reload&&!swapping&&!inspect&&gun().id!==3){
 let age=action().age,arc=gun().id===8,t=(age-.06)/(arc?.14:.29);
 if(t>0&&t<1){
 let [x,y]=muzzle,size=H*(gun().pellets>1?.062:.042),a=sin(PI*t)*(1-t)*(1-.72*zoom)*(action().fit?.muzzle===1?.28:1);
 let curl=sin(time*4+t*3)*size*t*.56;
 glow(x+curl,y-t*size*1.15,size*(.26+t),cell?cell[2]:arc?'67,226,255':'203,184,169',a*.19);
 if(!arc)glow(x+curl*.42,y-t*size*.67,size*(.19+t*.51),'201,196,186',a*.1)
 }}
 ctx.restore();
 if(siege)siegeOverlay(E);
 for(let e of enemies){
 if(e.dead||e.appear<.22||siege&&(e.boss||e.elite))continue;
 let p=point(e,2.29),a=project(viewProj,p);if(!a||!onScreen(a[0],a[1],95))continue;
 if(practice&&zoom>.7&&e.hp===e.max&&abs(a[0]-W*.5)>min(W*.05,48))continue;
 if(e.hp<e.max||practice||(royale?(e.kind===4||e.kind===5)&&a[2]<30:e.kind>=4&&(a[2]<15||e.wind>0))){
 if(!los(E,point(e,1.5)))continue;
 let w=clamp(e.s*scale*1.6/a[2],32,117);ctx.fillStyle='#1b0d1d';ctx.fillRect(a[0]-w/2-2,a[1]-2,w+4,8);ctx.fillStyle=e.slow>0?'#6ae5ff':verm;ctx.fillRect(a[0]-w/2,a[1],w*e.hp/e.max,4);
 if(siege&&e.kind>=4){
  if(e.guard>0){ctx.fillStyle='#6bcfff';ctx.fillRect(a[0]-w/2,a[1]+5,w*e.guard/e.guardMax,2)}
  label(e.name.toUpperCase(),a[0],a[1]-11,max(10,min(14,H*.015)),cream)
 }
 if(royale&&e.kind>=4)label(e.name.toUpperCase(),a[0],a[1]-11,12,e.kind===5?'#81ffff':cream);
 if(practice&&e.hp===e.max)label(Math.round(distance(P,e))+' m',a[0],a[1]-11,13)
 }}
 ctx.save();ctx.shadowColor='#110b19';ctx.shadowBlur=4;ctx.shadowOffsetY=2;
 for(let f of numbers){let a=project(viewProj,[f.p[0]+f.off,f.p[1]+.88-f.t,f.p[2]]);if(a){ctx.globalAlpha=clamp(f.t*3.7);label(f.n,a[0]+f.off*32,a[1]-H*.048,clamp(H*.028,17,38)*(f.crit?1.3:1),f.crit?goldUI:'#fff9e3')}}
 ctx.restore()
}
// Camera and hit test share the same center. Reveal the glass markings
// as the aperture settles without easing or offsetting the actual dot.
function drawReticle(optic,sc){
 const alpha=span(zoom,.85,.985);
 ctx.globalAlpha=alpha;
 if(optic===1){
  glow(0,0,9*sc,'255,45,20',.38)
 }else if(optic===2){
  const radius=max(10,14*sc);
  ctx.beginPath();
  for(let i=0;i<4;i++){
   const angle=i*PI*.5,x=i===0?1:i===2?-1:0,y=i===1?1:i===3?-1:0;
   ctx.moveTo((.976*x-.218*y)*radius,(.218*x+.976*y)*radius);
   ctx.arc(0,0,radius,angle+.22,angle+1.35);
   ctx.moveTo(radius*.82*x,radius*.82*y);
   ctx.lineTo(radius*1.28*x,radius*1.28*y)
  }
  ctx.lineWidth=1.6;ctx.strokeStyle='#5ff6f5';ctx.stroke()
 }else{
  // Etched stadia with an illuminated center.
  const t=min(1.7,H/620,W/565),l=max(.75,t);
  ctx.beginPath();
  for(let d=-1;d<=1;d+=2){
   ctx.moveTo(7*l*d,0);ctx.lineTo(44*t*d,0);
   ctx.moveTo(0,7*l*d);ctx.lineTo(0,44*t*d);
   for(let j=1;j<4;j++){
    const p=11*j*t*d,w=(j===2?4:2.4)*t,h=d>0?(10-j*1.8)*t:w;
    ctx.moveTo(p,-w);ctx.lineTo(p,w);
    ctx.moveTo(-h,p);ctx.lineTo(h,p)
   }
  }
  ctx.strokeStyle='#ffedc772';ctx.lineWidth=max(2,2.9*t);ctx.stroke();
  ctx.strokeStyle='#21121e';ctx.lineWidth=max(1,1.58*t);ctx.stroke();
  ctx.fillStyle='#ffd383';ctx.fillRect(-.75*l,8*l,1.5*l,4*l)
 }
 ctx.globalAlpha=1
}
function drawRangeHud(sc,m,pad,bottom){
 const a=action(),s=a.tests[+rangeStock],{distance:d,motion,wall,group}=rangeLane;
 const compact=W<610,short=H<460,c='#96efdb',small=max(10,12*sc),thin='#e4cdae';
 const size=min(99*sc,compact?(W-2*m)*.20:(W-2*m)*.165);
 const stock=rangeStock?'Factory':a.buildName||'Custom';
 const lane=d+' m   /   '+(wall?'RECOIL WALL':rangeSpeeds[motion].toUpperCase());
 const room=W-2*m-3*size-10;
 label(lane,m,pad,16*sc,goldUI,'left','sans','bold',room);
 label(stock,m,pad+22*sc,20*sc,cream,'left','serif','bold',room);
 if(!touchMode)label(compact||short?'T  SETUP   ·   J  RESULTS':'T   RANGE SETUP     ·     J   RESULTS',m,pad+45*sc,small,c,'left','sans','bold',room);
 const x=W-m-3*size,y=pad-(short?13:17)*sc,h=(short?49:74)*sc;
 ctx.save();ctx.shadowBlur=ctx.shadowOffsetY=0;
 ctx.fillStyle='#100e1bbf';ctx.fillRect(x,y,size*3,h);
 ctx.fillStyle='#e5bb7b4f';ctx.fillRect(x,y,3*size,1);
 for(let i=1;i<3;i++)ctx.fillRect(x+i*size,y+10*sc,1,h-20*sc);
 ctx.restore();
 function cell(index,title,value,under){
  const x0=x+(index+.5)*size;
  label(title,x0,y+14*sc,small,thin,'center','sans','bold',size-6);
  label(value,x0,y+(short?33:37)*sc,(compact?20:23)*sc,c,'center','sans','bold',size-7);
  if(!short)label(under,x0,y+59*sc,small,cream,'center','sans','normal',size-6)
 }
 if(wall){
  const spread=group?.count>1;
  cell(0,'ROUNDS',group?.shots||0,(group?.count||0)+' marks');
  cell(1,'WIDTH',spread?group.width:'—','cm');
  cell(2,'HEIGHT',spread?group.height:'—','cm')
 }else{
  const ttk=rangeTTK(s,time),live=(rangeWindows.get(s)?.focus??-1)>=0;
  cell(0,'DPS',rangeDPS(s,time),'Peak '+(s.peak||0));
  cell(1,compact?'ACC':'ACCURACY',s.shots?Math.round(100*s.hits/s.shots)+'%':'—',s.hits+' / '+s.shots);
  cell(2,live?'TTK':s.kills?'LAST TTK':'TTK',ttk===null?'—':ttk.toFixed(2)+'s',(s.kills||0)+(s.kills===1?' kill':' kills'))
 }
 if(touchMode){
  label('Pause for setup',m,bottom-17*sc,small,cream,'left');return
 }
 const leftW=compact?W*.44:W*.38;
 const controls=wall?'L   TARGETS     ·     Y   CLEAR':(a.buildCount?'[ ]   SWITCH':'G   FORGE')+'     ·     B   '+(rangeStock?'CUSTOM':'FACTORY');
 label(controls,m,bottom-24*sc,small,c,'left','sans','bold',leftW);
 label(wall?'25 CM GRID     ·     160 MARKS':'−  /  +   DISTANCE     ·     M   MOTION',m,bottom-2*sc,small,cream,'left','sans','bold',leftW)
}
function drawHud(){
 let cx=W/2,cy=H/2,sc=clamp(min(W/1240,H/745),.72,1.63),m=clamp(W*.032,16,65),bottom=H-clamp(H*.049,19,64);
 let a=action(),g=gun(),cap=weaponCap(a),low=P.hp<30;
 // In landscape the touch controls occupy the lower right corner.
 const ammoX=touchMode&&!royale&&H<=560&&W>=480?W*.94-142:W-m;
 if(touchMode&&!royale&&H>560&&H<710)bottom=H-13;
 const fit=a.fit,optic=fit?.optic,focus=fit?.rail===3,calm=siege&&siege.buffs[6]>0,volley=siege&&siege.buffs[5]>0;
 let vig=ctx.createRadialGradient(cx,cy,H*.25,cx,cy,max(H*.64,W*.59));
 vig.addColorStop(0,'transparent');vig.addColorStop(1,wound>0?'rgba(206,15,35,'+(.96*wound)+')':low?'#a3052799':'#10041580');
 ctx.fillStyle=vig;ctx.fillRect(0,0,W,H);
 ctx.save();ctx.translate(cx,cy);
 if(wound){let d=hurtDir-viewYaw();ctx.rotate(d);ctx.globalAlpha=min(1,wound*3);strokePath([-26,-91,0,-106,26,-91,0,-96],verm,0,true,true);ctx.rotate(-d);ctx.globalAlpha=1}
 if(!practice)for(let e of enemies){
 if(e.dead||distance(P,e)>7.4)continue;
 let d=atan2(e.x-P.x,P.z-e.z)-viewYaw();
 if(cos(d)>.62)continue;
 ctx.rotate(d);let y=-min(150,H*.26);strokePath([-7,y,0,y-9,7,y],e.wind>0?cream:'#ff7565',3);ctx.rotate(-d)
 }
 let c=hitTime>0?hitType==='kill'?verm:goldUI:'#fff3db';
 ctx.shadowBlur=3;ctx.shadowColor='#16081b';
 if(zoom>.34){
  let dot=optic===3?max(1.15,1.35*sc):focus||optic===2?max(1.3,1.63*sc):max(1.6,(2.28-.29*zoom)*sc);
  if(optic&&!reload&&!swapping)drawReticle(optic,sc);
  else if(focus&&!reload&&!swapping){
   const r=max(8,10*sc);
   ctx.globalAlpha=span(zoom,.52,.94);
   ctx.fillStyle='#ff6049';ctx.fillRect(-1.55*r,-1,.64*r,2);ctx.fillRect(.91*r,-1,.64*r,2);
   ctx.fillRect(-.9,.92*r,1.8,.51*r);ctx.globalAlpha=1
  }
  disk(0,0,dot+1.3,'#1d0c1bd9');disk(0,0,dot,hitTime?c:optic===2?'#6efffb':optic===3?'#ffb439':focus||optic?'#ff452a':g.id===8?'#83fff3':'#ff573f');
  disk(0,0,dot*.45,'#fff6d7')
 }else disk(0,0,2.2*sc,c);
 if(!reload&&!swapping){
 let r=(6+g.spread*62*(fit?.spread||1)*(calm?.45:1)+shotKick*63+moveSpeed*1.7)*(1-zoom*.58)*sc;
 let hair=1-span(zoom,.26,.82),h=max(5,r*.87);
 for(let j=0;j<4;j++){
  if(hair>0){ctx.globalAlpha=hair;strokePath([r,0,r+max(5,7*sc),0],c,max(1.6,2.1*sc));ctx.globalAlpha=1}
  if(hitTime>0)strokePath([h,h,h+7,h+7],c,2.45);ctx.rotate(PI*.5)
 }
 }
 if(reload){ctx.strokeStyle=goldUI;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,18*sc,-PI*.5,T*reload.t-PI*.5);ctx.stroke()}
 ctx.restore();ctx.save();ctx.shadowColor='#170817';ctx.shadowBlur=5;ctx.shadowOffsetY=2;
 let pad=max(29,H*.06);
 if(W<600)pad=25;
 if(royale)fieldHud(sc,m,bottom,pad);else if(practice)drawRangeHud(sc,m,pad,bottom);else siegeHud(sc,m,pad,bottom);
 if(opts.fps)label(Math.round(fr)+' FPS',W-m,pad+(royale?68:practice?76:46)*sc,14,'#c6ffca','right');
 if(!practice){
 let healthW=min(W*.32,201*sc);
 let y=bottom-36*sc;let x=m+10*sc;
 strokePath([x-10*sc,y,x+10*sc,y],verm,7*sc);strokePath([x,y-10*sc,x,y+10*sc],verm,7*sc);
 label(P.hp,m+31*sc,y,31*sc,low?verm:cream,'left','serif');
 ctx.fillStyle='#211322';ctx.fillRect(m-2,bottom-15*sc,healthW+4,12*sc);
 ctx.fillStyle=low?verm:'#fa4e47';ctx.fillRect(m,bottom-13*sc,healthW*P.hp/P.max,8*sc);
 ctx.fillStyle=P.cd?'#e08a5c':goldUI;ctx.fillRect(m,bottom+2*sc,healthW*clamp(1-P.cd*speedMult/1.84),3*sc);
 }
 ctx.save();ctx.shadowBlur=0;glow(ammoX-40*sc,bottom,227*sc,'19,10,25',.89);ctx.restore();
 label(g.name.toUpperCase()+(fit?.rank?forgeNumerals[fit.rank]:''),ammoX,bottom-61*sc,17*sc,goldUI,'right','serif');
 label(String(a.ammo).padStart(2,'0'),ammoX-59*sc,bottom-28*sc,47*sc,volley?boons[5][2]:a.ammo<=cap*.21?verm:cream,'right','serif');
 label('/  '+(practice?'∞':a.stock),ammoX,bottom-24*sc,19*sc,cream,'right');
 let spanW=min(W*.37,200*sc)/cap;
 for(let j=0;j<cap;j++){ctx.fillStyle=j<a.ammo?volley?boons[5][2]:goldUI:'#412331';ctx.fillRect(ammoX-spanW*(cap-j),bottom-2*sc,max(1,spanW-1.8),6*sc)}
 if(!royale&&!practice&&!touchMode&&W>760&&time<10){let tip=time<12?'Q   SWAP      /      R   RELOAD      /      F   DASH      /      V   INSPECT':'Q   /   '+guns[kit[1-slot].id].name.toUpperCase();label(tip,cx,bottom-2*sc,13*sc,cream)}
 if(reload||!a.ammo||!volley&&a.ammo<=cap*.19&&!practice)label(reload?'RELOADING':!a.stock&&!practice?'EMPTY  ·  SWAP':'RELOAD',cx,cy+63*sc,14*sc,reload?cream:goldUI);
 const introY=siege?max(H*.17,W<460&&siege.boss&&!siege.boss.dead?109:70):H*.17;
 if(popTime){ctx.globalAlpha=min(1,3*popTime);statusLabel(pop.toUpperCase(),cx,siege?max(H*.255,introY+28*sc):H*.255,16*sc,goldUI);ctx.globalAlpha=1}
 if(bannerTime){ctx.globalAlpha=clamp(bannerTime*2.3);statusLabel(banner.toUpperCase(),cx,introY,min((royale?29:40)*sc,W/19),cream,'serif');
 if(!popTime&&siege&&siege.boss&&!siege.boss.dead&&!siege.boss.phase2&&H>510&&W>550)statusLabel(siege.tip,cx,introY+32*sc,15*sc,cream);
 ctx.globalAlpha=1}
 ctx.restore();if(royale&&BR.map)drawFullMap()
}
const embers=Array.from({length:61},()=>[random(),random(),rnd(.027,.107),rnd(1,2.6)]);
function menuFx(t){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(let [x,y,s,n]of embers){
 let q=(y+t*s)%1,px=W*((x+q*.49+sin(5*q+x*16)*.034)%1),py=H*(1-q),a=sin(q*PI)*(.43+.29*sin(x*38+t*4));
 ctx.globalAlpha=a;glow(px,py,n*4,'241,53,10',.69);strokePath([px,py,px+n*1.7,py-n*1.6],'#ff8f32',n*.72)
 }ctx.restore()
}
function frame(stamp){
 requestAnimationFrame(frame);
 let n=stamp-lastStamp;if(state!=='play'&&n<32)return;
 lastStamp=stamp;
 if(state==='menu'){ctx.clearRect(0,0,W,H);menuFx(stamp*.001);return}
 if(state!=='play')return;
 let dt=clamp(n/1000,.0001,.074);
 if(n<360){
 elapsed+=n;frameCount++;
 if(elapsed>1050){
 fr=frameCount*1000/elapsed;elapsed=frameCount=0;
 if(opts.quality==='Auto'){
 let ceiling=min(devicePixelRatio||1,1.35,sqrt(2280000/(W*H)));
 if(fr<49&&renderScale>.68)resizeGL(max(.65,renderScale*.86));else if(fr>=58&&renderScale<ceiling-.04)resizeGL(min(ceiling,renderScale+.041))
 }}}
 let left=dt;while(left>0&&state==='play'){let part=min(left,1/90);tick(part);left-=part}
 if(state==='play'){ctx.clearRect(0,0,W,H);drawGame()}
}

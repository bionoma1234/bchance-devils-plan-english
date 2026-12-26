const goldUI='#ffcb7b',cream='#fff0cf',verm='#ff4b42',uiInk='#190e20';
let fr=60,avg=16.67,elapsed=0,frameCount=0,lastStamp=0,angle=0;
function paintGun(){
 let a=action(),g=gun(),cyc=clamp(a.age/min(.51,60/g.rpm)),r=reload?.t||0;
 let pull=span(r,0,.25)*(1-span(r,.73,1)),swing=swapping?sin(PI*swapping.t):0,study=sin(inspect*PI/1.08),drop=max(swing,cinema*2*(1-zoom));
 let fov=1.13+clamp(1.35-ratio,0,.9)*.61;
 let steady=1-zoom;
 let bob=(opts.shake?1:.29)*moveSpeed*steady,sw=sin(stride)*.023*bob;
 let offset=shotKick*(opts.shake?1:.54)*(1-.9*zoom),compact=g.id===1||g.id===4;
 let roll=P.drift*(opts.shake?1:.54)*(1.06-.77*zoom);
 let x=lerp(compact?.257:g.id===0?.362:.318,0,zoom)+sw+(swayX+sin(time*1.92)*.004)*steady-(g.pellets>1?.18:.145)*pull-.152*study;
 let y=lerp(g.id===0?-.333:-.284,-models[g.id].sight,zoom)+cos(stride*2)*.015*bob+(swayY+sin(time*2.32)*.004)*steady+offset*.14+.095*pull-.48*drop+.092*study;
 let z=-.696+(compact?-.018:0)+.071*zoom+offset*.68-.211*pull-.345*study;
 let ax=.087*steady+offset*1.11+(g.pellets>1?.193:.261)*pull-.36*drop+.114*study;
 let ay=.221*steady-roll*.4+sw+(g.pellets>1?.066:.23)*pull+.754*study;
 let az=-.054*steady-roll+sw*1.54+(opts.shake?shake*steady*.13*sin(time*107):0)+(g.id===8?.765:g.pellets>1?-.17:-.53)*pull-.344*drop+.47*study+sin(cyc*PI)*.026*steady;
 if(g.id===3)az+=.07*(1-zoom); if(ratio<.94){x*=.62;ay*=.63;z-=.085}
 gl.clear(gl.DEPTH_BUFFER_BIT);gunVP=proj(fov,ratio,.013);pass(gunVP,[0,0,0],1,flash/.094);
 // Lock Wayward's slide after its last round. Hand off to the reload's
 // existing rack animation without moving the slide twice.
 let old=reload?.old??a.ammo,mechanism=cyc;
 if(g.id===1&&!old&&r<.82)mechanism=min(cyc,.5+Math.asin(span(r,.69,.82))/PI);
 let mat=M(x,y,z,ax,ay,az),w=gunPose(g.id,mat,a.ammo,mechanism,r,true,old);muzzle=project(gunVP,w)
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
function drawGame(){
 const E=eye(),yaw=viewYaw(),pitch=viewPitch();
 const fov=Number(opts.fov)*PI/180*lerp(1,gun().handle.fov,zoom)+P.dash*.58;
 const lens=1/Math.tan(fov*.5);
 clipSide=sqrt(1+lens*lens/(ratio*ratio));clipTop=sqrt(1+lens*lens);fxScale=lens*H*.5*renderScale;
 leanFX=opts.quality==='Performance'||opts.quality==='Auto'&&fr<47;
 let vm=mul(M(0,0,0,-pitch),mul(M(0,0,0,0,yaw),M(-E[0],-E[1],-E[2]))),vp=viewProj=mul(proj(fov,ratio),vm);
 if(royale&&opts.water)updateWater(vp,E,yaw,pitch,fov,time,mapMesh);
 beginSky(yaw,pitch,fov,time);pass(vp,E,0,flash/.094,add(E,times(vec(),1.5)));
 mapMesh.draw();
 if(royale){if(opts.water)renderWater(vp,E,time);drawField(vp)}
 else for(let d of [-1,1])bellMesh.draw(M(0,10.99,d*17.82,0,0,sin(time*3)*(.053+bannerTime*.179)));
 for(let b of crates)if(b.hp>0&&(!royale||fieldVisible(vp,b)))(b.type==='box'?crateMesh:kegMesh).draw(M(b.x,0,b.z));
 for(let a of power){if(royale&&!fieldVisible(vp,a))continue;let m=M(a.x,.53+.105*sin(time*2.4+a.z),a.z,0,time*1.72);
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
 let turning=atan2(P.x-e.x,P.z-e.z),animation=time*5+e.phase;
 let m=M(e.x,e.y,e.z,-e.hit*2.2,turning,.075*sin(animation*.48),s);
 let b=mobs[e.kind],tint=e.flash>.01?[1,.88,.66]:e.wind>0?[.82,.23,.085]:e.slow>0?[.19,.51,.79]:e.burn>0?[.42,.112,0]:noTint;
 shadowMesh.draw(M(e.x,.033,e.z,0,0,0,s*.87));b.body.draw(m,tint);
 for(let d of [-1,1]){
 if(e.kind===1||e.kind===3)b.wing.draw(compose(m,.34*d,1.09,0,0,.073*d,d*sin(animation*1.88)*.545,d,1,1),tint);
 b.fist.draw(compose(m,.503*d,.72+.114*sin(animation+d)+e.wind*.74,.204+(e.wind>0?.454:0),e.wind,0,d*.19),tint)
 }}
 for(let a of shots)if(effectVisible(a.p,.22))fireMesh.draw(M(...a.p,0,0,time*5));
 for(let h of scars){
 if(!effectVisible(h.p,h.bolt?.64:.084,leanFX?1:.4))continue;
 if(h.bolt)boltMesh.draw(axis(add(h.p,times(h.v,-.61)),h.p,.015));else holeMesh.draw(axis(h.p,add(h.p,h.n),1))
 }
 drawDebris()
 for(let t of traces){
 let r=t.arc?.019:.009*(t.t/t.max);
 if(t.arc){let p=t.a;for(let k=1;k<=6;k++){let n=mix(t.a,t.b,k/6);if(k!==6)n=add(n,[rnd(-.1,.1),rnd(-.12,.12),rnd(-.1,.1)]);boltMesh.draw(axis(p,n,r),[.1,.95,1]);p=n}}
 else boltMesh.draw(axis(t.a,t.b,r))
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
function label(str,x,y,sz,c=cream,align='center',family='sans',bold='bold'){
 ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=c;ctx.font=bold+' '+sz+'px '+(family==='sans'?'Arial,sans-serif':'Georgia,serif');ctx.fillText(str,x,y)
}
function paintWorldFX(E,fov){
 ctx.save();let scale=H/(2*Math.tan(fov*.5));
 let projectFx=(p,s,c,a,occlude=true)=>{
 let u=project(viewProj,p);if(!u||u[2]<.46)return null;
 let r=min(H*.48,s*scale/u[2]);
 if(r<(leanFX?2:1)||!onScreen(u[0],u[1],r)||occlude&&!los(E,p))return null;
 glow(u[0],u[1],r,c,a);return u};
 ctx.globalCompositeOperation='lighter';
 for(let [x,y,z,s] of lamps){let p=[x,y+.28*s,z],u=projectFx(p,(1.5+.12*sin(12*time+x))*s,'255,98,22',.36);if(u){
 for(let j=0;j<(leanFX?1:4);j++){
 let v=(time*1.19+x*3+j*1.28+69)%1.61;
 disk(u[0]+sin(v*3.71+j)*scale*.15/u[2],u[1]-v*scale*.65/u[2],min(3,scale*.019/u[2]),'#ffac3d')
 }}}
 for(let f of flashes)projectFx(f.p,f.s*(.85+.38*f.t/f.max),f.c,.74*f.t/f.max,false);
 for(let a of shots)projectFx(a.p,.88,'255,72,22',.71);
 for(let a of power)projectFx([a.x,.58,a.z],.82,a.type?'255,44,80':'27,230,218',.41);
 for(let e of enemies)if(e.wind>0&&!e.dead)projectFx(point(e,1.42),1.18*e.s,'255,98,14',.34+.28*sin(e.wind*30));
 if(flash>0&&muzzle&&gun().id!==3){
 let [x,y]=muzzle,q=flash/.094,g=gun(),r=H*q*(g.pellets>1?.153:.094)*(1-.71*zoom),blue=g.id===8;
 glow(x,y,r*2.06,blue?'65,242,255':'255,125,21',.65*q);
 for(let j=0;j<2;j++){
 let pts=[];for(let k=0;k<18;k++){let a=k*T/18+time,d=r*(k%2?.18:rnd(.58,1.15))*(j?.47:1);pts.push(x+d*cos(a),y+d*sin(a))}
 strokePath(pts,j?'#fffcca':blue?'#52f7ff':'#ff9c24',0,true,true)
 }}
 // First-person powder residue follows the barrel and clears the sightline.
 if(!leanFX&&muzzle&&!reload&&!swapping&&!inspect&&gun().id!==3){
 let age=action().age,arc=gun().id===8,t=(age-.06)/(arc?.14:.29);
 if(t>0&&t<1){
 let [x,y]=muzzle,size=H*(gun().pellets>1?.062:.042),a=sin(PI*t)*(1-t)*(1-.72*zoom);
 let curl=sin(time*4+t*3)*size*t*.56;
 glow(x+curl,y-t*size*1.15,size*(.26+t),arc?'67,226,255':'203,184,169',a*.19);
 if(!arc)glow(x+curl*.42,y-t*size*.67,size*(.19+t*.51),'201,196,186',a*.1)
 }}
 ctx.restore();
 for(let e of enemies){
 if(e.dead||e.appear<.22)continue;
 let p=point(e,2.29),a=project(viewProj,p);if(!a||!onScreen(a[0],a[1],95))continue;
 if(e.hp<e.max||practice||(royale?(e.kind===4||e.kind===5)&&a[2]<30:e.kind===3)){
 if(!los(E,point(e,1.5)))continue;
 let w=clamp(e.s*scale*1.6/a[2],32,117);ctx.fillStyle='#1b0d1d';ctx.fillRect(a[0]-w/2-2,a[1]-2,w+4,8);ctx.fillStyle=e.slow>0?'#6ae5ff':verm;ctx.fillRect(a[0]-w/2,a[1],w*e.hp/e.max,4);
 if(royale&&e.kind>=4)label(e.name.toUpperCase(),a[0],a[1]-11,12,e.kind===5?'#81ffff':cream);
 if(practice&&e.hp===e.max)label(Math.round(distance(P,e))+' m',a[0],a[1]-11,13)
 }}
 ctx.save();ctx.shadowColor='#110b19';ctx.shadowBlur=4;ctx.shadowOffsetY=2;
 for(let f of numbers){let a=project(viewProj,[f.p[0]+f.off,f.p[1]+.88-f.t,f.p[2]]);if(a){ctx.globalAlpha=clamp(f.t*3.7);label(f.n,a[0]+f.off*32,a[1]-H*.048,clamp(H*.028,17,38)*(f.crit?1.3:1),f.crit?goldUI:'#fff9e3')}}
 ctx.restore()
}
function drawHud(){
 let cx=W/2,cy=H/2,sc=clamp(min(W/1240,H/745),.72,1.63),m=clamp(W*.032,16,65),bottom=H-clamp(H*.049,19,64);
 let a=action(),g=gun(),low=P.hp<30;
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
  let dot=max(1.6,(2.28-.29*zoom)*sc);
  disk(0,0,dot+1.3,'#1d0c1bd9');disk(0,0,dot,hitTime?c:g.id===8?'#83fff3':'#ff573f');
  disk(0,0,dot*.45,'#fff6d7')
 }else disk(0,0,2.2*sc,c);
 if(!reload&&!swapping){
 let r=(6+g.spread*62+shotKick*63+moveSpeed*1.7)*(1-zoom*.58)*sc;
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
 if(royale)fieldHud(sc,m,bottom,pad);else if(practice){
 label('FIRING RANGE',m,pad,18*sc,cream,'left','serif');
 label(kills+(kills===1?'  KILL':'  KILLS'),W-m,pad,16*sc,goldUI,'right')
 }else{
 label('WAVE  '+wave+' / 5',m,pad,21*sc,cream,'left','serif');
 label(enemies.filter(e=>!e.dead).length+queue.length+' LEFT',m,pad+24*sc,14*sc,goldUI,'left');
 label(score.toLocaleString('en-US'),W-m,pad,28*sc,cream,'right','serif');
 label('SCORE',W-m,pad+23*sc,13*sc,goldUI,'right')
 }
 const boss=!royale&&!practice&&wave===5&&enemies.find(e=>e.kind===3&&!e.dead);
 if(boss){
 let bar=min(340*sc,W*.39);label('THE BELL KEEPER',cx,pad-4*sc,16*sc,cream,'center','serif');
 ctx.fillStyle='#180d20';ctx.fillRect(cx-bar/2-2,pad+9*sc,bar+4,10*sc);
 ctx.fillStyle=verm;ctx.fillRect(cx-bar/2,pad+11*sc,bar*clamp(boss.hp/boss.max),6*sc);
 }else if(!royale&&!touchMode&&W>680)label('ESC   /   PAUSE',cx,pad,12*sc,'#ffe3c4');
 if(opts.fps)label(Math.round(fr)+' FPS',W-m,pad+(royale?68:46)*sc,14,'#c6ffca','right');
 let healthW=min(W*.32,201*sc);
 let y=bottom-36*sc;let x=m+10*sc;
 strokePath([x-10*sc,y,x+10*sc,y],verm,7*sc);strokePath([x,y-10*sc,x,y+10*sc],verm,7*sc);
 label(P.hp,m+31*sc,y,31*sc,low?verm:cream,'left','serif');
 ctx.fillStyle='#211322';ctx.fillRect(m-2,bottom-15*sc,healthW+4,12*sc);
 ctx.fillStyle=low?verm:'#fa4e47';ctx.fillRect(m,bottom-13*sc,healthW*P.hp/P.max,8*sc);
 ctx.fillStyle=P.cd?'#e08a5c':goldUI;ctx.fillRect(m,bottom+2*sc,healthW*clamp(1-P.cd*speedMult/1.84),3*sc);
 ctx.save();ctx.shadowBlur=0;glow(W-m-40*sc,bottom,227*sc,'19,10,25',.89);ctx.restore();
 label(g.name.toUpperCase(),W-m,bottom-61*sc,17*sc,goldUI,'right','serif');
 label(String(a.ammo).padStart(2,'0'),W-m-59*sc,bottom-28*sc,47*sc,a.ammo<=g.cap*.21?verm:cream,'right','serif');
 label('/  '+(practice?'∞':a.stock),W-m,bottom-24*sc,19*sc,cream,'right');
 let spanW=min(W*.37,200*sc)/g.cap;
 for(let j=0;j<g.cap;j++){ctx.fillStyle=j<a.ammo?goldUI:'#412331';ctx.fillRect(W-m-spanW*(g.cap-j),bottom-2*sc,max(1,spanW-1.8),6*sc)}
 if(!royale&&!touchMode&&W>760&&(time<10||practice&&time<16)){let tip=practice?'1–0   WEAPONS      /      V   INSPECT      /      R   RELOAD':time<12?'Q   SWAP      /      R   RELOAD      /      F   DASH      /      V   INSPECT':'Q   /   '+guns[kit[1-slot].id].name.toUpperCase();label(tip,cx,bottom-2*sc,13*sc,cream)}
 if(reload||!a.ammo||a.ammo<=g.cap*.19&&!practice)label(reload?'RELOADING':!a.stock&&!practice?'EMPTY  ·  SWAP':'RELOAD',cx,cy+63*sc,14*sc,reload?cream:goldUI);
 if(popTime){ctx.globalAlpha=min(1,3*popTime);label(pop.toUpperCase(),cx,H*.255,16*sc,goldUI);ctx.globalAlpha=1}
 if(bannerTime){ctx.globalAlpha=clamp(bannerTime*2.3);label(banner.toUpperCase(),cx,H*.17,min((royale?29:40)*sc,W/19),cream,'center','serif');ctx.globalAlpha=1}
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

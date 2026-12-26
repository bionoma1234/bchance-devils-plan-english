// World markers and live tactical display.
let dropBeam,atlasCanvas;
function prepareSupplies(){
 for(let j=2;j<7;j++){
  let m=new Mesh(),c=parseInt(lootColor[j].slice(1),16);
  m.bevel(0,0,0,.61,.47,.37,0x1b2634,.052);
  m.box(0,.1,0,.632,.04,.395,c,1).box(0,-.18,0,.626,.045,.391,c,1);
  for(let s of [-1,1]){
   let z=s*.207;m.box(0,0,z,.32,.32,.018,0x1c1929);
   if(j===2){m.tri([-.12,.1,z*1.08],[.12,.1,z*1.08],[0,-.151,z*1.08],c,1)}
   if(j===3)m.box(0,0,z*1.08,.228,.079,.026,c,1).box(0,0,z*1.08,.079,.225,.028,c,1);
   if(j===4)star(m,0,0,z*1.08,.138,c);
   if(j===5)for(let k=0;k<3;k++)m.box(.081*(k-1),0,z*1.08,.046,.092+k*.067,.027,c,1);
   if(j===6)m.round(0,0,z*1.09,.094,.094,.028,c,1,5)
  }supplyMeshes[j]=m.bake()
 }
 let m=new Mesh();
 for(let j=0;j<144;j++){
  let a=T*j/144,b=T*(j+1)/144,f=(q,h,r=1)=>[cos(q)*r,h,sin(q)*r];
  for(let [y,d,c] of [[.064,.075,0xff5937],[.34,.021,0xffba56],[1.95,.026,0xff623e],[4,.015,0xff6537]])m.quad(f(a,y),f(a,y+d),f(b,y+d),f(b,y),c,1);
  if(j%3===0)m.quad(f(a,0),f(a,7),f(a+.00093,7),f(a+.00093,0),0xe0494c,1)
 }
 wardMesh=m.bake();bombMesh=new Mesh().cyl(0,.09,0,.128,.239,coal,9).cyl(0,.18,0,.106,.15,0xff7831,8,.06,1).bake();
 dropBeam=new Mesh().cyl(0,5.51,0,.035,10,0xffac63,6,.014,1).bake()
}
function fieldVisible(vp,p){
 let a=project(vp,[p.x,.78,p.z]);if(!a)return false;
 let d=H/max(.1,a[2]);return a[0]>-d&&a[0]<W+d&&a[1]>-d&&a[1]<H+d
}
function drawField(vp){
 let b=BR,r=b.zone;
 wardMesh.draw(M(r.x,0,r.z,0,time*.024,0,r.r,1,r.r));
 if(b.pack)dropBeam.draw(M(b.pack.x,0,b.pack.z));
 if(b.bomb){
 let a=b.bomb,age=time-a.t,u=clamp(age/.43),pos=mix(a.start,[a.x,.1,a.z],u);pos[1]+=sin(u*PI)*1.44;
 bombMesh.draw(M(...pos,(1-u)*8,time*3))
 }
}
function fieldFX(E){
 let b=BR;ctx.save();ctx.shadowColor='#120b13';ctx.shadowBlur=4;
 for(let a of power){
 let d=distance(P,a);if(!a.special&&d>6.4)continue;
 let q=project(viewProj,[a.x,1.15,a.z]);if(!q||q[2]<.21||!a.special&&!los(E,[a.x,.86,a.z]))continue;
 label(a.special?'◆  SUPPLY  '+Math.round(d)+' m':lootNames[a.type].toUpperCase(),q[0],q[1],13,a.special?goldUI:lootColor[a.type])
 }
 if(b.bomb){
 let a=b.bomb,q=project(viewProj,[a.x,.54,a.z]);if(q){glow(q[0],q[1],42,'255,88,14',.55+.34*sin(time*22));label((3.2-time+a.t).toFixed(1),q[0],q[1]-19,17)}
 }
 if(b.outside){
 let h=ctx.createRadialGradient(W/2,H/2,H*.15,W/2,H/2,max(H*.6,W*.56));
 h.addColorStop(0,'rgba(255,55,22,.09)');h.addColorStop(1,'rgba(205,19,40,.62)');ctx.fillStyle=h;ctx.fillRect(0,0,W,H)
 }
 ctx.restore()
}
function atlas(c,x,y,size,detail=false,live=true){
 c.save();c.translate(x,y);c.beginPath();c.rect(0,0,size,size);c.clip();c.shadowBlur=0;c.shadowOffsetY=0;
 let s=size/88,px=x=>size/2+x*s;
 c.fillStyle='#111a22f2';c.fillRect(0,0,size,size);
 for(let i=-40;i<=40;i+=8){c.fillStyle='#7790961f';c.fillRect(px(i),0,1,size);c.fillRect(0,px(i),size,1)}
 for(let q of town.walls){c.fillStyle=q.h>3?'#635962':'#40505b';c.fillRect(px(q.x-q.w),px(q.z-q.d),max(1,q.w*s*2),max(1,q.d*s*2))}
 function ring(a,color,w,dash=[]){c.beginPath();c.setLineDash(dash);c.arc(px(a.x),px(a.z),a.r*s,0,T);c.strokeStyle=color;c.lineWidth=w;c.stroke();c.setLineDash([])}
 function blip(p,r,col){c.fillStyle=col;c.beginPath();c.arc(px(p.x),px(p.z),r,0,T);c.fill()}
 if(live){
 let z=BR.zone;c.beginPath();c.rect(0,0,size,size);c.moveTo(px(z.x+z.r),px(z.z));c.arc(px(z.x),px(z.z),z.r*s,0,T);c.fillStyle='#ba1c3b83';c.fill('evenodd');
 ring(z,'#ff6648',2);ring(BR.next,'#fffae7',detail?2:1.4,[5,3]);
 for(let a of power){if(!detail&&!a.special&&distance(a,P)>17)continue;blip(a,a.special?5:detail?3:1.7,a.special?'#ffe45b':lootColor[a.type])}
 for(let e of enemies){if(e.dead)continue;let near=distance(e,P)<10;
 if(e.kind===5&&(BR.scan>time||e.sound>time||near))blip(e,detail?5:3,'#4ce8ff');
 else if(e.kind<5&&near)blip(e,detail?3:1.6,'#fc4936')}
 }
 if(detail){
 c.font='800 '+clamp(size*.026,11,19)+'px Arial';c.textAlign='center';c.textBaseline='middle';
 for(let a of town.zones){let txt=a.name.toUpperCase();let w=c.measureText(txt).width/2+5,X=clamp(px(a.x),w+2,size-w-2),Y=px(a.z)-13;
 c.fillStyle='#0f1521e0';c.fillRect(X-w,Y-size*.019,w*2,size*.038);c.fillStyle='#ffdfaa';c.fillText(txt,X,Y)}
 }
 if(live){let r=detail?11:7;c.translate(px(P.x),px(P.z));c.rotate(P.yaw);
 c.fillStyle='#fff8d4';c.strokeStyle='#201625';c.lineWidth=2;c.beginPath();c.moveTo(0,-r*1.48);c.lineTo(-r,r);c.lineTo(0,r*.44);c.lineTo(r,r);c.closePath();c.stroke();c.fill()}
 c.restore();c.save();c.strokeStyle='#e5c19092';c.lineWidth=1;c.strokeRect(x,y,size,size);c.restore()
}
function drawFullMap(){
 ctx.save();ctx.fillStyle='#0d0e19cc';ctx.fillRect(0,0,W,H);let s=min(H*.74,W*.91),x=(W-s)/2,y=(H-s)/2;
 atlas(ctx,x,y,s,true);label('DAWNPORT    /    '+BR.alive+' ALIVE',W/2,y*.54,20,cream);
 label('White circle   ·   Next safe zone',W/2,H-y*.6,14);label('Cyan   ·   Rival      Red   ·   Infected',W/2,H-y*.6+19,13,goldUI);ctx.restore()
}
function fieldHud(sc,m,bottom,pad){
 let b=BR,sz=clamp(min(H*.219,W*.184),83,245),top=pad*.65,narrow=W<720,cen=W/2;
 ctx.save();ctx.shadowBlur=0;ctx.shadowOffsetY=0;atlas(ctx,m,top,sz);ctx.restore();
 let inset=top+sz+16*sc;
 let closing=time>=b.close,t=max(0,(closing?b.end:b.close)-time);
 label((closing?'CLOSING':'FOG IN')+'   '+clockText(t),m,inset,max(12,14*sc),closing?verm:cream,'left');
 if(W>750){
 let near=town.zones.reduce((a,q)=>squareD(P,q)<squareD(P,a)?q:a);
 label(near.name.toUpperCase(),m,inset+20*sc,13*sc,goldUI,'left');
 for(let j=0;j<8;j++){
 let a=T*j/8-P.yaw;a=atan2(sin(a),cos(a));if(abs(a)>1.22)continue;
 let x=cen+a*min(186*sc,W*.19);
 label(['N','NE','E','SE','S','SW','W','NW'][j],x,pad-4,14*sc,abs(a)<.19?goldUI:cream);
 for(let k=-2;k<=2;k++){let l=x+k*.157*min(186*sc,W*.19);strokePath([l,pad+8,l,pad+8+(k===0?8:4)],'#ffe3b491',1)}
 }
 strokePath([cen-5,pad-21,cen+5,pad-21,cen,pad-16],verm,0,true,true);
 }
 label(b.alive+'  ALIVE',W-m,pad,24*sc,cream,'right','serif');
 label(b.frags+(b.frags===1?'  RIVAL   /   ':'  RIVALS   /   ')+b.zeds+'  INFECTED',W-m,pad+24*sc,max(11,13*sc),goldUI,'right');
 if(!narrow)label(score.toLocaleString('en-US')+'   PTS',W-m,pad+45*sc,14*sc,cream,'right');
 if(W>740)b.feed.forEach((f,j)=>{if(f.until>time)label(f.text,W-m,pad+(91+j*21)*sc,14*sc,f.text.startsWith('You')?goldUI:'#ffded1','right')});
 let w=min(W*.32,201*sc);
 ctx.fillStyle='#152335';ctx.fillRect(m,bottom-23*sc,w,5*sc);ctx.fillStyle='#87dfff';ctx.fillRect(m,bottom-23*sc,P.armor*w/100,5*sc);
 label('◇ '+P.armor,m+w,bottom-41*sc,16*sc,'#92eaff','right');
 if(touchMode){let h='Med '+P.kits,k='Siren '+P.bombs;if($('#theal').textContent!==h)$('#theal').textContent=h;if($('#tlure').textContent!==k)$('#tlure').textContent=k}
 if(!touchMode)label('H   MED  '+P.kits+'     G   SIREN  '+P.bombs,m,bottom-72*sc,14*sc,cream,'left');
 if(!touchMode&&W>800)label(time<12?'M   MAP     /     F   DASH     /     Q   SWAP     /     R   RELOAD':'M   MAP     /     Q   '+guns[kit[1-slot].id].name.toUpperCase()+'     /     ESC   PAUSE',cen,bottom,13*sc,cream);
 let status=b.heal?'HEALING   '+b.heal.toFixed(1):b.boost>time?'OVERDRIVE   '+Math.ceil(b.boost-time):b.scan>time?'SCAN   '+Math.ceil(b.scan-time):b.parts?'DAMAGE   +'+b.parts*12+'%':'';
 if(status)label(status,cen,H*.74,max(13,15*sc),'#95ffe5');
 if(b.outside||distance(P,b.next)>b.next.r){
 let d=atan2(b.next.x-P.x,P.z-b.next.z)-P.yaw,dist=Math.ceil(distance(P,b.next)-b.next.r);
 ctx.save();ctx.translate(cen,H*.84);ctx.rotate(d);strokePath([-9,5,0,-9,9,5,0,1],b.outside?verm:goldUI,0,true,true);ctx.restore();
 label((b.outside?'GET INSIDE':'SAFE ZONE')+'   '+dist+' m',cen,H*.84+21*sc,15*sc,b.outside?'#ffbd72':cream)
 }
}
function fieldReport(win){
 let a=BR;let rank=win?1:max(2,a.alive);if(!a.stats){a.stats=true;
 opts.matches=(opts.matches||0)+1;opts.victories=(opts.victories||0)+(win?1:0);opts.frags=(opts.frags||0)+a.frags;opts.top=max(opts.top||0,score);opts.best=max(opts.best,score);save()}
 toll();openPanel('finish','<div class="kicker">Dawnport &nbsp; / &nbsp; '+clockText(time)+' survived</div><h1>'+(win?'Last survivor':'Placed #'+rank+' of 12')+'</h1><p>'+(win?'You survived the night.':'Eliminated by '+a.cause)+'</p><div class="score">'+[['Score',score.toLocaleString('en-US')],['Rivals',a.frags],['Infected',a.zeds],['Headshots',critical],['Accuracy',Math.round(connections/max(1,shotCount)*100)+'%']].map(a=>'<div><small>'+a[0]+'</small><strong>'+a[1]+'</strong></div>').join('')+'</div><div class="links"><button class="paint" id="again">'+icon('play')+'Deploy again</button><button id="change">Change drop</button><button id="exit">Main menu</button></div>');
 $('#again').onclick=()=>start(false,true,a.drop);$('#change').onclick=()=>{home();deployment()};$('#exit').onclick=home
}
function deployment(){
 if(!ready())return;preparePort();let chosen=0;
 openPanel('brief','<div class="board"><div class="plan"><canvas id="plan" width="720" height="720"></canvas></div><div class="briefing"><div class="kicker">Dawnport &nbsp; / &nbsp; Solo vs AI</div><h1>Zombie Royale</h1><p>Outlast 11 armed rivals. The dead return as runners. Scavenge supplies and move to the white circle before the toxic fog closes.</p><h3>Choose your drop</h3><div class="choices"></div><p id="situation"></p><button class="paint" id="deploy">'+icon('play')+'Deploy</button><p class="hint">'+(touchMode?'Tap the map in combat for a larger view.':'M  Map &nbsp; · &nbsp; H  Medkit &nbsp; · &nbsp; G  Siren bomb')+'</p></div></div>',home,'dropPanel');
 let cn=$('#plan'),c=cn.getContext('2d'),names=['Market Street',...town.zones.map(a=>a.name)];
 function select(j){chosen=j;atlas(c,0,0,720,true,false);
 for(let i=0;i<8;i++){let a=town.spawns[i],x=360+a.x*720/88,y=360+a.z*720/88;c.fillStyle=i===j?'#ffc067':'#ff7547';c.beginPath();c.arc(x,y,i===j?12:6,0,T);c.fill();if(i===j){c.strokeStyle='#ffbf78';c.lineWidth=3;c.beginPath();c.arc(x,y,23,0,T);c.stroke()}}
 $('#situation').textContent=['Central approach with a clear view of the bell tower.','Open crossroads. Watch every approach.','Use the tombstones and narrow paths as cover.','Break lines of sight around the foundry.','The harbor is at your back. Move inland early.','Use wrecked vehicles to dodge incoming fire.','The gate funnels enemies into your sights.','Follow the container lanes toward the center.'][j];
 $('#deploy').innerHTML=icon('play')+'Deploy  ·  '+names[j];
 panel.querySelectorAll('[data-spot]').forEach(b=>b.classList.toggle('on',+b.dataset.spot===j))
 }
 $('.choices').innerHTML=names.map((n,i)=>'<button data-spot="'+i+'">'+n+'</button>').join('');
 panel.querySelectorAll('[data-spot]').forEach(b=>b.onclick=()=>select(+b.dataset.spot));
 cn.onclick=e=>{let r=cn.getBoundingClientRect(),pt={x:(e.clientX-r.left)/r.width*88-44,z:(e.clientY-r.top)/r.height*88-44};select(town.spawns.slice(0,8).reduce((best,q,j)=>squareD(pt,q)<squareD(pt,town.spawns[best])?j:best,0))};
 $('#deploy').onclick=()=>start(false,true,chosen);select(0)
}

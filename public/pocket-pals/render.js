// Pocket Pals. Local vector artwork for the miniature tabletop and toy figures.
// Stage decorations are baked once; animated parts reuse small sprite canvases.
import {W,H,MAPS,KITS} from './sim.js';
const TAU=Math.PI*2, ink='#49354b', white='#fffdf6', honey='#ffca45';
const teams=['#37bbfa','#ff628c'], deep=['#1c5cb3','#be3766'];
const fur=['#fffdf4','#ffbd5c','#86e8ab','#c48660'];
const shade=['#ecc7ce','#ef7942','#2ab692','#884961'];
const arms=['#64dbe5','#ff84a6','#b299ff','#ff9753'];
const sin=Math.sin, cos=Math.cos;
function grad(c,y,h,...colors) {
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
}
function paint(c,fill,line,lw) {
  if (fill) {c.fillStyle=fill;c.fill()}
  if (line) {c.strokeStyle=line;c.lineWidth=lw||1;c.stroke()}
}
function box(c,x,y,w,h,r,f,b,l) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x,y,w,h,r);
  else {
    r=Math.min(r,w/2,h/2);
    c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
    c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r); c.closePath();
  }
  paint(c,f,b,l);
}
function dot(c,x,y,rx,ry,f,b,l,rot=0) {
  c.beginPath();c.ellipse(x,y,rx,ry,rot,0,TAU);paint(c,f,b,l);
}
function path(c,arr,f,b,l) {
  c.beginPath();c.moveTo(arr[0],arr[1]);
  for(let i=2;i<arr.length;i++) {
    let a=arr[i];
    if(Array.isArray(a)){
      if(a.length===4)c.quadraticCurveTo(...a);else c.bezierCurveTo(...a)
    } else c.lineTo(a,arr[++i])
  }
  paint(c,f,b,l)
}
function line(c,color,lw,...arr){path(c,arr,null,color,lw)}
function star(c,x,y,r,f,b,l,arms=5,p=.57,rot=0){
  c.beginPath();
  for(let i=0;i<2*arms;i++){
    let a=rot+i*Math.PI/arms,rr=r*(i%2?p:1);
    c.lineTo(x+sin(a)*rr,y-cos(a)*rr);
  }
  c.closePath();paint(c,f,b,l);
}
function place(c,x,y,a=0,s=1){c.save();c.translate(x,y);if(a)c.rotate(a);if(s!==1)c.scale(s,s)}
function soft(c,x,y,rx,ry,tint='#5726354c'){
  place(c,x,y);c.scale(rx,ry);
  let g=c.createRadialGradient(0,0,.1,0,0,1);g.addColorStop(0,tint);g.addColorStop(1,'#57263800');
  dot(c,0,0,1,1,g);c.restore();
}
function face(c,hero){
  let f=fur[hero],s=shade[hero];
  const darkest='#3e2b40';
  c.lineCap=c.lineJoin='round';
  if(hero===0){
    // Long ear and flop
    place(c,17,-97,.28);
    dot(c,0,-18,12,24,grad(c,-42,48,white,f,s),ink,3.7);
    dot(c,0,-17,6,17,'#ff9cae');line(c,'#ffcdd3',2,-2,-27,-2,-23);c.restore();
    path(c,[-8,-89,[-8,-139,-45,-136,-50,-106],[-53,-85,-26,-89,-30,-108],[-23,-98,-26,-88],-8,-89],grad(c,-130,40,f,f,s),ink,3.7);
    line(c,'#feb1bf',5,-33,-116,[-42,-114,-42,-103]);
    line(c,ink,2.6,-31,-108,[-29,-113,-25,-113]);
  }else if(hero===1){
    for(let i of [-1,1]){
      place(c,i*26,-98,.26*i);path(c,[-15,6,-7,-21,[-2,-34,6,-23],16,6],f,ink,4);
      path(c,[-8,0,-3,-15,[0,-22,4,-15],10,0],'#f47e77');c.restore()
    }
  }else{
    for(let i of [-1,1]){
      dot(c,i*26,-99,18,18,grad(c,-117,30,f,s),ink,4);
      if(hero===3)dot(c,i*26,-99,11,11,'#ffb690');
    }
  }
  // Squishy face and cheek highlights
  const head=[-44,-66,[-44,-93,-30,-109,-3,-109],[28,-109,43,-95,45,-71],[47,-50,36,-39,3,-38],[-30,-37,-44,-48,-44,-66]];
  path(c,head,grad(c,-109,72,f,f,f,s),ink,4);
  if(hero===1) {
    for(let i=-1;i<=1;i++) dot(c,10*i,-102,3.7,7-Math.abs(i)*2,'#d7673c');
    path(c,[-31,-47,[-32,-60,-14,-61,-9,-68],[9,-86,15,-66,24,-62],[38,-58,35,-52,34,-49],[25,-38,-16,-35,-31,-47]],'#fff1d8');
    for(let i of [-1,1])for(let j=0;j<2;j++)line(c,ink,2.3,i*32,-62+j*6,i*48,-65+j*10);
  }else if(hero===3){
    dot(c,4,-60,18,13,'#ffdfb7');
  }else if(hero===2){
    for(let i of [-1,1])dot(c,i*26,-98,16,17,f);
    path(c,[-40,-62,[-21,-72,29,-74,43,-63],[40,-33,-34,-32,-40,-62]],'#ddffd4');
  }
  const eyes=hero===2?[-94,25]:[-70,18];
  for(let i of [-1,1]){
    let x=i*eyes[1]+4,y=eyes[0];
    dot(c,x+6*i,hero===2?-72:-60,8,4,'#ff819b',null,0,.08*i);
    dot(c,x,y,hero===2?6:5.5,8.3,darkest);
    dot(c,x-1.4,y-3,2.1,2.2,white);
    dot(c,x+1.4,y+4,1.5,1.2,'#a06a6b');
    if(hero!==2)line(c,ink,2.4,x-3,-83,[x,-85,x+3,-83])
  }
  if(hero===2){
    for(let i of [-1,1])dot(c,i*4+4,-78,1.5,2,ink);
    line(c,ink,3,-7,-72,[3,-61,15,-72]);
    place(c,-16,-108,-.28);path(c,[-10,1,-13,-14,-4,-8,0,-19,5,-8,14,-15,10,1,-10,1],honey,ink,3);c.restore();
  }else{
    dot(c,4,-64,hero===3?6:3.6,hero===3?4:2.6,hero===0?'#e17b86':ink);
    line(c,darkest,2.6,-3,-60,[0,-55,4,-61],[8,-55,12,-60]);
    if(hero===0){
      // Striped terry band
      path(c,[-42,-83,[-40,-96,-34,-99],[-14,-105,22,-102,36,-96],[42,-88,43,-80],[0,-92,-42,-83]],grad(c,-104,24,'#ffadba','#ff688e','#da4277'),ink,3);
      line(c,'#fff0e9',4,-38,-91,[-4,-99,39,-88])
    }
    place(c,-31,-89,-.27);star(c,0,0,13,honey,ink,3);star(c,0,-2,8,'#ffeb86');dot(c,-3,-3,2,2,white);c.restore()
  }
}
function suit(c,hero,team){
  const color=teams[team]||arms[hero];
  let seam=deep[team]||ink;
  dot(c,-23,-22,10,10,white,ink,3.5);
  box(c,-23,-52,47,45,16,grad(c,-52,45,white,color,seam),ink,3.5);
  box(c,-11,-35,25,22,6,'#ffecc8',ink,2.4);
  box(c,-5,-29,12,5,2,honey,ink,1.8);
  box(c,-26,-49,51,16,9,color,ink,3);
}
function foot(c,hero){dot(c,0,0,11,7.5,grad(c,-7,15,fur[hero],shade[hero]),ink,3);line(c,'#fff5e194',2.5,-5,-2,0,-3)}
function gun(c,k,hero){
  c.lineCap=c.lineJoin='round';
  const pale=arms[k],dark=['#268fae','#db4d74','#7456c0','#eb5940'][k];
  // Muzzle faces right. Pivot at the forepaw.
  box(c,-7,3,14,18,4,'#735973',ink,3);
  if(k===0){
    dot(c,10,-11,13,13,grad(c,-22,23,'#f0ffff','#98f5ff','#47c4e5'),ink,3);
    dot(c,6,-16,4,3,white);dot(c,15,-15,2,2,white);
    box(c,5,-15,28,6,3,white,ink,2);
  }else if(k===1){
    box(c,0,-18,42,15,7,grad(c,-18,15,white,pale,dark),ink,3);
    for(let i=8;i<38;i+=9)line(c,white,3,i,-15,i-4,-7);
  }else if(k===2){
    box(c,-6,-18,23,12,6,grad(c,-18,12,white,pale,dark),ink,3);
    box(c,12,-20,10,15,4,honey,ink,2);
  }else{
    box(c,-5,-21,27,17,6,grad(c,-21,16,'#fff6cb',pale,dark),ink,3);
    line(c,white,3,2,-18,11,-18);
  }
  const d=k===2?49:39;
  box(c,5,-7,d,15,5,grad(c,-7,15,white,'#ffda7a','#e99343'),ink,2.6);
  box(c,-13,-10,43,24,8,grad(c,-10,25,white,pale,pale,dark),ink,3);
  line(c,white,2.5,-7,-6,6,-6);
  const b=[12,17,9,15][k];
  box(c,d-6,-b,14,b*2,5,grad(c,-b,2*b,white,pale,dark),ink,3);
  dot(c,d+7,0,5.3,b-1,white,ink,2.5);dot(c,d+8,0,3,b-5,ink);
  star(c,14,1,8,honey,ink,1.8);
  dot(c,-10,8,9,8,grad(c,0,16,fur[hero],shade[hero]),ink,2.8);
}
// Vector preview. Origin center-bottom. Keeps sharp contours at lobby scale.
export function drawHero(c,hero,kit,t=0){
  place(c,-14,0);c.lineCap=c.lineJoin='round';
  for(let i of [-1,1]){place(c,i*14,-8);foot(c,hero);c.restore()}
  c.translate(0,2*sin(t*3));suit(c,hero,-1);
  place(c,0,0,.035*sin(t*2));face(c,hero);c.restore();
  place(c,14,-23,-.15+sin(t*3)*.04);gun(c,kit,hero);c.restore();c.restore();
}

function make(width,height) {
  const a=document.createElement('canvas');
  a.width=width;a.height=height;return a;
}
function raised(c,w,h,depth,r,side,top,border='#896175'){
  c.save();
  c.shadowColor='#50274750';c.shadowBlur=12;c.shadowOffsetX=6;c.shadowOffsetY=9;
  box(c,0,1,w,h,r,side);c.restore();
  box(c,0,0,w,h,r,side,border,2.4);
  box(c,0,-4,w,h-depth+4,r,top,border,2.4);
  box(c,3,-1,w-6,h-depth-2,r-2,null,'#fffef59c',2.5);
}
function flower(c,x,y,r,petal='#fff9e1'){
  for(let i=0;i<6;i++)dot(c,x+.64*r*sin(i*TAU/6),y+.64*r*cos(i*TAU/6),r*.45,r*.45,petal);
  dot(c,x,y,r*.42,r*.42,honey);
}
function tape(c,x,y,a,color){
  place(c,x,y,a);box(c,-52,-14,104,28,1,color);
  for(let i=-43;i<50;i+=15){
    line(c,'#fff8e35f',7,i-5,-11,i+4,11)
  }
  c.restore()
}
function doodle(c,x,y,r,a,stroke){
  place(c,x,y,a,r/45);line(c,stroke,4,-31,0,[-48,-6,-33,-22,-26,-13],[-25,-42,24,-45,30,-16],
    [43,-26,52,-7,35,-2],[40,34,-28,36,-31,0]);
  dot(c,-9,-8,3.5,6,stroke);dot(c,15,-8,3,6,stroke);
  line(c,stroke,3,-3,-2,[3,7,9,-2]);c.restore();
}
function paperclip(c,x,y,a,tint){
  place(c,x,y,a);
  const wires=[-6,-8,-6,22,[-6,37,14,37,14,22],14,-22,[14,-42,-13,-42,-13,-22],-13,19,[-13,33,5,33,5,20],5,-13,[5,-23,-5,-23,-5,-13],-5,8];
  c.translate(2,3);line(c,'#7b4a5333',6,...wires);c.translate(-2,-3);line(c,tint,4,...wires);
  c.translate(-1,-1);line(c,'#ffffff88',1,...wires);c.restore()
}
function desk(c,rnd) {
  // Maple grain, graph paper and overlapping sticky notes.
  for(let y=0;y<H;y+=120){
    c.fillStyle=grad(c,y,120,'#f5c18d','#ffcf9d','#fac795');
    c.fillRect(0,y,W,120);line(c,'#dc9570',2,0,y,W,y);
    line(c,'#ffe6b0',2,0,y+2,W,y+2);
    for(let j=0;j<32;j++){
      let x=rnd()*W,q=y+6+rnd()*100;
      line(c,j%3?'#fff5d335':'#ba6f431e',rnd()*2,x-190,q,[x-16,q+rnd()*12,x+25,q-rnd()*9,x+182,q+2])
    }
  }
  place(c,1090,610,.19);
  box(c,-128,-90,238,238,4,'#fff5c0');
  for(let i=-64;i<150;i+=21)line(c,'#ef9c9a8c',1.5,-118,i,98,i);
  line(c,'#ff939d',2,-88,-90,-88,136);
  doodle(c,0,54,55,-.2,'#dd8376');c.restore();
  place(c,146,100,-.18);box(c,-159,-140,267,218,4,'#ffaf93');
  box(c,-146,-118,256,188,4,'#fff7b1');doodle(c,-22,-6,62,.14,'#d68c69');c.restore();
  place(c,602,352,-.083);
  c.save();c.shadowColor='#9d594260';c.shadowBlur=18;c.shadowOffsetY=7;
  box(c,-383,-236,778,489,7,'#eeb5a0');c.restore();
  box(c,-388,-244,778,490,5,'#fff5e4');
  for(let i=-370;i<390;i+=24)line(c,'#91bdd761',1,-1+i,-244,i,246);
  for(let i=-228;i<246;i+=24)line(c,'#91bdd761',1,-388,i,390,i);
  line(c,'#ee8f8588',2,-324,-244,-324,245);
  for(let i=-162;i<220;i+=160)dot(c,-366,i,8,8,'#f2c594','#e5b38a',2);
  let pencil='#7396b882';star(c,-212,-28,24,null,pencil,4,5,.54,-.4);
  star(c,-169,-47,12,null,pencil,3);doodle(c,225,63,40,.2,pencil);
  line(c,pencil,3,117,152,[164,182,197,97,167,116],[132,129,224,168,240,108]);
  line(c,pencil,3,223,116,242,105,249,123);
  tape(c,-320,-237,-.23,'#f89994dc');tape(c,355,231,-.28,'#8ddfd2e6');
  c.restore();
  paperclip(c,700,127,.4,'#8f9fdf');paperclip(c,201,522,-.49,'#f18c87');
  paperclip(c,987,97,-.7,'#73bcbd');
  place(c,254,719,.21);box(c,-264,-42,552,85,4,'#f9b54e','#cd785f',2);
  for(let i=0;i<54;i++){let x=-245+i*10;line(c,'#a65750',i%5?1:2,x,-42,x,i%5?-31:-16)}
  c.restore();tape(c,1135,55,.31,'#f79896ec');
  tape(c,90,450,-.3,'#96decbdb');
  for(const [x,y] of [[1033,623],[164,625],[192,68],[1076,304]])flower(c,x,y,17)
}
function stationery(c,w,h,i){
  if(i===3||i===7){
    let a=i===3?'#ffa4b6':'#96dcce',b=i===3?'#d95983':'#46a4a5';
    raised(c,w,h,11,10,b,grad(c,0,h,'#fff6ee','#eacbd2'));
    box(c,-1,24,w+2,h-50,4,b,'#895a75',1.7);
    box(c,-1,17,w+2,h-50,4,grad(c,17,h-50,a,a,b),'#895a75',1.7);
    for(let y=22;y<h-40;y+=10)line(c,'#fff6ee44',3,4,y,49,y);
    flower(c,w/2,h/2-9,17);return;
  }
  if(i===0||i===4){
    let a=i===0?'#9ce1d9':'#ffacbf',b=i===0?'#3eb0b3':'#de537a';
    raised(c,w,h,14,12,b,grad(c,0,h,a,b));
    box(c,-1,4,w+2,h-9,9,'#fff1cc','#925977',2);
    for(let j=1;j<4;j++)line(c,'#dcb48f',1,5,h-15+j*3,w-6,h-15+j*3);
    box(c,-2,-7,w+4,h-10,10,grad(c,0,h,a,b),'#805575',2.4);
    box(c,2,-4,w-4,h-17,8,null,'#fff8e560',2);
    for(let y=8;y<h-17;y+=16){
      dot(c,11,y,4.2,4.2,'#715479');
      line(c,'#88546e',6,-2,y+1,[2,y-5,11,y]);
      line(c,'#fff2d1',3,-2,y,[2,y-5,11,y-1])
    }
    box(c,27,12,80,39,5,'#fff2d8');line(c,b,3,39,26,95,26);line(c,b,2,39,37,80,37);
    doodle(c,70,89,30,-.08,'#fff6df');star(c,33,70,9,honey,white,2);
    return;
  }
  let yellow=i===1||i===5;
  let a=yellow?'#ffdb72':'#c5bbff',b=yellow?'#f2995d':'#9785d8';
  raised(c,w,h,13,22,b,grad(c,0,h,a,a,b));
  box(c,6,4,w-12,h-24,18,null,'#fffaed9f',2);
  c.setLineDash([3,5]);box(c,10,6,w-20,h-28,17,null,'#90596f94',1.6);c.setLineDash([]);
  line(c,'#97627c',6,19,17,w-18,17);c.setLineDash([2,4]);line(c,'#fff6df',3,19,17,w-18,17);c.setLineDash([]);
  box(c,w-40,14,13,16,4,white,'#916179',2);
  dot(c,w-34,35,9,9,honey,'#906079',2);dot(c,w-34,35,3,3,'#986079');
  if(yellow){for(let k=0;k<3;k++)flower(c,42+k*37,51,13+k%2*7)}
  else {
    place(c,w*.5,h*.51,-.15);star(c,0,0,25,honey,white,4);dot(c,-5,0,2,3,ink);dot(c,5,0,2,3,ink);
    line(c,ink,2,-2,4,[0,7,2,4]);c.restore();
    for(let i of [-1,1])star(c,w/2+i*40,h*.48,10,white,null,0,4)
  }
}

function berry(c,x,y,r,a=0){
  place(c,x,y,a,r/20);
  path(c,[-17,-4,[-20,-22,20,-22,17,-4],[15,8,3,22,0,22],[-6,22,-17,6,-17,-4]],
    grad(c,-17,40,'#ffb0a9','#ff5867','#de3d69'),'#c84255',1.4);
  for(let j=0;j<3;j++)for(let i=0;i<3-j;i++)dot(c,i*9-9+j*4.5,j*8-5,1.4,2.2,'#fff1ac');
  for(let i of [-1,0,1])dot(c,i*6,-15-(1-Math.abs(i))*3,4,9,'#70b364','#589157',1,i*.97);c.restore()
}
function picnic(c,rnd){
  c.fillStyle='#ffdfcf';c.fillRect(0,0,W,H);
  c.fillStyle='#ff859867';
  for(let i=0;i<W;i+=92){c.fillRect(i,0,46,H);c.fillRect(0,i,W,46)}
  c.fillStyle='#fff9e329';for(let i=0;i<W;i+=6){c.fillRect(i,0,2,H);c.fillRect(0,i,W,2)}
  c.save();c.shadowColor='#9753516b';c.shadowBlur=12;c.shadowOffsetY=7;
  dot(c,600,360,544,398,'#fff9e6');c.restore();
  for(let i=0;i<80;i++)dot(c,600+544*cos(i*TAU/80),360+398*sin(i*TAU/80),22,22,'#fff9e6');
  dot(c,600,360,528,382,null,'#f4bba8',3);
  c.setLineDash([8,10]);dot(c,600,360,514,368,null,'#facbb1',3);c.setLineDash([]);
  dot(c,600,360,500,354,grad(c,0,720,'#ffe8be','#ffe4c5','#ffdbb0'));
  for(let i=0;i<130;i++){
    let x=rnd()*W,y=rnd()*H;
    dot(c,x,y,rnd()*4+3,2.5,['#f58b87a7','#ffb152b3','#7fd3bda5','#fffcee'][i%4],null,0,rnd()*5)
  }
  for(let [x,y,r] of [[40,60,50],[120,665,38],[1080,74,40],[1154,659,54]]){
    soft(c,x+3,y+10,r*1.3,r*1.2);berry(c,x,y,r,rnd()*2-1);flower(c,x-55,y+11,21);flower(c,x+55,y+9,13)
  }
}
function treats(c,w,h,i){
  if(i%4===3){
    raised(c,w,h,13,13,'#c8754d',grad(c,0,h,'#ffdc96','#f9aa4e'),'#ae6a4f');
    for(let x=10;x<w-14;x+=20)for(let y=7;y<h-23;y+=21)box(c,x,y,15,15,4,grad(c,y,15,'#c26d42','#eb9854'),'#ffda8b',2);
    place(c,w/2,h*.4,.2);box(c,-16,-16,32,32,6,'#f9b438','#be8041',2);box(c,-16,-20,32,32,6,'#fff192','#f9dc6f',2);c.restore();
    return
  }
  const chocolate=i===0||i===4;
  const mint=i===1||i===6;
  const a=chocolate?'#a2524c':mint?'#97ead3':'#ff9cb3',b=chocolate?'#723f48':mint?'#4baf9c':'#d8547a';
  raised(c,w,h,24,14,chocolate?'#9b594e':'#faba6b',a,'#a9605a');
  box(c,2,h-16,w-4,9,5,'#fff2d8');
  box(c,0,1,w,h-21,12,b);
  for(let j=11;j<w-4;j+=20)dot(c,j,h-23,9,6+j%7,b);
  box(c,0,-5,w,h-21,13,grad(c,0,h-21,a,a,b),'#ab6060',2.3);
  for(let k=0;k<4;k++)line(c,'#fff8e4a8',3,12,k*18+11,[w*.5,k*18-9,w*.5,k*18+28,w-12,k*18+8]);
  for(let k of [-1,0,1]){
    let x=w/2+k*30,y=(h-25)/2+k*11;
    dot(c,x+2,y+5,19,18,'#7f41585a');dot(c,x,y,19,19,'#fff3cf');
    dot(c,x-3,y-4,14,13,white);
    berry(c,x,y-1,15,k*.32)
  }
}
function plant(c,x,y,size){
  place(c,x,y,0,size);soft(c,4,9,61,59);
  for(let k=0;k<3;k++){
    let n=8-k*2;
    for(let j=0;j<n;j++){
      place(c,0,0,j*TAU/n+k*.4,1-k*.25);
      path(c,[0,3,[-18,-15,-11,-29,0,-41],[17,-27,13,-5,0,3]],grad(c,-40,42,['#78e0bc','#a4ea86','#cff188'][k],['#128981','#2ead84','#63bc7c'][k]),'#3a997c',1.2);
      line(c,'#fff7cc8c',1.8,0,-33,[-5,-25,-3,-16]);c.restore()
    }
  }
  c.restore()
}
function garden(c,rnd){
  c.fillStyle=grad(c,0,H,'#82afa6','#aedfc4','#7cc6a9');c.fillRect(0,0,W,H);
  for(let i=0;i<150;i++) {
    let x=rnd()*W,y=rnd()*H;
    dot(c,x,y,5+rnd()*8,3,'#f9ffe455',null,0,rnd()*4)
  }
  box(c,85,46,1030,628,75,'#458d84','#397d72',3);
  box(c,85,36,1030,630,75,grad(c,36,630,'#ddffe9','#b8f0d5','#aae7c8'),'#529f8c',3);
  c.setLineDash([6,7]);box(c,97,48,1006,606,66,null,'#58a98f',2);c.setLineDash([]);
  for(let y=70;y<=630;y+=24)for(let x=126;x<=1074;x+=24)dot(c,x,y,1.6,1.6,'#78bfaca1');
  star(c,600,360,158,'#d8f6bb86','#ffffc0a1',6,8,.72);
  star(c,600,360,112,null,'#ffffc0a1',4,8,.68);
  for(let s of [0,1]){
    place(c,s?W:0,s?H:0,s*Math.PI);
    const cable=[-30,343,[68,354,87,415,32,421],[-21,428,11,276,46,212],[85,106,95,-12,277,14], [373,27,318,74,360,165]];
    line(c,'#55777172',19,...cable);line(c,'#e3d9c7',15,...cable);c.translate(-2,-3);line(c,'#fffdec',9,...cable);
    plant(c,31,64,2.3);plant(c,122,20,1.7);plant(c,11,145,1.25);flower(c,112,97,22);flower(c,57,119,11);
    plant(c,1072,27,1.3);plant(c,1178,48,2.1);
    flower(c,1083,71,19);flower(c,1145,119,14);c.restore()
  }
}
function keys(c,w,h,i){
  if(i%4===1){
    raised(c,w,h,13,20,'#ce7863','#f9b288','#9c6a6c');
    box(c,7,3,w-14,h-24,16,'#7d514c');
    plant(c,w*.5,h*.42,1.34);flower(c,w*.65,h*.24,13);return
  }
  const wide=w>200,tall=h>150,count=wide?3:tall?2:1;
  const dx=wide?w/3:w,dy=tall?h/2:h;
  raised(c,w,h,9,13,'#566b82','#6f7e94','#53516b');
  for(let j=0;j<count;j++){
    let a=(i+j)%4,b=['#ffe181','#ef96bb','#a593e6','#82dbcb'][a],d=['#dfa451','#c96397','#7866ad','#479f9f'][a];
    let x=wide?dx*j:0,y=tall?dy*j:0;
    box(c,x+2,y-6,dx-4,dy,12,d,'#645276',2);
    box(c,x+4,y-11,dx-8,dy-9,12,grad(c,y-10,dy,white,b,b),'#655477',2.2);
    box(c,x+8,y-7,dx-16,dy-18,10,null,'#fffff5ac',2.5);
    place(c,x+dx/2,y+dy/2-14);
    if(wide){
      c.font='900 32px Nunito,sans-serif';c.textAlign='center';c.textBaseline='middle';
      c.fillStyle='#594667';c.fillText((i?'POP':'PAL')[j],0,1);
    }else if(tall){
      line(c,'#64577d',6,-13,-1,0,-13,13,-1);line(c,'#64577d',6,-13,13,0,1,13,13);
    }else{
      flower(c,0,0,24);dot(c,-4,0,1.5,2.5,ink);dot(c,4,0,1.5,2.5,ink)
    }
    c.restore()
  }
}

function tabletop(map){
  const canvas=make(W,H),c=canvas.getContext('2d');
  c.lineJoin=c.lineCap='round';
  let seed=19;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  if(map===3){
    c.fillStyle=grad(c,0,H,'#717793','#a4a9ba');c.fillRect(0,0,W,H);
    for(let i=0;i<W;i+=40){
      line(c,'#fff9f83e',1,i,0,i,H);line(c,'#fff9f83e',1,0,i,W,i)
    }
    return canvas
  }
  ;[desk,picnic,garden][map](c,rnd);
  // Fine paper grain is part of the cached bitmap, never regenerated in play.
  for(let i=0;i<7200;i++){
    c.fillStyle=i%2?'#67314914':'#fff8e743';
    c.fillRect(rnd()*W,rnd()*H,rnd()*3+.5,rnd()*1.5+.3)
  }
  MAPS[map].walls.forEach(({x,y,w,h},i)=>{
    place(c,x,y);[stationery,treats,keys][map](c,w,h,i);c.restore()
  });
  // Daylight through a nearby window.
  for(let j=0;j<3;j++){
    let x=60+j*312;path(c,[x,0,x+258,0,x-90,720,x-358,720],grad(c,0,H,'#fff9d333','#ffffe605'))
  }
  let v=c.createRadialGradient(W/2,H/2,270,W/2,H/2,713);
  v.addColorStop(0,'#84436900');v.addColorStop(1,'#75456334');c.fillStyle=v;c.fillRect(0,0,W,H);
  return canvas;
}
const stages=[];
function overlay(c,walls){
  for(const {x,y,w,h} of walls){
    box(c,x,y,w,h,7,'#28203f55','#31233cdb',6);
    box(c,x,y,w,h,7,null,'#fff9eb',2);
    c.save();c.clip();
    for(let i=-h;i<w;i+=22)line(c,'#fff2cf44',5,x+i,y+h,x+i+h,y);
    c.restore();
    const L=Math.min(w/2,h/2,16);
    for(let i of [1,-1])for(let j of [1,-1]){
      place(c,i>0?x:x+w,j>0?y:y+h);c.scale(i,j);
      line(c,honey,4,L,0,6,0,[0,0,0,6],0,L);c.restore();
    }
  }
}
export function drawMap(c,opts,background) {
  const m=opts.map;
  if(m!==3) {c.drawImage(stages[m]||(stages[m]=tabletop(m)),0,0);return}
  c.save();c.lineCap=c.lineJoin='round';
  const w=background&&(background.videoWidth||background.naturalWidth||background.width);
  const h=background&&(background.videoHeight||background.naturalHeight||background.height);
  if(w&&h&&!(background.readyState<2)){
    const f=Math.min(w/W,h/H);
    c.drawImage(background,(w-W*f)/2,(h-H*f)/2,W*f,H*f,0,0,W,H);
    c.fillStyle='#291e3129';c.fillRect(0,0,W,H);
  }else c.drawImage(stages[m]||(stages[m]=tabletop(m)),0,0);
  overlay(c,opts.walls||[]);c.restore();
}

const sprites=new Map();
function sprite(c,key,x,y,w,h,paintPart,...args){
  let img=sprites.get(key);
  if(!img){
    img=make(w,h);
    const s=img.getContext('2d');s.lineJoin=s.lineCap='round';s.translate(-x,-y);
    paintPart(s,...args);sprites.set(key,img)
  }
  c.drawImage(img,x,y)
}
function arc(c,x,y,r,a,b,color,size){
  c.beginPath();c.arc(x,y,r,a,b);paint(c,null,color,size)
}
function pad(c,p,self,t){
  const color=teams[p.team],d=deep[p.team];
  place(c,p.x,p.y+14);
  dot(c,4,4,27,10,'#541e3944');
  dot(c,0,0,26,10,color,d,3);
  dot(c,0,-2,26,10,color,white,2);
  dot(c,0,-2,20,7,d);
  if(self){
    c.scale(1,.53);
    for(let i=0;i<3;i++){
      const a=t*1.85+i*TAU/3;
      arc(c,0,-3,33,a,a+1.18,ink,6);arc(c,0,-3,33,a,a+1.18,honey,3.8)
    }
  }
  c.restore();
}
function toy(c,p,self,t,hit){
  const h=p.hero,k=p.kit,a=p.a;
  const speed=Math.min(1,Math.hypot(p.vx||0,p.vy||0)/180);
  const stride=sin(t*18+p.id)*speed;
  const facing=cos(a)<0?-1:1;
  const recoil=p.recoil||0,tilt=facing*(cos(a)*.04+(p.vx||0)*.00037);
  const bounce=sin(t*4+p.id)*1.55-Math.abs(stride)*7;
  const lift=Math.max(0,-sin(a));
  place(c,p.x,p.y);
  // A little foreshortening keeps the face visible against the top edge.
  const edge=Math.max(0,1-p.y/42);
  place(c,-cos(a)*recoil*2,19+hit*3+19*edge,0,.5-.10*edge);
  c.scale(facing,1);
  for(let i of [-1,1]){
    place(c,i*(14+stride*7),-8-Math.max(0,stride*i*10),i*stride*.25);
    sprite(c,'f'+h,-14,-11,28,22,foot,h);c.restore();
  }
  c.translate(0,bounce);
  sprite(c,'s'+h+p.team,-38,-55,66,51,suit,h,p.team);
  c.rotate(tilt+stride*.05-hit*.15);
  sprite(c,'h'+h,-56,-146,112,114,face,h);c.restore();
  // Bring the barrel beside the face on upward shots.
  place(c,lift*lift*18*facing,lift*6,a,.52);c.scale(1,facing);
  c.translate(16-9*recoil,2+lift);
  sprite(c,'gun'+h+k,-23,-28,92,56,gun,k,h);
  if(recoil>.58)star(c,k===2?71:60,0,18*recoil,'#fffde4','#ffcb4e',2.3,6,.43,t*8);
  c.restore();
  if(p.shield>0){
    const r=38+sin(t*7+p.id)*1.3;
    dot(c,0,-9,r,r,teams[p.team]+'30',teams[p.team],3.5);
    arc(c,0,-9,r-4,-2.77,-1.74,white,3.5);arc(c,0,-9,r-4,.34,.87,white,3);
    star(c,25,-30,9,white,null,0,4,.27,t*2);
  }
  if(self){
    place(c,0,0,a);
    path(c,[47,-6,57,0,47,6,47,-6],honey,ink,2);
    c.restore()
  }
  if(p.reload>0){
    arc(c,0,0,33,0,TAU,'#412743ab',4);
    arc(c,0,0,33,-Math.PI/2,TAU*(.75-p.reload/KITS[k].reload),honey,4)
  }
  c.restore()
}
const plateCache=[];
function plate(c,p,self){
  const name=self?'YOU':p.name,bot=!self&&p.bot;
  const cached=plateCache[p.id];
  if(cached&&cached.name===name&&cached.bot===bot)return cached;
  const w=Math.min(103,Math.max(61,Math.ceil(c.measureText(name).width)+(bot?34:17)));
  return plateCache[p.id]={w,name,bot}
}
function marker(c,l,self,t){
  const {p,x,y,below,w,bot,name}=l;
  const color=teams[p.team],hp=Math.min(1,p.hp/100);
  place(c,x,y);
  if(self){
    place(c,p.x-x,(below?-1:1)*(21+sin(t*5)*2),below?Math.PI:0);
    path(c,[-8,-3,8,-3,0,5,-8,-3],honey,ink,2);c.restore()
  }
  box(c,-w/2,-16,w,32,9,self?honey:'#302340ee',self?ink:'#fff5e7cf',self?2.4:1.7);
  if(bot){
    place(c,-w/2+14,-4);
    line(c,color,2,0,-5,0,-8);dot(c,0,-8,1.6,1.6,color);
    box(c,-7,-5,14,11,3,color);
    for(const i of [-1,1])box(c,i*3-1,-2,2.3,4.5,1,ink);
    c.restore();
  }
  c.fillStyle=self?ink:white;c.fillText(name,bot?8:0,-4,w-(bot?29:10));
  box(c,-w/2+6,6,w-12,6,3,self?ink:'#211629');
  box(c,-w/2+7,7,Math.max(2,(w-14)*hp),4,2,color);
  c.restore()
}
function missile(c,s,t){
  const k=s.kit,f=teams[s.team],edge=deep[s.team];
  const r=[7,5,8,10][k],len=[22,14,69,23][k];
  place(c,s.x,s.y,s.a);
  path(c,[0,-r,-len,0,0,r],f+'b9');
  line(c,'#fff9eaec',k===2?4:2,-len*.81,0,0,0);
  if(k===2)star(c,0,0,11,f,edge,2,5,.59,t*15);
  else dot(c,0,0,r,r,f,edge,1.9);
  if(k===3){
    c.rotate(t*9);arc(c,0,0,6,.1,2,white,2);arc(c,0,0,6,3.2,5.14,white,2)
  }
  dot(c,-2,-2,2.4,2.4,white);
  c.restore()
}
function effect(c,e){
  const u=Math.min(1,e.age/e.life),q=1-u;
  let f=teams[e.team],k=e.type;
  place(c,e.x,e.y);c.globalAlpha=q*(2-q);
  if(k==='dash'){
    const x=e.tx-e.x,y=e.ty-e.y;
    c.rotate(Math.atan2(y,x));
    let d=Math.hypot(x,y);
    for(let i=-1;i<=1;i++){
      line(c,f,10*q+1,u*d*.6,i*10,d,i*13);
      line(c,white,4*q+1,u*d*.6,i*10,d,i*13)
    }
  }else if(k==='heal'||k==='shield'||k==='spawn'||k==='burst'||k==='splash'){
    const r=(e.r||42)*(1-q*q);
    if(k==='heal')f='#56e795';
    dot(c,0,0,r,r,f+'54',f,9*q+2);
    dot(c,0,0,r*.92,r*.92,null,white,3.5);
    for(let i=0;i<9;i++){
      const a=i*TAU/9+.075*e.id;
      const x=cos(a)*r,y=sin(a)*r;
      if(k==='heal'){
        line(c,white,6,x,y-7,x,y+7);
        line(c,white,6,x-7,y,x+7,y)
      }else star(c,x,y,9*q+2,white,f,1.5,4,.33,u*Math.PI)
    }
  }else{
    const pop=k==='pop',extent=pop?82:k==='hit'?38:24;
    let r=extent*(1-q*q);
    if(pop){
      for(let j=0;j<8;j++)dot(c,.7*r*sin(j*TAU/8),.6*r*cos(j*TAU/8),18*q,15*q,'#fffbf1df');
      dot(c,0,0,r,r,null,white,4*q+1)
    }
    for(let i=0;i<(pop?12:6);i++){
      let a=e.id*.77+i*2.4;
      const d=r*(.73+.38*sin(i*7));
      if(i%2===0){
        star(c,d*cos(a),d*sin(a),q*(pop?14:9)+1,i%4?honey:white,f,1.8,4,.35,a+u*3)
      }else line(c,i%3?f:white,4*q+1,d*cos(a),d*sin(a),(d+16*q)*cos(a),(d+16*q)*sin(a))
    }
    if(pop){
      c.font='900 23px Nunito, system-ui, sans-serif';
      c.textBaseline='middle';c.textAlign='center';c.rotate(-.16);
      c.lineWidth=5;c.strokeStyle=ink;c.strokeText('POP!',0,-9-24*u);
      c.fillStyle=white;c.fillText('POP!',0,-9-24*u)
    }
  }
  c.restore()
}
function objective(c,z,t){
  const color=teams[z.team]||'#ffb831';
  place(c,z.x,z.y);
  dot(c,0,0,z.r,z.r,color+'43','#fffdf3df',8);
  dot(c,0,0,z.r,z.r,null,color,5);
  for(let i=0;i<12;i++){
    const a=t*.46+i*TAU/12;
    arc(c,0,0,z.r-9,a,a+.27,z.contested?teams[i%2]:white,4)
  }
  const r=43+sin(t*4)*2;
  star(c,0,0,r,color,white,5,5,.54,t*.18);
  star(c,0,0,r*.61,'#fff6cf',null,0,5,.54,t*.18);
  c.restore()
}
export function draw(c,snap,opts,mySlot,time,background){
  c.save();c.lineCap=c.lineJoin='round';
  drawMap(c,opts,background);
  if(snap.zone)objective(c,snap.zone,time);
  const players=snap.players.filter(p=>p.hp>0).sort((a,b)=>a.y-b.y);
  for(const e of snap.effects)if(e.type==='dash')effect(c,e);
  for(const p of players)pad(c,p,p.id===mySlot,time);
  for(const p of players){
    let hurt=0;
    for(const e of snap.effects)if(e.type==='hit'&&e.slot===p.id)hurt=Math.max(hurt,1-e.age/e.life);
    toy(c,p,p.id===mySlot,time,hurt)
  }
  for(const e of snap.effects)if(e.type!=='dash')effect(c,e);
  // Keep nameplates off figures in tight skirmishes. Self is always on top.
  const labels=[];
  c.font='900 17px Nunito, system-ui, sans-serif';c.textAlign='center';c.textBaseline='middle';
  players.sort((a,b)=>Number(a.id!==mySlot)-Number(b.id!==mySlot));
  for(const p of players){
    const top=p.y-(p.hero===0?81:76),bottom=p.y+52;
    const tag=plate(c,p,p.id===mySlot),half=tag.w/2;
    const x=Math.max(half+3,Math.min(W-half-3,p.x));
    const free=y=>y>19&&y<H-19&&!players.some(q=>q!==p&&Math.abs(x-q.x)<half+25&&Math.abs(q.y-y-9)<44)
      &&!labels.some(l=>Math.abs(l.x-x)<half+l.w/2+3&&Math.abs(l.y-y)<35);
    if(free(top))labels.push({p,x,...tag,y:top,below:false});
    else if(free(bottom))labels.push({p,x,...tag,y:bottom,below:true});
    else if(p.id===mySlot)labels.push({p,x,...tag,y:top>19?top:bottom,below:top<=19});
    else{
      box(c,p.x-17,p.y+18,34,7,3,ink);
      box(c,p.x-15,p.y+20,30*p.hp/100,3,1.5,teams[p.team])
    }
  }
  for(let i=labels.length-1;i>=0;i--){
    const l=labels[i];marker(c,l,l.p.id===mySlot,time)
  }
  for(const s of snap.shots)missile(c,s,time);
  c.restore()
}

// Pocket Ops. Vector models are drawn once per part and reused across frames.
// Static scenes are composed at world resolution for low-cost mobile rendering.
import {W,H,MAPS,KITS,canSee} from './sim.js';
const TAU=Math.PI*2, ink='#09101a', white='#f6fbff', lime='#ccff45';
const teams=['#36bfff','#ff4e44'], deep=['#0063ca','#d81a2b'];
const suitColors=[
 // highlight, upper shell, shadow, seam, visor, glass, accent
 ['#92a4b5','#3c5062','#1c2b39','#0b151e','#66fbff','#006b99',lime],
 ['#ffffff','#e3e9ef','#8c9bac','#435262','#ffcb59','#d84711','#ff7132'],
 ['#ffe2b0','#c5986b','#83654a','#443d38','#c9fe92','#278579','#f7b43a'],
 ['#a593ca','#393853','#22213a','#161427','#eb8aff','#7020e3','#b083ff']
];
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
function place(c,x,y,a=0,s=1){c.save();c.translate(x,y);if(a)c.rotate(a);if(s!==1)c.scale(s,s)}
function soft(c,x,y,rx,ry,tint='#06090f96'){
  place(c,x,y);c.scale(rx,ry);
  let g=c.createRadialGradient(0,0,.1,0,0,1);g.addColorStop(0,tint);g.addColorStop(1,'#06090f00');
  dot(c,0,0,1,1,g);c.restore();
}
function poly(c,coords,fill,edge=ink,lw=2){
  c.beginPath();c.moveTo(coords[0],coords[1]);
  for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.closePath();paint(c,fill,edge,lw)
}
function inset(c,x,y,w,h,s,fill,edge,lw=1){
  poly(c,[x+s,y,x+w-s,y,x+w,y+s,x+w,y+h-s,x+w-s,y+h,x+s,y+h,x,y+h-s,x,y+s],fill,edge,lw)
}
function helmet(c,n,team){
  const [hi,top,side,low,light,glass,trim]=suitColors[n];
  const shell=grad(c,-126,72,hi,top,top,side,low);
  const band=teams[team]||trim;
  c.translate(0,-14);c.scale(n===2 ? .98 : .87,.89);
  // Ballistic shell, rim and raised segmented brow.
  for(let dir of [-1,1]){
    c.save();c.scale(dir,1);
    if(n===0||n===3){
      poly(c,[10,-112,29,n===3?-141:-133,34,-100,16,-90],grad(c,-138,34,hi,side,low),ink,3);
      poly(c,[19,-114,28,-127,29,-111],low,null);
      line(c,trim,2.5,22,-111,27,-116)
    }else if(n===1){
      poly(c,[10,-105,40,-121,32,-91],side,ink,3)
    }else inset(c,19,-125,15,33,4,side,ink,3);
    c.restore()
  }
  path(c,[-37,-80,[-42,-110,-26,-125,-7,-126],[27,-130,39,-112,39,-86],34,-66,18,-56,-12,-56,-31,-65,-37,-80],shell,ink,3.5);
  if(n===0||n===3)poly(c,[-32,-101,-21,-117,-4,-122,25,-118,36,-103,29,-106,6,-110,-18,-107],side,null);
  if(n===0){
    poly(c,[-8,-124,-1,-125,15,-107,18,-102,11,-102],lime,null);
    line(c,white,1.4,5,-123,20,-105)
  }else if(n===1){
    poly(c,[-4,-126,10,-126,27,-103,13,-104],hi,side);
    line(c,trim,3,11,-123,24,-106)
  }else if(n===2){
    inset(c,-25,-118,54,17,4,side,low,2);
    inset(c,-20,-116,44,12,3,top,low,1.4);
    for(let i=0;i<4;i++)line(c,low,2,-13+i*9,-113,-11+i*9,-108)
  }else{
    for(let i=0;i<3;i++)line(c,light,2,-13+i*8,-117,-7+i*8,-110)
  }
  // Recessed visor glass. Deliberately faceless.
  const mask=n===1?[-24,-98,-3,-96,14,-94,38,-99,35,-79,15,-66,-13,-76]:
    n===2?[-20,-99,34,-99,38,-94,36,-75,-17,-75,-23,-82]:
    [-24,-98,1,-96,15,-94,37,-99,36,-85,23,-73,5,-74,-15,-79];
  poly(c,mask,grad(c,-99,29,light,glass,ink,ink),ink,6);
  c.save();c.clip();
  poly(c,[-27,-99,12,-97,15,-94,35,-101,42,-93,15,-87,-31,-94],light,null);
  poly(c,[-19,-100,0,-99,15,-72,3,-71],'#efffff4f',null);
  poly(c,[15,-96,22,-96,32,-76,28,-78],'#fdffff47',null);
  line(c,white,1.8,-12,-95,3,-93);
  line(c,light,1.6,-13,-82,14,-78,27,-80);c.restore();
  line(c,hi,2,-20,-103,15,-99,35,-104);
  // Cheek guards, respirator, comms headset.
  poly(c,[-33,-92,-19,-89,-8,-75,12,-68,6,-55,-16,-60,-30,-69],grad(c,-90,35,top,side,low),ink,2.4);
  poly(c,[39,-93,34,-82,23,-72,16,-65,20,-57,34,-66,39,-79],side,ink,2);
  if(n===1){
    poly(c,[-5,-73,14,-82,29,-74,16,-55,1,-60],grad(c,-82,27,light,trim,glass),ink,2.5);
    poly(c,[14,-80,14,-59,24,-73],glass,null)
  }else {
    inset(c,-6,-74,34,21,6,low,ink,2.5);
    poly(c,[0,-73,10,-78,19,-78,27,-73,21,-69,3,-69],side,ink,1.6);
    for(let j=0;j<4;j++)line(c,n===2?trim:top,2,j*5+3,-65,j*5+2,-61)
  }
  poly(c,[-41,-100,-30,-107,-20,-101,-20,-78,-30,-71,-42,-78],side,ink,3);
  inset(c,-40,-99,17,21,4,low,ink,1.4);
  line(c,band,4,-36,-94,-27,-94);line(c,hi,1.3,-36,-87,-29,-87);
  if(n!==2){line(c,ink,4,-39,-96,-42,-118);line(c,hi,1.5,-40,-102,-42,-118)}
  dot(c,-16,-71,2.3,2.3,low,hi,.8);
  line(c,hi,1.6,-22,-84,-16,-77,-7,-73);
}
function rig(c,n,team){
  const [hi,top,side,low,,,trim]=suitColors[n],band=teams[team]||trim;
  inset(c,-33,-62,27,39,5,low,ink,3);
  inset(c,-25,-65,52,51,8,grad(c,-65,51,side,low,ink),ink,3);
  poly(c,[-20,-55,-8,-64,12,-61,24,-50,18,-31,-12,-31],top,ink);
  line(c,low,3,-13,-52,8,-49,19,-54);
  line(c,band,3,-8,-45,12,-43);
  for(let i=-2;i<3;i++)inset(c,i*10-4,-32,10,17,2,grad(c,-32,17,top,low),ink,1.6);
  for(let i of [-1,1]){
    c.save();c.scale(i,1);
    inset(c,15,-58,n===2?21:18,26,5,grad(c,-58,26,hi,top,side),ink,2.6);
    line(c,band,4,19,-50,30,-50);
    line(c,low,2,20,-43,28,-43);c.restore()
  }
}
function boot(c,n){
  const [,top,side,low]=suitColors[n];
  inset(c,-10,-23,19,26,4,low,ink,2);
  inset(c,-7,-21,17,14,3,side,ink,2);
  line(c,top,2,-3,-18,5,-18);
  inset(c,-11,-9,25,16,4,grad(c,-9,16,side,low,ink),ink,2);
  line(c,'#617080',1.2,1,-5,10,-5)
}
function rifle(c,k,n){
  const [,top,side,low,,,trim]=suitColors[n];
  const steel=grad(c,-10,20,'#a8bbca','#4b5a64','#1f2d39','#121d28');
  const len=[45,52,61,41][k];
  // Buttstock, magazine, receiver and top rail.
  poly(c,[-34,-8,-28,-9,-9,-5,-8,4,-24,5,-31,10,-35,8],steel,ink,2);
  poly(c,[-3,3,9,3,14,17,2,18],low,ink,2);
  inset(c,-18,-11,44,18,3,steel,ink,2.5);
  inset(c,-11,-7,21,8,1,top,ink,1.3);
  line(c,trim,2,-7,-4,1,-4);
  line(c,white,1,-12,-10,19,-10);
  if(k===2){
    inset(c,-12,-20,32,10,2,steel,ink,2);
    box(c,12,-22,9,14,2,low,ink,2);box(c,17,-20,3,10,1,trim)
  }else if(k!==1)inset(c,-6,-16,11,7,2,low,ink,2);
  box(c,23,-6,len-21,9,1,steel,ink,2);
  const b=[7,9,6,13][k];
  inset(c,11,-b-2,len-15,2*b,3,steel,ink,2);
  for(let x=14;x<len-9;x+=5)line(c,ink,2.2,x,-b+2,x,-1);
  if(k===1)box(c,18,3,28,6,2,'#795643',ink,1.5);
  if(k===3){line(c,trim,3,16,-6,31,-6);line(c,ink,3,17,3,30,3)}
  inset(c,len-7,-b,11,2*b,2,steel,ink,2);
  dot(c,len+3,-1,3.2,b-1,ink,'#8795a3',1.2);
  for(let i of [-1,1]){
    let x=i<0?-18:14;
    inset(c,x,0,14,12,3,side,ink,2);
    for(let j=0;j<3;j++)line(c,low,1.3,x+3+j*4,4,x+3+j*4,9)
  }
}
export function drawHero(c,hero,kit,t=0){
  place(c,-10,-9,0,.92);c.lineJoin=c.lineCap='round';
  for(let i of [-1,1]){place(c,15*i,0);boot(c,hero);c.restore()}
  c.translate(0,-6+1.3*sin(t*3));
  rig(c,hero,-1);
  place(c,0,0,.02*sin(t*2));helmet(c,hero,-1);c.restore();
  place(c,4,-35,-.11+sin(t*3)*.026);rifle(c,kit,hero);c.restore();
  c.restore()
}
function make(width,height) {
  const a=document.createElement('canvas');
  a.width=width;a.height=height;return a;
}
function tag(c,s,x,y,size,color,align='left'){
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.font='700 '+size+'px Consolas, monospace';c.fillText(s,x,y)
}
function screw(c,x,y,r=4){
  dot(c,x,y,r+1,r+1,'#101419');
  dot(c,x,y,r,r,grad(c,y-r,r*2,'#c9d2d9','#56616c','#232d34'));
  line(c,'#212a31',1.5,x-r*.56,y+r*.46,x+r*.56,y-r*.46)
}
function glow(c,x,y,w,h,color){
  c.save();c.shadowColor=color;c.shadowBlur=18;c.fillStyle=color;c.fillRect(x,y,w,h);c.restore()
}
function cord(c,points,r=12){
  c.save();c.shadowColor='#000c';c.shadowBlur=7;c.shadowOffsetY=4;
  line(c,'#050a0c',r,...points);c.restore();
  c.save();c.translate(-1,-1);
  line(c,'#292e35',r*.77,...points);c.translate(-1,-1);
  line(c,'#70758070',r*.2,...points);c.restore()
}
function fixture(c,w,h,depth,edge,top,r=7){
  c.save();
  c.shadowColor='#03060bd9';c.shadowBlur=14;c.shadowOffsetX=8;c.shadowOffsetY=10;
  box(c,0,1,w,h,r,edge);c.restore();
  box(c,0,0,w,h,r,grad(c,h-depth,depth,edge,'#11151a'),ink,2);
  box(c,0,-5,w,h-depth+5,r,top,'#080e14',1.7);
  box(c,1,-4,w-2,h-depth+2,r-1,null,'#e9f0ff42',1.5);
  line(c,'#faf9ff75',1.4,r,-5,w-r,-5);
}
function plank(c,rnd){
  c.fillStyle=grad(c,0,H,'#7c4c32','#c98e59','#c48b59','#945432');c.fillRect(0,0,W,H);
  for(let j=0;j<980;j++){
    const x=rnd()*W,y=rnd()*H,l=rnd()*W*.5;
    line(c,j%4===0?'#f7cb991e':'#4a160812',rnd()*2+.3,x-l,y,
      [x-.54*l,y-2-rnd()*4,x,y+3+rnd()*4,x+l,y+2])
  }
  for(let j=0;j<13;j++){
    place(c,rnd()*W,rnd()*H,rnd()*.08);
    for(let i=1;i<5;i++)dot(c,0,0,11*i,1.4*i,null,'#58270c23',1);c.restore()
  }
}
function blueprints(c,x,y,a){
  place(c,x,y,a);
  c.save();c.shadowColor='#1a1617a8';c.shadowBlur=11;c.shadowOffsetY=6;
  box(c,0,0,450,336,2,'#e0ddd2');c.restore();
  box(c,13,13,425,310,1,null,'#626d80a3',1);
  for(let i=20;i<436;i+=17)line(c,'#8198ac35',1,i,14,i,322);
  for(let i=19;i<323;i+=17)line(c,'#8198ac35',1,14,i,438,i);
  c.strokeStyle='#59626c88';c.lineWidth=1.2;
  for(let s of [30,40,55])dot(c,180,154,s,s,null,'#4059717c');
  line(c,'#4059717c',1,76,154,286,154);line(c,'#4059717c',1,180,48,180,261);
  for(let a=0;a<TAU;a+=TAU/12)dot(c,180+46*cos(a),154+46*sin(a),3,3,null,'#40597191');
  line(c,'#4a5e7166',1,50,245,50,101,130,101,130,71,300,71,300,174,324,174,324,252,50,252);
  for(let i=0;i<6;i++)line(c,'#6874816f',2,348,68+i*9,404+i%3*6,68+i*9);
  tag(c,'A–043   /   EXPLODED VIEW',424,304,11,'#424d5b9c','right');c.restore()
}
function laptop(c){
  place(c,142,-210,-.038);
  fixture(c,819,330,14,'#56616d',grad(c,0,317,'#3c434e','#1a2129','#373e48'),15);
  box(c,42,101,740,204,9,'#0a1218','#545b5d',2);
  for(let y=0;y<4;y++)for(let j=0;j<14;j++){
    let x=51+j*52,q=108+48*y;
    box(c,x-2,q+1,50,46,4,'#0c63a2');
    box(c,x,q,46,43,4,'#171f26','#475058',1);
    line(c,'#73839080',1.5,x+4,q,x+40,q);
    tag(c,['1234567890&*()','QWERTYUIOP[]+-','ASDFGHJKL;:/<>','ZXCVBNM,./<>?='][y][j],x+9,q+11,13,'#73e5fa')
  }
  glow(c,15,326,783,3,'#40b7fe');
  c.restore()
}
function workstation(c,rnd){
  plank(c,rnd);blueprints(c,41,254,-.07);blueprints(c,962,130,.17);
  cord(c,[-14,83,[136,76,161,201,64,206],[-32,209,25,31,228,45]],15);
  cord(c,[865,59,[1086,5,1178,45,1126,91],[1073,143,991,22,1125,16],[1250,9,1192,236,1260,231]],10);
  cord(c,[1210,680,[1040,540,890,772,827,704],[782,656,887,617,906,748]],9);
  laptop(c);
  // A steel scale and precision screwdriver pass just outside the playfield.
  place(c,-15,600,.24);
  box(c,0,0,460,60,3,grad(c,0,60,'#e3e4e5','#72787c','#a2a5a3'),'#313941',1.5);
  for(let i=0;i<64;i++){
    let x=14+i*7;line(c,'#30363a',1,x,1,x,i%5?11:23);
    if(i%5===0)tag(c,String(i/5),x,33,11,'#333a3d','center')
  }
  c.restore();
  place(c,1136,430,.48);
  box(c,-5,-192,10,242,2,grad(c,-192,190,'#444a4c','#e2e2dd','#808586'),'#1d2325',1.4);
  box(c,-24,-34,48,219,16,grad(c,-34,219,'#282f32','#1a1c1e','#383e42'),ink,2);
  for(let x of [-14,0,14])box(c,x-4,-8,8,141,3,'#d86424');
  box(c,-27,-24,54,10,3,'#dd6125');c.restore()
}
function supply(c,w,h,i){
  if(i%4===3){
    // Ribbed cylindrical work light.
    c.save();c.shadowColor='#000b';c.shadowBlur=10;c.shadowOffsetX=8;c.shadowOffsetY=8;
    box(c,6,4,w-12,h-4,10,ink);c.restore();
    const g=c.createLinearGradient(0,0,w,0);
    ['#13191f','#535c66','#2e353b','#0b1015'].forEach((v,n)=>g.addColorStop(n/3,v));
    box(c,4,0,w-8,h,10,g,ink,1.6);box(c,-1,-5,w+2,45,8,g,ink,2);
    for(let n=0;n<15;n++)line(c,'#0a0c0f99',2,6,50+n*4.4,w-6,50+n*4.4);
    box(c,1,8,w-2,5,1,'#eaab3a');dot(c,27,28,7,7,'#0f151d','#8697a0',1.5);
    box(c,1,116,w-2,12,4,g,ink,1.4);return
  }
  if(i%4===0){
    fixture(c,w,h,17,'#142629',grad(c,0,h,'#4d7276','#253f45','#1f3841'));
    box(c,5,2,w-10,27,2,'#121f26');
    tag(c,'N / 04',12,16,16,'#eef5ee');
    for(let x=82;x<112;x+=9)line(c,'#e9a743',4,x,23,x+6,7);
    tag(c,'OPTICS',12,52,18,'#d2ddd7');
    line(c,'#bdcaca6e',1,12,65,108,65);
    for(let j=0;j<4;j++)line(c,'#b1c9cc77',2,13,78+j*7,54+j%3*7,78+j*7);
    for(let x=79;x<108;x+=3)line(c,'#d8e0dca4',x%2?2:1,x,76,x,106);
    line(c,'#9eafb45c',2,3,h-12,w-3,h-12);
    return
  }
  if(i%4===1){
    fixture(c,w,h,13,'#171b1e',grad(c,0,h,'#424853','#1d232a'));
    inset(c,10,4,w-20,h-27,6,'#181e26','#10151c');
    tag(c,'BP–98',21,27,20,'#dbdede');tag(c,'14.8V   LI-ION',21,53,11,'#8d9da5');
    for(let j=0;j<4;j++)box(c,113+j*9,22,5,14,1,j===3?'#475157':'#7dcc8d');
    for(let i=0;i<25;i++)line(c,'#76879168',1.4,18+i*5,64,18+i*5,71);
    box(c,59,h-11,54,8,2,ink);return
  }
  fixture(c,w,h,15,'#22272f',grad(c,0,h,'#77818a','#353e47'));
  for(let x=11;x<w-8;x+=8)box(c,x,3,4,80,2,'#141d24','#535d64',1);
  box(c,0,25,w,34,0,'#151c23');
  tag(c,'SSD   /   02',13,43,15,'#edf2f4');glow(c,w-35,41,21,3,'#20ccfc');
  for(let x of [7,w-7])for(let y of [3,h-22])screw(c,x,y,3)
}
function bench(c,rnd){
  c.fillStyle='#303331';c.fillRect(0,0,W,H);
  box(c,19,15,W-38,H-30,7,grad(c,0,H,'#244b48','#3d6963','#315751'),'#172a29',3);
  for(let i=0;i<57;i++){
    let x=40+i*20;line(c,i%5?'#b6d9bf30':'#b6d9bf68',1,x,40,x,680);
    if(i%5===0)tag(c,String(i),x,28,10,'#d9e6ce8f','center')
  }
  for(let y=40;y<=680;y+=20)line(c,y%100!==40?'#b6d9bf30':'#b6d9bf68',1,40,y,1160,y);
  for(let a=0;a<TAU;a+=Math.PI/12)line(c,'#b6d9bf5e',1,600,360,600+275*cos(a),360+275*sin(a));
  for(let r of [70,130,200,277])dot(c,600,360,r,r,null,'#b6d9bf75',1);
  for(let i=0;i<120;i++){
    let x=rnd()*W,y=rnd()*H;line(c,'#fffce71b',1,x,y,x+rnd()*98,y+rnd()*121-60)
  }
  for(let i=0;i<2;i++){
    place(c,i?W:0,i?H:0,i*Math.PI);
    place(c,53,149,-.9);
    fixture(c,332,90,7,'#151a1f','#13181d');
    for(let k=0;k<10;k++){
      const x=15+33*k;
      inset(c,x-9,-8,20,80,4,grad(c,0,70,'#e8e3d9','#626a72','#292d33','#b0b9be'),ink,2);
      line(c,'#b84e25',6,x-9,4,x+10,4);
      tag(c,String(k+3),x,52,11,'#e5ebed','center')
    }
    c.restore();
    place(c,1052,5,.63);
    box(c,0,0,48,291,8,grad(c,0,291,'#da6a1c','#c68d23','#6e3a16'),ink,2);
    for(let j=0;j<33;j++)line(c,'#211f1d',1.5,1,5+j*8,j%5?12:22,5+j*8);
    c.restore();
    for(let j=0;j<9;j++){
      let x=38+rnd()*162,y=90+rnd()*101;
      soft(c,x+2,y+3,13,12);screw(c,x,y,4+rnd()*4)
    }
    place(c,150,641,-.42);
    box(c,-160,-7,240,14,4,'#868c8f',ink,2);
    box(c,-170,-20,120,40,12,'#231d1c',ink,2);
    for(let i of [-1,1])line(c,'#f0812f',4,-164,i*11,-61,i*11);
    c.restore();c.restore()
  }
}
function hardware(c,w,h,i){
  const dark=grad(c,0,h,'#454c52','#1b2228');
  if(i%4===0){
    fixture(c,w,h,19,'#60290b',grad(c,0,h,'#f49a28','#d9740c'));
    inset(c,11,7,w-22,h-38,10,dark,ink,2);
    for(let j=0;j<6;j++)box(c,17,17+j*11,58,6,1,'#111820','#737b7e',.7);
    for(let j=0;j<4;j++)box(c,88,20+j*16,12,9,1,'#d9ad65',ink,1.6);
    tag(c,'18V',24,h-22,12,ink);return
  }
  if(i%4===3){
    fixture(c,w,h,15,'#232a2f',dark);
    for(let x of [12,w-12])for(let y of [7,h-27])screw(c,x,y);
    box(c,19,5,78,59,4,'#060d11','#637079',2);
    inset(c,24,10,68,49,5,grad(c,10,49,'#ae2828','#fc5a2d','#ac1b11'),ink,2);
    line(c,white,3,58,16,58,29);dot(c,58,46,6,6,null,white,2.4);
    return
  }
  fixture(c,w,h,16,'#383f42',grad(c,0,h,'#acb2b6','#5f686c'));
  for(let x of [8,w-8])for(let y of [3,h-23])screw(c,x,y);
  place(c,w/2,h/2-11);
  dot(c,0,0,44,44,'#0f171b','#dededb',1);
  for(let n=0;n<15;n++){
    c.rotate(TAU/15);box(c,-5,-41,10,18,1,'#8d959a','#20272c',1)
  }
  for(let r of [34,27,21,13])dot(c,0,0,r,r,r%2?'#1c2125':grad(c,-r,2*r,'#f1f0e6','#79848a','#d3d6ce'),ink,1.4);
  c.restore()
}
function terminal(c,rnd){
  const g=c.createLinearGradient(0,0,W,H);
  g.addColorStop(0,'#263746');g.addColorStop(.5,'#182333');g.addColorStop(1,'#182332');
  c.fillStyle=g;c.fillRect(0,0,W,H);
  for(let i=-720;i<W;i+=7)line(c,'#c7eaff0c',2,i,0,i+720,720);
  for(let dir of [0,1]){
    place(c,dir?W:0,dir?H:0,dir*Math.PI);
    for(let j=0;j<8;j++){
      const p=132+j*15;
      line(c,j===4?'#12abc577':'#5391a93a',2,0,p,p,p,p+142,p+142,340+j*28,p+142);
      dot(c,340+j*28,p+142,3,3,'#529db982')
    }
    c.save();c.shadowBlur=15;c.shadowColor='#27eeff';
    line(c,'#35d4eb',3,0,91,55,91,128,18,434,18,489,73,602,73);c.restore();
    box(c,16,16,143,14,0,'#182a35');
    for(let j=0;j<15;j++)line(c,'#72cfd9aa',4,20+8*j,25,26+8*j,14);
    cord(c,[177,0,[7,160,-47,3,50,59],[95,80,102,166,35,217],[-10,258,4,362,86,375]],15);
    place(c,76,371,.29);box(c,0,-11,46,22,4,'#434b53',ink,1.8);box(c,45,-8,22,16,1,'#aaaeb4',ink,1.5);
    box(c,54,-6,5,12,1,'#485972');c.restore();
    c.restore()
  }
  for(let n=0;n<2;n++){
    place(c,600,360,n*Math.PI);
    line(c,'#408398a1',2,-140,-80,-82,-138,-13,-138);
    line(c,'#408398a1',2,-140,-91,-86,-145,-48,-145);
    tag(c,'IO   //   0'+(n+1),-41,-160,13,'#619aab');
    c.restore()
  }
}
function keycaps(c,w,h,i){
  if(i%4===1){
    fixture(c,w,h,13,'#1a232c',grad(c,0,h,'#495461','#1e2630'));
    for(let x of [7,w-7])for(let y of [2,h-20])screw(c,x,y,3);
    place(c,w/2,h/2-8);
    dot(c,0,0,38,38,'#101622','#47e8fd',3);
    for(let j=0;j<8;j++){
      c.rotate(TAU/8);
      path(c,[0,0,[-25,-24,-9,-36,-5,-34],[6,-32,5,-11,0,0]],grad(c,-36,36,'#52cbd7','#425569','#283841'),ink,1.2)
    }
    dot(c,0,0,12,12,'#172231','#637c91',2);
    line(c,'#9bced3',2,-4,4,0,-4,4,4);
    c.restore();return
  }
  const wide=w>200,tall=h>150,count=wide?3:tall?2:1;
  const dx=wide?w/3:w,dy=tall?h/2:h;
  const led=i<4?'#53f9fb':'#a484ff';
  fixture(c,w,h,8,'#151922','#141a22');
  for(let j=0;j<count;j++){
    let x=wide?dx*j:0,y=tall?dy*j:0;
    c.save();c.shadowColor=led;c.shadowBlur=10;
    box(c,x+2,y-3,dx-4,dy-1,7,'#141926',led,2.3);c.restore();
    inset(c,x+5,y-10,dx-10,dy-7,7,grad(c,y,dy,'#3f505f','#19202c'),ink,1.3);
    inset(c,x+8,y-12,dx-16,dy-17,6,grad(c,y-12,dy,'#536172','#2d3643','#364454'),'#6d7a8d',1);
    let s=wide?(i?'ASD':'QWE')[j]:tall?(j?'↡':'↟'):i===3?'ESC':'ALT';
    if(tall){
      place(c,x+dx/2,y+dy/2-16,j*Math.PI);
      line(c,led,3,-13,0,0,-13,13,0);line(c,led,3,0,-11,0,14);c.restore()
    }else tag(c,s,x+dx/2,y+dy/2-19,wide?27:19,led,'center')
  }
}
function tabletop(map){
  const canvas=make(W,H),c=canvas.getContext('2d');
  c.lineJoin=c.lineCap='round';
  let seed=119;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  if(map===3){
    c.fillStyle=grad(c,0,H,'#263642','#111c26');c.fillRect(0,0,W,H);
    for(let i=0;i<W;i+=40){
      line(c,'#6ca1bf30',1,i,0,i,H);line(c,'#6ca1bf30',1,0,i,W,i)
    }
    for(let x=0;x<=W;x+=120)for(let y=0;y<=H;y+=120){line(c,'#8dc7d84e',1,x-6,y,x+6,y);line(c,'#8dc7d84e',1,x,y-6,x,y+6)}
  }else{
    [workstation,bench,terminal][map](c,rnd);
    MAPS[map].walls.forEach(({x,y,w,h},i)=>{
      place(c,x,y);[supply,hardware,keycaps][map](c,w,h,i);c.restore()
    })
  }
  const tile=make(192,192),tc=tile.getContext('2d'),pixels=tc.createImageData(192,192);
  for(let i=0;i<pixels.data.length;i+=4){
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=rnd()<.5?255:0;pixels.data[i+3]=rnd()*19
  }
  tc.putImageData(pixels,0,0);c.fillStyle=c.createPattern(tile,'repeat');c.fillRect(0,0,W,H);
  const sun=c.createLinearGradient(0,0,W,H);
  sun.addColorStop(0,map===0?'#89cbff36':'#7fa8cf1a');sun.addColorStop(.31,'#a6bcde03');
  sun.addColorStop(.57,'#daebff13');sun.addColorStop(.6,'#17283b23');sun.addColorStop(1,'#12344321');
  c.fillStyle=sun;c.fillRect(0,0,W,H);
  const v=c.createRadialGradient(W/2,H/2,165,W/2,H/2,727);
  v.addColorStop(0,'#0d172607');v.addColorStop(1,'#030b1d88');c.fillStyle=v;c.fillRect(0,0,W,H);
  return canvas;
}
const stages=[];
function overlay(c,walls){
  for(const {x,y,w,h} of walls){
    box(c,x,y,w,h,7,'#08192150','#061016cb',6);
    box(c,x,y,w,h,7,null,'#cbf4ff',2);
    c.save();c.clip();
    for(let i=-h;i<w;i+=22)line(c,'#d7f3ff2b',5,x+i,y+h,x+i+h,y);
    c.restore();
    const L=Math.min(w/2,h/2,16);
    for(let i of [1,-1])for(let j of [1,-1]){
      place(c,i>0?x:x+w,j>0?y:y+h);c.scale(i,j);
      line(c,lime,4,L,0,6,0,[0,0,0,6],0,L);c.restore();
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
    c.fillStyle='#0a172331';c.fillRect(0,0,W,H);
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
function shadow(c,p,self,t){
  const color=teams[p.team];
  place(c,p.x,p.y+16);
  dot(c,7,0,27,9,'#00000063');dot(c,2,-2,18,7,'#010507b8');
  dot(c,0,-2,23,10,color+'40','#07111cbd',4);
  dot(c,0,-2,23,10,null,color,2.4);
  if(self){
    c.scale(1,.55);
    for(let i=0;i<3;i++){
      const a=t*1.15+i*TAU/3;
      arc(c,0,-4,31,a,a+1.28,'#080e19ce',5);arc(c,0,-4,31,a,a+1.28,lime,2.7)
    }
  }
  c.restore();
}
function soldier(c,p,self,t,hit,revealed){
  const h=p.hero,k=p.kit,a=p.a;
  const speed=Math.min(1,Math.hypot(p.vx||0,p.vy||0)/180);
  const stride=sin(t*18+p.id)*speed;
  const facing=cos(a)<0?-1:1;
  const recoil=p.recoil||0,tilt=facing*(cos(a)*.034+(p.vx||0)*.00031);
  const bounce=sin(t*4+p.id)*1.25-Math.abs(stride)*6;
  const lift=Math.max(0,-sin(a));
  place(c,p.x,p.y);
  // Tuck the rifle and boots in for a shoulder roll during the dodge.
  const roll=p.roll||0,tuck=sin(Math.PI*roll);
  if(roll){
    c.translate(0,-12-6*tuck);c.rotate((p.vx<0?-1:1)*(1-roll)*TAU);
    c.scale(1,.96-.18*tuck);c.translate(0,12)
  }
  const edge=Math.max(0,1-p.y/45);
  place(c,-cos(a)*recoil*2,18+hit*2+16*edge,0,.455-.13*edge);
  c.scale(facing,1);
  for(let i of [-1,1]){
    place(c,i*(15+stride*8),-7-Math.max(0,stride*i*11)-18*tuck,i*stride*.22);
    sprite(c,'f'+h,-16,-28,35,39,boot,h);c.restore();
  }
  c.translate(0,bounce-12);
  sprite(c,'s'+h+p.team,-42,-71,84,65,rig,h,p.team);
  c.rotate(tilt+stride*.065-hit*.12);
  sprite(c,'h'+h+p.team,-49,-145,98,95,helmet,h,p.team);c.restore();
  place(c,14*lift*lift*facing,5*lift,a,.5);c.scale(1,facing);
  c.translate(10-7*recoil-13*tuck,-5-7*tuck);
  sprite(c,'g'+k+h,-38,-25,108,48,rifle,k,h);
  if(recoil>.48){
    const end=[54,61,70,50][k],size=12*recoil;
    place(c,end,0,0,size/12);
    poly(c,[0,-2,17,-11,12,-3,39,0,14,3,22,14,0,2],'#ff9a25e0',null);
    poly(c,[0,-4,25,0,0,4],'#fffacc',null);c.restore()
  }
  c.restore();
  if(p.shield>0){
    const r=35+sin(t*7+p.id)*1.5;
    dot(c,0,-10,r,r,teams[p.team]+'1f',teams[p.team]+'9c',1);
    for(let j=0;j<4;j++)arc(c,0,-10,r,j*TAU/4+.2,j*TAU/4+1.12,teams[p.team],2.5);
  }
  if(revealed){
    for(let i of [-1,1])for(let j of [-1,1]){
      line(c,teams[p.team],2,29*i,-10+27*j,29*i,-10+38*j,20*i,-10+38*j)
    }
  }
  if(self){
    place(c,0,0,a);
    path(c,[45,-5,54,0,45,5,45,-5],lime,ink,1.6);
    c.restore()
  }
  if(p.reload>0){
    arc(c,0,0,32,0,TAU,'#080d12ad',4);
    arc(c,0,0,32,-Math.PI/2,TAU*(.75-p.reload/KITS[k].reload),white,3)
  }
  c.restore()
}
function downed(c,p){
  const age=Math.max(0,2.6-p.respawn);
  if(age>=1.9)return;
  const k=Math.min(1,age/.3),fall=k*(2-k),side=p.team?-1:1;
  place(c,p.x,p.y);
  c.globalAlpha=Math.min(.94,(1.9-age)*1.45);
  dot(c,1,4,25,9,'#05090f60');
  place(c,1,-7*(1-fall),side*fall*(1.35+.08*p.unit),.41);
  c.translate(0,59);
  for(let i of [-1,1]){
    place(c,15*i,0,i*.12);sprite(c,'f'+p.hero,-16,-28,35,39,boot,p.hero);c.restore()
  }
  sprite(c,'s'+p.hero+p.team,-42,-71,84,65,rig,p.hero,p.team);
  sprite(c,'h'+p.hero+p.team,-49,-145,98,95,helmet,p.hero,p.team);
  place(c,5+32*fall,-42,-.35+fall*1.5);
  sprite(c,'g'+p.kit+p.hero,-38,-25,108,48,rifle,p.kit,p.hero);
  c.restore();c.restore();c.restore()
}
const plateCache=[];
function plate(c,p,self){
  const name=self?'YOU':p.name.toUpperCase(),bot=!self&&p.bot,unit=p.unit??p.id;
  const cached=plateCache[p.id];
  if(cached&&cached.name===name&&cached.bot===bot&&cached.unit===unit)return cached;
  const label='0'+(1+(unit>>1))+'  '+name;
  const w=Math.min(103,Math.max(54,Math.ceil(c.measureText(label).width)+12));
  return plateCache[p.id]={w,name,bot,unit,label}
}
function marker(c,l,self,t){
  const {p,x,y,below,w,label,bot}=l;
  const color=teams[p.team],hp=Math.min(1,p.hp/100);
  place(c,x,y);
  if(self){
    place(c,p.x-x,(below?-1:1)*(17+sin(t*5)*2),below?Math.PI:0);
    path(c,[-7,-2,7,-2,0,5,-7,-2],lime,ink,1.8);c.restore()
  }
  c.fillStyle='#070f18d9';c.fillRect(-w/2,-12,w,24);
  c.fillStyle=self?lime:color;c.fillRect(-w/2,-12,3,18);
  c.fillStyle=self?lime:white;c.fillText(label,0,-3,w-9);
  if(bot){
    // Solid human tags, notched bot tags.
    c.fillStyle=color;c.fillRect(w/2-4,-12,4,4)
  }
  c.fillStyle='#051017';c.fillRect(-w/2,7,w,5);
  c.fillStyle=color;c.fillRect(-w/2,8,Math.max(1,w*hp),3.5);
  c.restore()
}
function tracer(c,s,t){
  const k=s.kit,f=teams[s.team],len=[37,22,115,26][k],r=[3,2,5,5][k];
  place(c,s.x,s.y,s.a);
  path(c,[0,-r,-len,0,0,r],(k===2?f:'#ffbe55')+'b6');
  line(c,k===2?white:'#fff8ad',k===2?2.8:1.8,-len*.7,0,0,0);
  if(k===3){
    box(c,-10,-4,14,8,2,'#555e63',ink,1.4);
    line(c,'#ffb549',3,-2,-3,-2,3)
  }
  dot(c,0,0,k===3?4:2.1,k===3?4:2.1,white,k===2?f:'#ff972a',1.5);
  c.restore()
}
function smokeSprite(c,n){
  let seed=182+n*34;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let j=0;j<42;j++){
    let angle=j*2.41,r=34*rnd(),x=cos(angle)*r,y=sin(angle)*r;
    let s=rnd()*13+16,base=Math.floor(65+j*1.55+rnd()*38-2*y);
    const g=c.createRadialGradient(x,y,0,x,y,s);
    g.addColorStop(0,'rgba('+base+','+base+','+(base+2)+',.89)');
    g.addColorStop(.46,'rgba('+base+','+base+','+(base+3)+',.52)');
    g.addColorStop(1,'rgba(60,65,68,0)');
    dot(c,x,y,s,s,g)
  }
}
function cloud(c,d,t){
  const alpha=Math.min(1,d.age*6+.22,(d.life-d.age)*2.9);
  place(c,d.x,d.y,0,Math.max(.5,alpha));
  c.globalAlpha=Math.max(0,alpha*.93);
  dot(c,0,0,d.r,d.r,'#30363b93');
  for(let j=0;j<7;j++){
    const a=j*2.4+t*.13+d.id,q=d.r*(.56+.17*sin(j*20+t*.8));
    place(c,cos(a)*q,sin(a)*q,sin(t+j)*.22,1.48+sin(j*49+t)*.16);
    sprite(c,'sm'+j%4,-66,-66,132,132,smokeSprite,j%4);c.restore()
  }
  c.restore()
}
function device(c,d,t,friendly){
  if(d.type==='smoke'){cloud(c,d,t);return}
  const f=teams[d.team],frag=d.type==='frag',fire=frag?d.age>.38:d.age>.65;
  place(c,d.x,d.y);
  if(fire){
    const edge=friendly?f:'#ff693a';
    dot(c,0,0,d.r,d.r,edge+(frag?'21':'12'));
    c.setLineDash([7,9]);dot(c,0,0,d.r,d.r,null,edge+'c9',frag?2:1.5);c.setLineDash([])
  }
  if(frag){
    const z=sin(Math.PI*Math.min(1,d.age/.38));
    dot(c,0,4,10,5,'#080d12ab');c.translate(0,-43*z);
    dot(c,0,0,10,10,'#151e26',f,2.5);
    arc(c,0,0,16,-TAU/4,TAU*(d.age/d.life-.25),'#ffc354',3);
    line(c,white,2,0,-5,0,1);dot(c,0,5,1.5,1.5,white)
  }else{
    inset(c,-13,-9,26,18,5,'#384443',ink,2);
    box(c,-7,-5,14,10,2,'#141c20',f,2);
    dot(c,0,0,2.6,2.6,fire&&sin(t*12)>0?white:f)
  }
  c.restore()
}
function explosion(c,e,u,q){
  const r=e.r||43;
  let extent=(1-q*q)*r;
  dot(c,0,0,extent,extent,'#ff9b3228','#ffd7849a',3.2*q);
  for(let i=0;i<5;i++){
    let a=i*2.4,d=extent*(.36+.15*sin(i*3));
    place(c,cos(a)*d,sin(a)*d-12*u,0,r/94*(.6+.8*u));
    sprite(c,'sm'+i%4,-66,-66,132,132,smokeSprite,i%4);c.restore()
  }
  if(u<.58){
    let size=r*(.76-u);
    const flash=c.createRadialGradient(0,0,0,0,0,size);
    flash.addColorStop(0,'#fffdea');flash.addColorStop(.15,'#ffd351fa');
    flash.addColorStop(.44,'#ff6810ba');flash.addColorStop(1,'#ef330800');
    c.save();c.globalCompositeOperation='lighter';
    dot(c,0,0,size,size,flash);
    for(let j=0;j<7;j++){
      let a=e.id+j*2.4,b=size*(.16+sin(11*j+e.id)*.29);
      dot(c,b*cos(a),b*sin(a),size*.19,size*.14,'#ff8929a0',null,0,a)
    }
    c.restore()
  }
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
      line(c,f,6*q+1,u*d*.6,i*9,d,i*12);
      line(c,white,1.5*q+1,u*d*.6,i*9,d,i*12)
    }
  }else if(k==='heal'||k==='shield'||k==='spawn'||k==='burst'||k==='recon'||k==='switch'){
    const r=(e.r||47)*(1-q*q);
    if(k==='heal')f='#73ff9b';
    dot(c,0,0,r,r,k==='recon'?null:f+'22',f,5*q+1);
    dot(c,0,0,r*.92,r*.92,null,white,1.7);
    if(k==='heal')for(let i=0;i<7;i++){
      const a=i*TAU/7+.075*e.id;
      const x=cos(a)*r,y=sin(a)*r;
      line(c,white,4,x,y-6,x,y+6);
      line(c,white,4,x-6,y,x+6,y)
    }
  }else{
    const big=k==='blast'||k==='splash'||k==='pop';
    let r=(e.r||(big?60:k==='hit'?30:21))*(1-q*q);
    if(big)explosion(c,e,u,q);
    for(let i=0;i<(big?19:7);i++){
      let a=e.id*.77+i*2.4;
      const d=r*(.86+.22*sin(i*7)),x=d*cos(a),y=d*sin(a);
      if(big&&i%3===0){
        place(c,x,y,a+u*12);
        c.fillStyle='#17202c';c.fillRect(-4,-3,7,5);c.restore()
      }else line(c,i%3?'#ffae42':'#fffbca',2*q+.7,x,y,(d+17*q)*cos(a),(d+17*q)*sin(a))
    }
  }
  c.restore()
}
function objective(c,z,t){
  const color=teams[z.team]||'#f9cd66';
  place(c,z.x,z.y);
  dot(c,0,0,z.r,z.r,color+'2e','#080d1566',6);
  dot(c,0,0,z.r,z.r,null,color,3);
  for(let i=0;i<24;i++){
    const a=t*.28+i*TAU/24;
    arc(c,0,0,z.r-7,a,a+.13,z.contested?teams[i%2]:white,2.3)
  }
  place(c,0,0,Math.PI/4);
  c.fillStyle='#172231a8';c.fillRect(-20,-20,40,40);c.strokeStyle=color;c.lineWidth=2.5;c.strokeRect(-20,-20,40,40);c.restore();
  tag(c,'A',0,0,21,white,'center');c.restore()
}
export function draw(c,snap,opts,mySlot,time,background){
  c.save();c.lineCap=c.lineJoin='round';
  drawMap(c,opts,background);
  if(snap.zone)objective(c,snap.zone,time);
  const me=snap.players[mySlot],recon=snap.recon?.[me?.team]>0;
  const players=snap.players.filter(p=>p.hp>0&&(!me||canSee(snap,mySlot,p.id))).sort((a,b)=>a.y-b.y);
  for(const p of snap.players)if(!p.hp&&p.respawn>.7&&(!me||canSee(snap,mySlot,p.id)))downed(c,p);
  for(const e of snap.effects)if(e.type==='dash')effect(c,e);
  for(const d of snap.devices||[])device(c,d,time,d.team===me?.team);
  for(const p of players)shadow(c,p,p.id===mySlot,time);
  for(const p of players){
    let hurt=0;
    for(const e of snap.effects)if(e.type==='hit'&&e.slot===p.id)hurt=Math.max(hurt,1-e.age/e.life);
    soldier(c,p,p.id===mySlot,time,hurt,recon&&p.team!==me?.team)
  }
  for(const e of snap.effects)if(e.type!=='dash')effect(c,e);
  // Keep nameplates off figures in tight skirmishes. Self is always on top.
  const labels=[];
  c.font='700 14px Barlow, Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';
  players.sort((a,b)=>Number(a.id!==mySlot)-Number(b.id!==mySlot));
  for(const p of players){
    const top=p.y-71,bottom=p.y+48;
    const tag=plate(c,p,p.id===mySlot),half=tag.w/2;
    const x=Math.max(half+3,Math.min(W-half-3,p.x));
    const free=y=>y>15&&y<H-15&&!players.some(q=>q!==p&&Math.abs(x-q.x)<half+25&&Math.abs(q.y-y-9)<42)
      &&!labels.some(l=>Math.abs(l.x-x)<half+l.w/2+3&&Math.abs(l.y-y)<29);
    if(free(top))labels.push({p,x,...tag,y:top,below:false});
    else if(free(bottom))labels.push({p,x,...tag,y:bottom,below:true});
    else if(p.id===mySlot)labels.push({p,x,...tag,y:top>15?top:bottom,below:top<=15});
    else{
      c.fillStyle=ink;c.fillRect(p.x-17,p.y+18,34,6);
      c.fillStyle=teams[p.team];c.fillRect(p.x-15,p.y+19,30*p.hp/100,3)
    }
  }
  for(let i=labels.length-1;i>=0;i--){
    const l=labels[i];marker(c,l,l.p.id===mySlot,time)
  }
  for(const s of snap.shots)tracer(c,s,time);
  c.restore()
}

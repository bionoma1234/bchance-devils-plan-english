// Dawnport. One opaque static batch, a collision footprint for every structure,
// and reusable, independent templates for the breakable cover and insertion sites.
function buildDistrict(){
 const mesh=new Mesh(),walls=[],lamps=[],crates=[],spawns=[];
 const zones=[
  {name:'Bell Square',x:0,z:0},{name:'Old Graves',x:-26,z:-23},
  {name:'Ironworks',x:26,z:-24},{name:'East Quay',x:32,z:1},
  {name:'Mercy Ward',x:-27,z:14},{name:'Checkpoint',x:0,z:32},
  {name:'Freight Yard',x:26,z:27}
 ];
 const navy=0x201930,ink=0x100f21,tar=0x272037,slab=0x746075,limestone=0xbb9285,
 brick=0x8c4050,red=0xcf2333,rust=0xa85239,teal=0x27606a,cream=0xffe3a7,amber=0xffad45,glass=0x283044;
 let seed=7269;
 const r=()=> (seed=seed*16807%2147483647)/2147483647,
 rr=(a,b)=>a+(b-a)*r(),pickV=a=>a[Math.floor(r()*a.length)],
 B=(...a)=>mesh.box(...a),Q=(...a)=>mesh.quad(...a),F=(...a)=>mesh.tri(...a),
 C=(...a)=>mesh.cyl(...a),tube=(...a)=>mesh.tube(...a),
 wall=(x,z,w,d,h,type='stone')=>walls.push({x,z,w:w/2,d:d/2,h,type}),
 sides=[-1,1];
 function floorTile(x,z,w,d,y,c,e=0){
  let a=x-w/2,b=x+w/2,l=z-d/2,h=z+d/2;
  Q([a,y,h],[b,y,h],[b,y,l],[a,y,l],c,e)
 }
 function cast(x,z,w,d,h){
  // Directional occlusion and hard sunrise shadows on the street.
  floorTile(x,z,w+.38,d+.36,.004,0x211b30,1);
 }
 function block(x,z,w,d,h,c){
  wall(x,z,w,d,h);cast(x,z,w,d,h);B(x,h/2-.025,z,w,h+.05,d,c)
 }
 // Front-facing lettering and detail strips use simple colored facets.
 function face(x,y,z,w,h,c,em=0,side=false){
  let a=w/2,b=h/2;
  if(side)Q([x,y-b,z+a],[x,y-b,z-a],[x,y+b,z-a],[x,y+b,z+a],c,em);
  else Q([x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z],c,em)
 }
 function stroke(x,y,z,x2,y2,t,c,em=1){
  let f=t*.5/Math.max(.001,Math.hypot(x2-x,y2-y)),u=(y-y2)*f,v=(x2-x)*f;
  Q([x-u,y-v,z],[x2-u,y2-v,z],[x2+u,y2+v,z],[x+u,y+v,z],c,em)
 }
 function graffiti(x,z,side,k=1){
  let y=1.57;
  for(let d of sides)for(let i=0;i<5;i++){
   let a=rr(-.14,.12),b=rr(-.11,.17);
   stroke(x+(-.68+a)*k,y-.75*k,z+side*.033,x+(.65+b)*k,y+.7*k,.09*k,d===1?red:0xf54230,0);
   stroke(x+(.7+a)*k,y-.73*k,z+side*.034,x+(-.67+b)*k,y+.66*k,.065*k,red,0);
   let p=rr(-.67,.67)*k;
   F([x+p,y+p,z+side*.04],[x+p+.046,y+p,z+side*.04],[x+p,y+p-rr(.15,.6),z+side*.04],0x992938)
  }
 }
 function lantern(x,y,z,s=1){
  C(x,y,z,.19*s,.47*s,cream,5,.154*s,1);
  C(x,y+.325*s,z,.246*s,.2*s,navy,5,.07*s);C(x,y-.273*s,z,.17*s,.11*s,ink,5);
  lamps.push([x,y-.22*s,z,s])
 }
 function signal(x,z,s=1){
  C(x,.34*s,z,.43*s,.74*s,navy,7,.36*s);
  for(let j=0;j<6;j++){
   let a=j*2.4,xx=x+.19*s*Math.sin(a),zz=z+.14*s*Math.cos(a);
   C(xx,1.01*s,zz,.14*s,rr(.53,1.26)*s,j%2?amber:0xff4b27,4,.018,1)
  }
  lamps.push([x,.8*s,z,s*1.3])
 }
 function crossAt(x,y,z,h,c=navy){
  B(x,y,z,h*.102,h,h*.12,c);B(x,y+.16*h,z,.61*h,h*.105,h*.13,c)
 }
 // Quayside paving, four avenues, broken lane markings and a brass compass rose.
 floorTile(0,0,93,93,-.062,0x372d45,1);
 for(let i=0;i<36;i++)for(let j=0;j<36;j++){
  let x=-42+i*2.4,z=-42+j*2.4,road=Math.abs(Math.abs(x)-16)<3.1||Math.abs(Math.abs(z)-17)<3.3;
  let c=road?0x474052:x<-16&&z<-15?0x584253:x>17&&z>14?0x705059:0x725867;
  floorTile(x,z,2.376,2.374,-.025,shade(c,rr(.925,1.085)));
 }
 for(let d of sides)for(let i=-10;i<=10;i++){
  if(Math.abs(i)!==4){floorTile(16*d,4*i,.116,1.79,.001,0xca9866);floorTile(i*4,d*17,1.79,.116,.001,0xca9866)}
  for(let j of sides)if(Math.abs(i)!==4){
   floorTile(16*d+j*3.4,4*i,.074,3.97,-.002,0x988078);
   floorTile(4*i,d*17+j*3.4,3.97,.074,-.002,0x988078)
  }
 }
 for(let k=0;k<8;k++)for(let d of sides)floorTile(16*d-2.7+k*.77,12.32,.46,2,.001,0xc7a290);
 for(let i=0;i<48;i++){
  let a=i*T/48,b=a+T/48,p=(d,u)=>[d*Math.sin(u),.007,d*Math.cos(u)];
  for(let d of [3.52,3.82,4.02])Q(p(d,a),p(d,b),p(d+.072,b),p(d+.072,a),d===4.02?navy:0xb9814c,1);
  if(i%6===0){F(p(3.48,a),p(1.07,a+.43),p(.07,a),0xd59758,1);F(p(3.48,a),p(.07,a),p(1.07,a-.43),0x423046,1)}
 }
 // Steep roof with the ridge running north to south.
 function pitch(x,z,w,d,h,k,color,c=tar){
  let a=x-w*.5,b=x+w*.5,l=z-d*.5,f=z+d*.5;
  for(let px of [a,b])Q([px,h,l],[px,h,f],[x,h+k,f],[x,h+k,l],px===a?shade(c,1.24):c,1);
  for(let pz of [l,f])F([a,h,pz],[b,h,pz],[x,h+k,pz],color);
  B(x,h+k,z,.16,.175,d+.08,ink)
 }
 function arch(x,y,z,w,h,c,side=false,glow=0){
  face(x,y+h*.41,z,w,h*.82,c,glow,side);
  let a=[x,y+h,z],b=[x,y+h*.819,z];
  if(side)F([x,b[1],z+w/2],[x,b[1],z-w/2],a,c,glow);
  else F([x-w/2,b[1],z],[x+w/2,b[1],z],a,c,glow)
 }
 function turret(x,y,z,h){
  C(x,y+h*.46,z,.61,h*.94,slab,6,.49);
  C(x,y+h*.94,z,.65,.24,limestone,6);
  C(x,y+h*1.15,z,.76,h*.44,ink,6,.045)
 }
 function church(){
  block(0,-11,9,9,9,0x704e65);
  B(0,.48,-11,9.27,.91,9.29,0x523750);B(0,8.81,-11,9.31,.4,9.35,limestone);
  pitch(0,-11,9.42,9.46,9,5,brick);
  for(let d of sides){
   for(let j=0;j<4;j++){
    let z=-14.37+2.2*j,x=4.54*d;
    arch(x,1.02,z,1.66,6.78,navy,true);
    for(let q of sides)arch(x+d*.019,1.26,z+q*.32,.5,5.75,j%2?0xff812c:0xf33f30,true,1);
    B(x,3.01,z,.13,.16,1.51,slab);
   }
   for(let j of sides)turret(d*4.11,0,-11+j*4.23,10.23);
  }
  for(let side of sides){
   let z=-11+side*4.56;
   arch(0,0,z,4.28,6.07,limestone);arch(0,0,z+side*.02,3.84,5.67,ink);
   for(let j=-5;j<=5;j++)face(j*.318,1.78,z+.04*side,.29,3.56,j%2?0x602736:0x532137);
   for(let j of sides){
    lantern(j*2.47,2.68,z+.25*side,1.32);
    let x=j*3.21;
    face(x,5.32,z+.07*side,1.15,5.73,0xac192b);F([x-.574,2.46,z+.072*side],[x+.574,2.46,z+.072*side],[x,1.85,z+.13*side],red);
    face(x,5.36,z+.11*side,.171,2.12,amber,1);face(x,5.76,z+.12*side,.85,.19,amber,1);
    for(let y of [.74,3.19])face(j*.878,y,z+.057*side,1.69,.176,navy)
   }
   // Segmented sunburst in the high rose window, visible from the avenue.
   for(let k=0;k<24;k++){
    let a=k*T/24,p=(s,u)=>[Math.sin(u)*s,7.15+Math.cos(u)*s,z+side*.047];
    F(p(.18,a),p(1.38,a),p(1.38,a+.206),k%3?0xff8734:cream,1);
    Q(p(1.42,a),p(1.65,a),p(1.65,a+.2619),p(1.42,a+.2619),0xd2996a)
   }
  }
  B(0,13.29,-11,4.03,5.9,4.33,brick);B(0,14.1,-11,4.78,.4,4.9,navy);B(0,15.56,-11,4.57,.33,4.83,limestone);
  for(let i of sides)for(let j of sides){
   B(i*1.87,17.48,-11+j*1.86,.49,5,.5,slab);turret(i*1.87,19.04,-11+j*1.86,1.95)
  }
  B(0,19.52,-11,4.6,.41,4.68,navy);
  C(0,17.88,-11,.16,2.76,ink,8);C(0,17.63,-11,1.055,1.31,0xffb134,12,.68,1);C(0,16.93,-11,1.31,.32,0xd9782b,12,1.06,1);C(0,16.59,-11,.29,.44,amber,8,.29,1);
  C(0,23.32,-11,3.25,7.24,tar,8,.11);crossAt(0,27.7,-11,2.7,ink)
 }
 church();

 // Boarded industrial buildings, shutters, hazard paint and stepped brickwork.
 function depot(x,z,w,d,h,c,kind=0){
  block(x,z,w,d,h,c);
  B(x,.44,z,w+.18,.87,d+.18,0x4b384e);B(x,h-.11,z,w+.39,.36,d+.39,navy);
  if(kind===1)pitch(x,z,w+.32,d+.3,h,2.6,c);
  else{
   B(x,h+.27,z,w+.13,.46,d+.16,slab);
   for(let i of sides)B(x+w*i*.32,h+1.012,z-d*.22,w*.19,1.18,d*.26,tar)
  }
  let N=Math.max(3,Math.round(w/2.1))|1;
  for(let i of sides){
   let f=z+i*(d*.5+.028),g=x+i*(w*.5+.028);
   for(let y=5.01;y<h-.48;y+=2.43){
    for(let j=0;j<N;j++){
     let q=x+((j+.5)/N-.5)*w;
     face(q,y,f,1.24,1.82,navy);
     for(let v of sides)face(q+v*.252,y,f+.013*i,.44,1.55,r()>.73?0xff8b42:glass,1);
     face(q,y-.27,f+.03*i,1.126,.104,ink);face(q,y-.91,f+.033*i,1.45,.16,limestone)
    }
   }
   for(let j=-1;j<=1;j++){
    let q=z+.305*j*d;face(g,h*.565,q,1.61,h*.62,navy,0,true);
    for(let u of sides)face(g+.014*i,h*.554,q+u*.372,.65,h*.54,r()>.79?amber:0x484157,1,true);
    for(let v=2;v<h-1;v+=1.52)face(g+.022*i,v,q,1.59,.13,navy,0,true)
   }
   for(let j of sides)B(x+j*(w/2-.16),h/2,f,.39,h,.18,shade(c,1.32));
   face(x,1.76,f+i*.03,3.46,3.56,ink);
   for(let n=0;n<14;n++)face(x,.105+n*.236,f+i*.055,3.22,.214,n<3?0x4b3945:0x654960);
   let y=3.58;
   B(x,y,f+i*.18,4.02,.26,.67,navy);face(x,y,f+i*.524,2.1,.126,amber,1);
   if(r()<.52)graffiti(x,f+i*.095,i,.88);
   if(kind===2){
    face(x,5.52,f+i*.14,3.1,3.02,red,1);face(x,5.52,f+i*.16,.65,2.26,cream,1);face(x,5.52,f+i*.16,2.26,.65,cream,1);
   }
  }
 }
 depot(-10,-11,5.8,7.5,5.13,0x91534c,1);depot(10,-10,5.84,7,6.32,slab,1);
 depot(-9,8.6,6,8,6.08,0x76506a);depot(10,10,6,6.6,4.21,brick);
 depot(-28,6.2,13,8.1,9.31,0xa96765,2);depot(-35,21.2,6.9,9,5.54,slab);
 depot(-23,31.66,10,7.5,6,brick,1);depot(-36,35.24,6,6.52,6.7,teal,1);
 depot(-34,-5.72,8.4,8.48,7.17,brick);depot(-22,-10.4,6,6.35,6.11,0x5e4d67);
 depot(-10,-30,7,13,7.67,teal,1);depot(1.31,-34,9.28,8.44,4.29,slab);
 depot(11.36,-25,6,8.71,6,brick);depot(26,-33,13,9.47,8.42,0x6e3945);
 depot(35,-19,7.12,11.2,5.83,rust);depot(26,-6.6,10.4,6.61,6.8,teal);
 depot(34,12.54,9,6.46,6,0x805364,1);depot(10.35,27,5.44,10.72,5.88,slab);
 depot(-10.27,28.64,6,8.91,7.41,brick);
 // Foundry chimney stacks, rusted overhead pipelines and rooftop aerials.
 for(let x of [22.84,28.8]){
  C(x,14.45,-33,1.28,13,brick,10,.85);
  for(let k=0;k<4;k++)C(x,15.5+k*1.8,-33,1.1-k*.058,.67,k===3?navy:limestone,10);
  C(x,21.41,-33,.19,.31,red,5,.18,1)
 }
 for(let y of [6.1,6.77]){
  tube([28,y,-30],[34,y,-30],.3,rust,7);tube([34,y,-30],[34,y,-19],.31,rust,7);
  for(let k=24;k<31;k+=1.97)tube([34,y,-k],[34,y,-k-.19],.379,navy,7)
 }
 for(let [x,z,y] of [[-10,28.5,7.6],[-28,6,9.66],[26,-6.6,7.31],[1,-34,4.4]]){
  C(x,y+2.1,z,.082,4.7,navy,5);for(let k=0;k<3;k++)B(x,y+4-.42*k,z,1.64+.5*k,.057,.065,ink);
  C(x,y+4.4,z,.097,.26,red,5,.1,1)
 }
 // Mossy grave markers, an abandoned mausoleum and lightning-scarred ash trees.
 function tree(x,z,h){
  wall(x,z,.53,.53,h,'wood');cast(x,z,.66,.66,h*.41);
  C(x,h*.38,z,.31,h*.77,navy,6,.135);
  for(let k=0;k<5;k++){
   let a=k*2.32,p=[x,h*(.29+.109*k),z],q=[x+Math.sin(a)*1.42,p[1]+1.41,z+Math.cos(a)*1.57];
   tube(p,q,.144,navy,5,.062);tube(q,[q[0]-.55,q[1]+1.8,q[2]-.37],.072,navy,4,.007);
   tube(q,[q[0]+Math.sin(a)*1.18,q[1]+.83,q[2]+Math.cos(a)*1.41],.05,navy,4,.008)
  }
 }
 for(let p of [[-34,-35,6.51],[-26,-35,6.7],[-36,-18,6.32],[-20,-24,6.2],[-8,1.9,6.2],[9,-1.6,5.72],[-37,10,6.04]])tree(...p);
 block(-31,-30,5.64,5.32,3.83,slab);pitch(-31,-30,6.1,5.67,3.83,1.85,limestone);
 crossAt(-31,6.37,-30,1.71);arch(-31,.01,-27.305,2.2,3.66,navy);
 for(let x of [-33,-29]){C(x,2,-27.24,.24,4,limestone,6);lantern(x,2.29,-26.94,.78)}
 for(let [x,z] of [[-36,-25],[-32,-22],[-27,-18],[-22,-18],[-21,-31],[-34,-14],[-24,-28],[-36,-29],[-19,-37],[-29,-37]]){
  block(x,z,2.48,.87,1.017,slab);
  for(let j of sides){
   let q=x+j*.61;B(q,.98,z,1.08,.29,.71,limestone);
   if(r()<.5)crossAt(q,1.54,z+.061,1.13,navy);
   else {B(q,1.26,z,.82,.68,.42,slab);B(q,1.37,z+.224,.12,.31,.044,navy);B(q,1.42,z+.224,.34,.09,.044,navy)}
   floorTile(q,z+1.25,1,1.61,.005,0x4f3645,1)
  }
 }
 // Wrecked ambulances and stranded passenger cars.
 function wreck(x,z,c,med=false){
  const w=med?5.61:4.45,h=med?2.35:1.464;
  wall(x,z,w,2.19,h,'metal');cast(x,z,w,2.22,h);
  B(x,.62,z,w,.85,1.957,c);B(x-.23,1.14,z,w*.69,.52,1.84,glass);
  B(x-.23,1.42,z,w*.73,.16,1.94,c);
  if(med){B(x-.97,1.66,z,3.58,1.45,2.06,limestone);B(x-.95,1.216,z,3.52,.21,2.17,red);B(x+.85,1.613,z,.316,.167,1.32,red,1)}
  for(let j of sides){
   B(x,1.23,z+j*.93,.092,.43,.091,navy);
   for(let u of sides){
    let p=x+u*w*.322;
    tube([p,.361,z+j*.834],[p,.361,z+j*1.107],.388,ink,8);
    tube([p,.361,z+j*1.103],[p,.361,z+j*1.12],.198,slab,7)
   }
   if(med){face(x-.73,1.867,z+j*1.054,.21,.774,red,1);face(x-.73,1.867,z+j*1.054,.74,.208,red,1)}
   B(x+j*w*.5,.48,z,.17,.17,2.04,tar);
   for(let d of sides)B(x+j*w*.5,.82,z+.736*d,.12,.246,.44,j===1?amber:red,1)
  }
 }
 wreck(-12,-18,rust);wreck(-24,19,limestone,true);wreck(19,6.7,teal);wreck(30,-14,slab);wreck(-6,19.66,red);wreck(8,-16.9,navy);wreck(6,34.3,brick);wreck(-33,-1,teal);
 function barricade(x,z,w){
  block(x,z,w,.91,1.13,slab);B(x,.19,z,w+.08,.37,1.22,0x554758);
  for(let j of sides){
   let p=z+.474*j;
   face(x,.81,p,w,.42,navy);
   for(let a=-w/2+.284;a<w/2-.24;a+=.55)stroke(x+a-.084,.609,p+j*.017,x+a+.084,1.01,.244,amber,0)
  }
 }
 for(let p of [[-6,26,5],[1,25,4.6],[-1,38,6],[-17,-3,4],[22,2.27,4],[7.4,3,3.33],[-6,-2.78,3.48],[2,-22,4.3],[22,-19,4],[24,23,4.23],[38,-3,3.72]])barricade(...p);
 // Striped roadway gate and warning lamps at the southern checkpoint.
 for(let d of sides){block(d*4.11,30,1,1,5,slab);lantern(d*4.11,4.1,29.46)}
 B(0,4.88,30,9.8,.74,.85,navy);B(0,4.88,30,7.16,.186,.89,red,1);
 for(let i=-4;i<=4;i++)B(i*.8,5.34,30,.113,.68,.112,ink,0,0,0,.34);

 // Corrugated freight boxes line the eastern wharf. A dry-dock crane hangs above them.
 function freight(x,z,c,stack=0){
  wall(x,z,6.67,2.81,(stack+1)*2.81,'metal');cast(x,z,6.66,2.8,2.8*(stack+1));
  for(let j=0;j<=stack;j++){
   let y=1.4+2.81*j,v=j?teal:c;B(x,y,z,6.6,2.78,2.67,v);
   for(let d of sides){
    for(let i=-8;i<=8;i++)face(x+i*.358,y,z+1.35*d,.147,2.48,shade(v,.72));
    for(let s of sides){
     B(x+3.25*d,y,z+1.28*s,.195,2.79,.187,navy);
     B(x,y+1.321*s,z+1.324*d,6.59,.13,.086,navy);
     B(x+3.305*s,y,z+.64*d,.13,2.58,.095,slab)
    }
    face(x-2.5,y+.918,z+1.378*d,.88,.358,cream,1);
    for(let i=-2;i<=2;i++)face(x-2.5+.139*i,y+.926,z+1.387*d,.064,.236,ink)
   }
   if(!j&&x<33)graffiti(x+.45,z+1.37,1,.82)
  }
 }
 for(let a of [[35,22,red,1],[33,32,teal],[20,33,rust,1],[27,38,red],[25,12,brick],[36.5,-8,rust,1],[23.1,-14,teal],[12,-36,rust]])freight(...a);
 for(let [x,z] of [[40,6.1],[49,-32],[48,38]]){
  if(x<42)block(x,z,2.31,2.31,8,tar);else B(x,3,z,2.25,8,2.21,navy);
  for(let d of sides)for(let v of sides)B(x+d*.92,10,z+v*.93,.264,11,.28,rust);
  B(x,14,z,3.8,1.53,3.12,navy);B(x-.7,15.52,z,2.04,1.53,2.6,rust);B(x-1.38,15.64,z,1,.76,2.69,amber,1);
  B(x,18,z,.212,6,.257,navy);
  for(let s of sides){
   for(let y of [17,18.35])B(x-3,y,z+s*.764,20,.18,.154,rust);
   for(let i=0;i<13;i++)B(x-12+i*1.48,17.66,z+s*.764,.114,2,.12,rust,0,0,0,i%2?.835:-.835);
   tube([x,21,z],[x-12.6,18.4,z+s*.764],.061,navy,4);tube([x,21,z],[x+6.73,18.4,z+s*.764],.062,navy,4);
   B(x-11.55,13.9,z+.53*s,.06,6.31,.051,navy)
  }
  B(x+5.4,15.71,z,3.09,2.68,2.75,slab);B(x-11.55,10.6,z,.57,.62,1.42,amber)
 }
 // Perimeter walls, mooring posts, seawall and the skyline across the water.
 for(let s of sides){
  block(0,43*s,88,1.14,2.88,slab);block(43*s,0,1.14,86,s===1?1.05:2.88,slab);
  B(0,2.91,43*s,88,.18,1.28,navy);B(43*s,s===1?1.04:2.91,0,1.24,.18,86,navy);
  for(let i=-40;i<=40;i+=4){
   B(i,1.69,43*s,.77,3.42,1.53,navy);
   B(43*s,s===1?.67:1.7,i,1.45,s===1?1.36:3.39,.72,navy);
   if(i%12===0)B(43*s,s===1?1.43:3.44,i,1.45,.16,.71,amber,1);
   for(let j=0;j<4;j++){
    B(i+j,3.4,43*s,.089,1.24,.074,navy,0,0,0,.134);
    if(s<0)B(43*s,3.4,i+j,.079,1.24,.085,navy,.0,.095)
   }
  }
  B(0,3.6,43*s,86,.08,.069,navy)
 }
 B(-43,3.6,0,.077,.085,86,navy);
 floorTile(70,0,57,121,-1.76,0x235371,1);
 for(let j=0;j<136;j++)floorTile(rr(44,75),rr(-51,51),rr(.3,4),.14,-1.738,pickV([0xc88c86,0x635575,0x8a6171]),1);
 for(let z of [-20,23]){
  B(60,1.11,z,10.45,5.41,27,0x221e34);B(60,3.26,z,10.62,.65,27.2,rust);B(60,5.31,z+7,7.28,4.04,8,slab);
  B(60,7.35,z+7,8.04,2.62,9,navy);B(60,7.39,z+7,8.16,.866,9.022,amber,1);C(60,10.16,z+6,.16,6.2,tar,6)
 }
 for(let i=0;i<68;i++){
  let a=i*T/68,u=Math.sin(a),v=Math.cos(a),t=rr(53,76)/Math.max(Math.abs(u),Math.abs(v));
  let x=t*u,z=t*v,w=rr(4,10),h=rr(5,17);
  if(u>.66)continue;
  B(x,h*.5,z,w,h,w,0x36263e);
  if(i%3===0){C(x,1.308*h,z,w*.76,h*.66,navy,6,.071);crossAt(x,1.688*h,z,2.44)}
  if(i%3===1)C(x,h,z,1.51,13.6,brick,8,.89);
  for(let j=-1;j<=1;j++)face(x+j*w*.29,h*.84,z-Math.sign(v)*w*.501,.63,1.84,r()>.64?amber:ink,1);
  C(103*u,9,103*v,rr(16,34),rr(34,69),0x493552,6,.067)
 }
 // Torn posters, ash piles, dry scrub, telegraph cables.
 for(let [x,z,w] of [[-20,3,0],[-24,26,0],[12,20,1],[19,-30,0],[29,-1,1],[-37,29,1],[6,-19,0],[-14,-27,1]]){
  wall(x,z,.851,.851,1.19,'metal');signal(x,z,w?.93:1.21)
 }
 for(let j=0;j<8;j++){
  let x=-28+j*8;
  let y=6.47+Math.sin(j*1.32);
  let z=-39;
  if(j<7)for(let v of sides){
   let g=u=>[x+8*u,y+(6.47+Math.sin((j+1)*1.32)-y)*u-.54*Math.sin(Math.PI*u),z+v*.794];
   for(let i=0;i<4;i++)tube(g(i/4),g((i+1)/4),.042,ink,4)
  }
  wall(x,z,.43,.43,y,'metal');C(x,y*.5,z,.21,y,navy,6,.157);B(x,y,z,.21,.18,2.16,navy)
 }
 for(let j=0;j<1920;j++){
  let x=rr(-42,42),z=rr(-42,42),s=rr(.038,.295),c=pickV([0x3b2f3e,0xb57a68,0x584456,0xa0756b]);
  F([x,.009,z],[x+s,.009,z+s*.511],[x+s*1.6,.009,z-s*.44],c,1);
  if(j%9===0)floorTile(x,z,.25,.32,.012,pickV([0xb99878,0xad6551,0x796571]));
  if(j%10===0||x<-18&&z<-14||Math.abs(x)>40||Math.abs(z)>40)for(let i=0;i<5;i++){
   let X=x+rr(-.32,.32),h=rr(.13,.57);
   F([X-.081,0,z],[X+.081,0,z+.03],[X+rr(-.32,.28),h,z+rr(-.19,.2)],pickV([0x483047,0x883c47,0x865557]))
  }
 }
 // Local torches, red-sky bounce and a dark footing on tall structures.
 let a=mesh.data;
 for(let j=0;j<a.length;j+=10){
  let y=a[j+1];if(a[j+9]||y>13)continue;
  let x=a[j],z=a[j+2],glow=0;
  if(y<4.8)for(let k=0;k<lamps.length;k++){
   let b=lamps[k],dx=x-b[0],dz=z-b[2],d=dx*dx+dz*dz;if(d<21)glow+=.83*b[3]/(1+.73*(d+(b[1]-y+.22)**2))
  }
  let light=(y>0&&y<1.2?.74+.21*y:1)+.018*Math.max(0,y-2);
  a[j+6]=a[j+6]*light+glow;a[j+7]=a[j+7]*light+.35*glow;a[j+8]=a[j+8]*light+.04*glow
 }
 const clear=(x,z,b)=>!walls.some(o=>Math.abs(o.x-x)<b+o.w&&Math.abs(o.z-z)<b+o.d)&&!crates.some(o=>Math.abs(o.x-x)<b+o.w&&Math.abs(o.z-z)<b+o.d);
 spawns.push({x:0,z:14},...zones.map(({x,z})=>({x,z})));
 let spots=[[-5,6],[6.28,7.17],[-5,-6],[6,-4],[13,15],[-12,12.26],[-10,-5],[-15,-9],[3,-19.2],[-3,-21.3],[4.6,22.3],[-4.5,34.4],[19,1],[27,3],[23,18],[34,6],[37,-28],[20,-37],[-23,23],[-30,29],[-28,36],[29,31],[-35,-26],[-31,-18],[-28,-20],[-16,-34],[-35,-11],[-32,14],[-15,3],[-4,-31],[17,-25],[31,-20]];
 for(let i=0;i<spots.length;i++){
  let [x,z]=spots[i];
  for(let j=0;j<(i%3?1:2);j++,x+=1.42){
   if(!clear(x,z,.72)||spawns.some(p=>Math.hypot(p.x-x,p.z-z)<2.15))continue;
   let keg=i%3===1||j&&i%2===0,s=keg?.535:.675;
   crates.push({x,z,w:s,d:s,h:1.32,hp:keg?39:55,type:keg?'keg':'box'})
  }
 }
 // Blue-noise placement avoids clustering supplies in the long open lanes.
 for(let k=0;k<1600&&spawns.length<76;k++){
  let x=Math.round(rr(-40,40)),z=Math.round(rr(-40,40));
  if(clear(x,z,1.87)&&spawns.every(q=>(q.x-x)**2+(q.z-z)**2>49))spawns.push({x,z})
 }
 return {mesh:mesh.bake(),walls,lamps,crates,zones,spawns}
}

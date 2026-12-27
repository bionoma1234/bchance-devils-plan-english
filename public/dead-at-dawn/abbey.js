// A single baked courtyard, with separate meshes for anything that can move or break.
const stone=0x6e536b,slate=0x47374e,roof=0x261a32,trim=0xa27a82,lava=0xff792b;
let mapMesh,rangeCourt,crateMesh,kegMesh,holeMesh,chunkMesh,brassMesh,shellMesh,boltMesh,shadowMesh,fireMesh,lootMesh,heartMesh,ringMesh,bellMesh;
const walls=[],lamps=[],enemies=[],ruins=[],lights=[],crates=[],mobs=[],power=[],scars=[];
function solid(x,z,w,d,h,type='stone'){let b={x,z,w:w*.5,d:d*.5,h,type};walls.push(b);return b}
function mapBuild(){
 let seed=91;function roll(){seed=seed*16807%2147483647;return seed/2147483647}
 const R=(a,b)=>a+roll()*(b-a),m=mapMesh=new Mesh(),cover=new Mesh();
 const rcol=(v,s=.9,b=1.1)=>shade(v,R(s,b));
 function fire(x,y,z,s=1){
 lamps.push([x,y,z,s]);m.cyl(x,y-.35*s,z,.11*s,.64*s,coal,7).cyl(x,y-.14*s,z,.14*s,.28*s,brass,8,.28*s).cyl(x,y,z,.29*s,.068*s,dark,8);
 m.cyl(x,y+.22*s,z,.21*s,.52*s,lava,7,.015,1).cyl(x,y+.11*s,z,.172*s,.38*s,light,6,.018,1)
 }
 function tree(x,z,h){let k=R(.65,1.02);m.cyl(x,h*.33,z,.025*h,h*.68,coal,5,.013*h);
 for(let i=0;i<5;i++)m.cyl(x,h*(.35+i*.134),z,h*(.229-i*.03)*k,h*.39,i%2?roof:0x221728,7,.01)}
 function tower(x,z,w,h){
 m.box(x,h/2,z,w,h,w,roof);m.cyl(x,h+w*.78,z,w*.77,w*1.63,coal,5,.02);
 m.cyl(x,h*.98,z,.77*w,.16*w,slate,4);
 m.box(x,h+w*1.66,z,.11,w*.64,.1,coal);m.box(x,h+w*1.75,z,.27*w,.095,.1,coal);
 for(let j=-1;j<=1;j++){
 let v=roll()<.4?0x6a3e60:0xff9b40;
 m.box(x+j*w*.255,h-w*.65,z+Math.sign(-z)*w*.503,.09*w,w*.61,.08,v,1)}
 }
 for(let j=0;j<41;j++){
 let a=T*j/41,x=sin(a),z=cos(a),h=R(16,42);
 m.cyl(94*x,h*.29,94*z,R(17,36),h*1.7,0x653a5b,7,.01);
 if(j%3===1)tower(x*56,z*56,R(2,5),R(8,19));
 tree(x*39,z*39,R(7,16));tree(x*29,z*29,R(5,12))
 }
 // Sky stars are shaded directly, with no scene geometry.
 seed=1784695463; // Independent seed for the courtyard.
 // Flagstones, inlays, scattered stone flakes and patches of dry grass.
 m.box(0,-.085,0,34,.1,40,roof);
 for(let j=0;j<30;j++)for(let k=0;k<18;k++){
 let x=-16.5+1.91*k+(j%2?.955:0),z=-19+j*1.325;
 let s=1-.28*clamp(abs(x)/13)+.065*cos(z*.7+x),h=R(-.018,-.001),v=rcol(abs(x)<2.8?0x846571:0x71576b,.87,1.12);
 let p=[[x-.95,h,z-.572],[x-.881,h,z-.653],[x+.814,h,z-.653],[x+.947,h,z-.53],[x+.947,h,z+.573],[x+.875,h,z+.653],[x-.858,h,z+.65],[x-.95,h,z+.54]];
 for(let b=2;b<8;b++)m.tri(p[0],p[b],p[b-1],times(v,s));
 }
 function groundRing(r,t,y,v){for(let i=0;i<48;i++){let a=i*T/48,b=a+T/48;let f=(t,a)=>[sin(a)*t,y,cos(a)*t];m.quad(f(r,a),f(r,b),f(r+t,b),f(r+t,a),v,1)}}
 groundRing(3.72,.19,.009,slate);groundRing(3.94,.05,.009,brass);groundRing(3.56,.04,.009,brass);groundRing(2,.07,.009,slate);
 for(let j=0;j<8;j++){let a=T*j/8;m.tri([3.6*sin(a),.012,3.6*cos(a)],[1.75*sin(a-.21),.012,1.75*cos(a-.21)],[1.75*sin(a+.21),.012,1.75*cos(a+.21)],slate,1)}
 for(let k=0;k<690;k++){
 let x=R(-15.8,15.8),z=R(-17.9,17.9),d=R(.04,.18);
 if(roll()<.76)m.tri([x,.02,z],[x+d,.018,z+d*.48],[x+d*1.9,.018,z-d*.52],rcol(roll()<.4?0xaf8180:0x3d2b45),1);
 if(abs(x)>12||abs(z)>15||abs(abs(x)-6.7)<1){
 for(let n=0;n<5;n++){let px=x+R(-.36,.36),h=R(.1,.64);m.tri([px-.057,0,z],[px+.057,0,z+.03],[px+R(-.27,.27),h,z+R(-.13,.13)],roll()<.45?0x4a203c:0x732439)}
 }}
 function pillar(x,z,h,width=1.6,collide=true){
 let s=width;if(collide)solid(x,z,s,s,h);
 m.box(x,h/2,z,s*.82,h,s*.82,stone);
 for(let j=0;j<h/.69-1;j++)m.box(x,j*.69+.323,z,s*.84,.667,s*.84,rcol(stone),0,0,R(-.028,.028));
 for(let y of [.14,.5,h-.39,h-.1])m.box(x,y,z,s*(y<.2||y>h-.2?1.07:.97),.26,s*(y<.2||y>h-.2?1.07:.97),y<.2?slate:trim);
 for(let d of [-1,1])for(let k of [-1,1])m.cyl(x+d*s*.36,h*.5,z+k*s*.36,s*.119,h-.64,0x897084,7)
 }
 function arch(x,z,r,y,d,side=false){
 let coord=(a,b,t)=>side?[x+t,y+sin(a)*b,z+cos(a)*b]:[x+cos(a)*b,y+sin(a)*b,z+t];
 for(let j=0;j<15;j++){
 let a=j*PI/15,b=a+.204,q=r+(j===7?.81:.58),v=rcol(0x987080);
 for(let k of [-d,d])m.quad(coord(a,r,k),coord(b,r,k),coord(b,q,k),coord(a,q,k),v);
 m.quad(coord(a,r,d),coord(b,r,d),coord(b,r,-d),coord(a,r,-d),slate);m.quad(coord(a,q,d),coord(a,q,-d),coord(b,q,-d),coord(b,q,d),stone)
 }}
 function flag(x,y,z,s){
 m.tube([x-s*.68,y,z],[x+s*.68,y,z],.045,gold,7);
 for(let k=0;k<6;k++){
 let X=x-s*.5+k*s/6,Y=y-s*(1.87+.19*(k%2));
 m.quad([X,y,z],[X,Y,z+.02],[X+s/6,Y+(.14*s),z+.02],[X+s/6,y,z],k%2?0xb31430:0x94162d)}
 star(m,x,y-s*.74,z+.04,s*.38,0xffbf67);m.box(x,y-1.22*s,z+.05,.035,.55*s,.015,light,1)
 }
 for(let d of [-1,1]){
 solid(0,d*18.35,32.5,.8,4);solid(d*16.35,0,.8,37,4);
 for(let j=0;j<5;j++)for(let k=0;k<19;k++){
 let v=rcol(slate,.84,1.32),f=(j%2)*.94;
 m.box(d*16.37,j*.705+.34,-18+k*1.97+f,.775,.687,1.92,v);
 if(k<17)m.box(-16+k*1.97+f,j*.705+.34,d*18.37,1.92,.687,.775,v)
 }
 for(let k=-4;k<=4;k++){
 let z=k*4.08;
 m.box(d*16.26,3.57,z,1.02,.23,4.08,trim);
 m.box(d*16.26,3.92,z,1.03,.71,1.84,stone);
 if(k%2===0){pillar(d*16,z,5.55,1.55,false);fire(d*15.21,2.16,z)}
 }
 for(let k=-3;k<=3;k++)m.box(k*4.5,3.68,d*18.24,4.48,.33,1.11,trim);
 for(let k=-2;k<=2;k++){
 let z=k*7.41;pillar(d*12.87,z,5.2,1.62);
 if(k<2)arch(d*12.87,z+3.705,3.11,5.12,.64,true);
 m.cyl(d*12.87,6.26,z,.85,2.36,slate,4,.05);
 if(k%2===0)fire(d*12,2.6,z)
 }
 for(let z of [-9.35,1.55,11.95]){let x=d*6.87;pillar(x,z,5.16,1.83);fire(x-d*.24,2.05,z+.98,1.13);flag(x,4.99,z+.85,1.16);
 m.cyl(x,5.71,z,.87,1.01,slate,4,.256);m.cyl(x,6.78,z,.334,1.49,dark,5,.014)}
 for(let z of [-6,7.8]){let x=d*(z>0?9.77:4.16),part=z<0?cover:m;
 const block=solid(x,z,3,1.14,1.22);if(z<0)block.rangeCover=true;
 part.box(x,.57,z,2.9,1.14,1.05,slate).box(x,1.144,z,3.06,.18,1.22,trim);
 for(let j=-1;j<=1;j++)part.box(x+j*.95,.62,z,.897,.78,1.11,stone)}
 for(let j of [-1,1]){
 tower(11*d,22*j,4.35,11.2);tower(15*d,23*j,2.9,8.5);
 pillar(3.43*d,j*18.15,10.6,1.96,false);flag(3.43*d,8.52,j*17.08,1.71);
 fire(3.43*d,3.15,j*16.93,1.51);
 for(let k=0;k<8;k++)m.box(d*(5+k*.88),5.04,j*18.4,.067,3.48,.074,dark);
 }
 }
 for(let s of [-1,1]){
 let z=18.05*s;arch(0,z,2.64,3.87,.89);arch(0,z,2.63,9.11,.75);
 m.box(0,6.54,z,7.2,.41,1.9,trim);
 m.box(0,2.2,z-s*.35,4.96,4.44,.89,coal);m.cyl(0,4.34,z-s*.84,2.35,.32,coal,12,.18);
 for(let j=-5;j<=5;j++)m.box(j*.454,2.12,z-s*.85,.14,4.26,.114,brass);
 m.box(0,2.07,z-s*.93,4.89,.23,.105,brass);m.box(0,12.25,z,7.31,.43,2.36,roof);
 m.cyl(0,14.97,z,5.13,5.5,roof,4,.2);m.box(0,17.85,z,.14,2.57,.14,dark).box(0,18.26,z,1.27,.142,.132,coal);
 for(let d of [-1,1])m.cyl(3.41*d,12.56,z,1.24,4.07,dark,4,.03)
 }
 bellMesh=new Mesh().cyl(0,0,0,.15,1.31,dark,8).cyl(0,-1.12,0,1.06,1.32,brass,16,.71,2).cyl(0,-1.78,0,1.38,.47,gold,16,1.02,2).cyl(0,-2.016,0,1.404,.165,brass,16).cyl(0,-2.12,0,1.38,.083,light,16,1.41,1).round(0,-2.24,0,.32,.32,.32,gold,2);
 for(let y of [-.54,-.74,-1.53])bellMesh.cyl(0,y,0,.713+(-y-.4)*.285,.085,gold,16);
 star(bellMesh,0,-1.09,1.053,.361);bellMesh.bake();
 // The range shares the Abbey buffer, omitting only the final two parapets.
 // Siege still draws the entire courtyard in one pass.
 rangeCourt=new Mesh();rangeCourt.len=m.data.length/10;m.data.push(...cover.data);
 // Warm pools and cool ambient occlusion are baked once into the static vertices.
 for(let j=0;j<m.data.length;j+=10){
 let a=m.data;if(a[j+9]||a[j+1]>7)continue;
 let x=a[j],y=a[j+1],z=a[j+2],b=0;
 for(let l of lamps){let q=(l[0]-x)**2+(l[1]+.32-y)**2+(l[2]-z)**2;if(q<21)b+=.82*l[3]/(1+q*.55)}
 a[j+6]+=b;a[j+7]+=b*.34;a[j+8]+=b*.05;
 }
 m.bake();rangeCourt.buf=m.buf;
 crateMesh=new Mesh().box(0,.63,0,1.26,1.26,1.26,0x723d3a);
 for(let d of [-1,1]){
 let c=0xbd7755;
 for(let k=-2;k<=2;k++){crateMesh.box(k*.23,.62,d*.632,.213,1.12,.024,rcol(0x9e5a42));crateMesh.box(d*.632,.62,k*.23,.025,1.12,.212,rcol(0x955336))}
 for(let y of [.084,1.18])crateMesh.box(0,y,0,1.37,.168,1.37,c);
 for(let e of [-1,1])crateMesh.box(.573*d,.63,e*.574,.157,1.19,.157,c);
 crateMesh.box(0,.63,d*.654,1.53,.136,.05,c,0,0,0,.743);
 crateMesh.box(d*.654,.63,0,.045,.136,1.52,c,.725)
 }
 crateMesh.bake();kegMesh=new Mesh().cyl(0,.67,0,.535,1.34,0xcb2334,12);
 for(let y of [.09,.36,1.02,1.27])kegMesh.cyl(0,y,0,.557,.099,dark,12);
 for(let d of [-1,1]){
 star(kegMesh,0,.697,.54*d,.231,light);kegMesh.box(.54*d,.686,0,.022,.31,.31,light,1,.78)}
 kegMesh.bake();holeMesh=new Mesh().tube([0,0,0],[0,0,.002],.082,0x201222,8,.074,1).bake();
 shadowMesh=new Mesh().cyl(0,0,0,.71,.002,0x36243e,13,.71,1).bake();
 chunkMesh=new Mesh().bake();
 function spent(base,tint){
 let m=new Mesh().cyl(0,0,0,.53,2.34,base,9,.52,2);
 m.cyl(0,-.92,0,.545,.57,tint,9,.545,2).cyl(0,-1.16,0,.617,.16,light,9,.617,2);
 m.cyl(0,1.19,0,.435,.06,coal,9).cyl(0,-1.255,0,.223,.063,brass,8);return m.bake()
 }
 brassMesh=spent(gold,brass);shellMesh=spent(silk,gold);
 boltMesh=new Mesh().tube([0,0,-.5],[0,0,.5],1,0xffecad,5,1,1).bake();
 fireMesh=new Mesh().round(0,0,0,.163,.163,.163,lava,1).round(0,0,0,.108,.212,.112,light,1).bake();
 lootMesh=new Mesh().bevel(0,0,0,.617,.389,.397,0x184641,.048).box(0,.113,0,.64,.069,.426,0x42ffd3,1);
 for(let d of [-1,1])for(let x of [-1,0,1])lootMesh.box(x*.137,-.046,d*.204,.076,.154,.018,light,1);
 lootMesh.bake();heartMesh=new Mesh().box(0,0,0,.47,.17,.14,0xff4257,1).box(0,0,0,.17,.47,.15,0xff4257,1).bake();
 for(let i=0;i<4;i++)mobs.push(makeMob(i))
}
function makeMob(i){
 let m=new Mesh(),wing=new Mesh(),fist=new Mesh(),v=[0xa02443,0x4a6586,0x732c6f,0x90142a][i],e=[0xffc155,0x77ffef,0xfc76f6,0xff6435][i],bone=0xffdea9;
 m.cyl(0,.8,0,.52,.815,v,9,.29).cyl(0,.39,0,.268,.49,roof,8,.39);
 for(let j=0;j<9;j++){let a=j*T/9;
 m.tri([cos(a)*.51,.48,sin(a)*.51],[cos(a+.67)*.51,.48,sin(a+.67)*.51],[cos(a+.44)*.62,j%2?.027:.18,sin(a+.44)*.62],j%2?v:0x391b36)}
 m.round(0,1.32,0,.506,.529,.448,v,0,10).round(0,1.324,.179,.437,.419,.369,coal,1);
 m.cyl(0,.989,.012,.445,.16,0x48152a,9,.425);m.cyl(0,1.036,0,.455,.058,gold,10);
 star(m,0,.753,.489,.146,e);
 for(let d of [-1,1]){
 m.tube([d*.344,1.49,.014],[d*.571,1.687,.001],.147,bone,7,.091).tube([d*.571,1.687,.001],[d*.609,1.981,-.063],.091,brass,7,.003);
 m.tri([d*.05,1.267,.558],[d*.355,1.435,.501],[d*.244,1.224,.55],e,1);
 m.tri([d*.05,1.267,.559],[d*.244,1.224,.552],[d*.124,1.213,.56],light,1);
 m.cyl(.136*d,1.065,.465,.015,.149,bone,5,.049)
 }
 if(i===3){m.cyl(0,1.795,0,.39,.156,gold,10,.413,2);
 for(let j=0;j<6;j++)m.cyl(.349*cos(T*j/6),1.99,.349*sin(T*j/6),.127,.42,light,4,.015)}
 if(i===2)for(let d of [-1,1])m.round(d*.435,1.02,.003,.27,.25,.27,brass);
 wing.tri([0,0,0],[.79,.48,-.19],[.41,-.25,-.09],v).tri([.79,.48,-.19],[.41,-.25,-.09],[.89,-.032,-.13],roof).tri([.79,.48,-.19],[1.18,.38,-.24],[.89,-.032,-.13],v);
 wing.tube([0,0,0],[.79,.48,-.19],.05,dark,5,.027).tube([.79,.48,-.19],[1.18,.38,-.24],.03,dark,5,.012);
 fist.round(0,0,0,.129,.166,.15,coal);for(let j=-1;j<=1;j++)fist.tube([j*.069,0,.09],[j*.084,-.076,.24],.037,bone,5,.008);
 return {body:m.bake(),wing:wing.bake(),fist:fist.bake()}
}

// Siege models share one local coordinate system. The two damage volumes
// stay centered at .70 and 1.39. Fabric, armor and insignia are baked into
// the body. Weapons and pennants only get a draw call when they move.
const [prepareSiegeMob,drawSiegeMob]=(()=>{
 const sides=[-1,1],ivory=0xffe2b9,iron=0x302c49,pearl=0xfff8d2;
 // Cloth, trim, light. Readable in silhouette as well as in color.
 const palette=[
  [0xcf234f,0xff9b59,0xffec8a], // Lancer
  [0x118575,0xe2ab48,0x6fffba], // Cantor
  [0x314887,0x98c2e8,0x60cfff], // Bulwark
  [0x722037,0xe66532,0xff9a26], // Cinder
  [0x572380,0xdf84cc,0xff72bf], // Seer
  [0x336dba,0xbeefff,0x62f5ff], // Frost Matron
  [0x5d3440,0xd57237,0xff5b1e], // The Foundry
  [0x393086,0xad88ef,0xb6a0ff], // Storm Regent
  [0x811535,0xffb446,0xffe17e]  // The Last Sun
 ];
 let crest,corona;
 // A beveled inset worn as a badge, or the boss's staff crystal.
 function gem(m,x,y,z,w,h,c,edge=brass){
  const p=[[0,-1],[1,0],[0,1],[-1,0]];
  m.extrude(p,M(x,y,z,0,0,0,w,h,.065),edge,2,.91);
  m.extrude(p,M(x,y,z+.043,0,0,0,w*.72,h*.76,.032),c,1,.77)
 }
 function circleTrim(m,x,y,z,r,w,c,n=20){
  for(let i=0;i<n;i++){
   const a=T*i/n,b=T*(i+1)/n;
   const p=(a,r)=>[x+r*cos(a),y+r*sin(a),z];
   m.quad(p(a,r),p(a,r+w),p(b,r+w),p(b,r),c,1)
  }
 }
 // A charged halo in the vertical plane, spinning around the head.
 function halo(c,n,r){
  const m=new Mesh();
  circleTrim(m,0,0,0,r,.035,c,32);
  circleTrim(m,0,0,0,r+.081,.014,ivory,32);
  for(let i=0;i<n;i++){
   const a=i*T/n,s=sin(a),t=cos(a),d=r+.083,h=i%2?.17:.31;
   m.tri([s*d-t*.064,t*d+s*.064,0],[s*d+t*.064,t*d-s*.064,0],[s*(d+h),t*(d+h),0],c,1);
   m.tri([s*d,t*d,.003],[s*d+t*.034,t*d-s*.034,.003],[s*(d+h),t*(d+h),.003],pearl,1)
  }
  return m.bake()
 }
 function rank(){
  const m=new Mesh();
  for(let d of sides){
   for(let j=0;j<3;j++){
    const x=d*(.45+j*.123),h=1.2-j*.131;
    m.tube([x,h,-.13],[x+d*.4,h+.322,-.14],.111,gold,4,.003,2);
    m.tri([x,h,.012],[x+d*.45,h+.38,.012],[x+d*.113,h,.012],light,1)
   }
   m.box(.59*d,.465,-.15,.17,.785,.062,silk,0,0,0,d*.31)
  }
  gem(m,0,1.665,.56,.094,.136,pearl,gold);
  return m.bake()
 }
 // Shared hero wings, feathered for the sun and forked for the storm.
 function wing(sun){
  const m=new Mesh(),c=sun?0xffbd57:0x8971e6,v=sun?ivory:0x444492;
  for(let j=0;j<6;j++){
   const x=1.74-.123*j,y=1.18-.38*j,root=.42-.079*j;
   m.tri([.09,root,-.24],[x,y,-.5],[.67,root-.39,-.38],v,2);
   m.tri([.67,root-.39,-.38],[x,y,-.5],[x-.32,y-.31,-.49],j%2?c:v);
   m.tri([.13,root-.05,-.15],[x,y,-.47],[.75,root-.16,-.29],c,1);
   if(!sun)m.tri([x-.51,y-.31,-.43],[x+.13,y-.055,-.47],[x-.226,y-.33,-.37],0x99eaff,1)
  }
  m.tube([.04,0,0],[.68,.35,-.21],.145,brass,6,.058,2);
  for(let j=0;j<3;j++)gem(m,.56-.08*j,.25-.22*j,-.034,.107,.17,sun?pearl:0xb4edff,c);
  return m.bake()
 }
 function make(i){
  const m=new Mesh(),arm=new Mesh(),[v,r,c]=palette[i-4];
  const heavy=i===6||i===10,boss=i>=9;
  const model={};
  const w=heavy?.554:.427;
  // The tapered mantle exposes a consistent face at the headshot point.
  m.cyl(0,.65,0,w,.97,v,9,w*.644).cyl(0,.24,0,w*.88,.27,roof,8,w);
  for(let j=0;j<9;j++){
   let a=j*T/9,b=a+T/9;
   m.tri([w*cos(a),.447,w*sin(a)],[w*cos(b),.447,w*sin(b)],[(w+.13)*cos(a+.31),j%2?.134:.012,(w+.13)*sin(a+.31)],j%2?v:0x281632)
  }
  m.round(0,1.354,0,.508,.5,.43,heavy?iron:v,0,10);
  m.round(0,1.36,.179,.444,.4,.36,coal,1,10);
  m.cyl(0,1.033,0,w+.03,.133,iron,10,w+.035,2);
  m.cyl(0,1.078,0,w+.042,.046,r,10,w+.053,2);
  if(!heavy&&i!==7)gem(m,0,.789,.405,.129,.204,c,r);
  for(let d of sides){
   if(i!==8){
    // Slanted eyes and teeth remain visible during an attack flash.
    m.tri([d*.034,1.316,.557],[d*.344,1.482,.478],[d*.215,1.239,.534],c,1);
    m.tri([d*.034,1.316,.559],[d*.215,1.239,.536],[d*.123,1.222,.547],pearl,1);
    if(i!==7)m.cyl(.137*d,1.092,.467,.007,.151,ivory,5,.048)
   }
   if(heavy||boss){
    m.cyl(d*.471,1.002,0,.237,.262,r,7,.145,2);
    m.cyl(d*.471,.896,0,.247,.102,iron,7,.234,2)
   }
   // The weapon-bearing hand is built into the hinged prop. Several
   // casters use both hands to hold their spell in front of the chest.
   const two=i===5||i===8||i===12;
   const hand=two||d===1?arm:m;
   const x=d*(heavy?.57:.49);
   hand.round(x,.71,.234,.137,.154,.144,coal,0,6);
   hand.cyl(x,.782,.226,.14,.057,r,7,.149,2)
  }
  if(i===4){
   // Swept crest and a pennoned jousting lance, pivoted at the grip.
   m.tube([0,1.76,0],[0,1.992,-.309],.157,r,7,.143,2);
   m.tube([0,1.992,-.309],[0,1.604,-1.05],.19,silk,6,.03);
   for(let d of sides){
    m.tube([d*.34,1.49,.12],[d*.64,1.795,-.48],.131,r,5,.011,2);
    m.box(.14*d,1.581,.473,.46,.114,.097,brass,2,0,0,d*.377);
    m.tri([.21*d,.593,-.035],[.428*d,.666,0],[.83*d,.21,-.95],silk);
    m.tri([.21*d,.593,-.035],[.83*d,.21,-.95],[.474*d,.04,-.58],silk)
   }
   arm.cyl(.503,.792,.305,.042,1.764,wood,7);
   arm.cyl(.503,1.511,.305,.119,.162,r,7,.081,2);
   arm.cyl(.503,1.928,.305,.118,.743,ivory,5,.007,2);
   arm.tri([.503,1.512,.33],[1.035,1.399,.318],[.503,1.219,.33],silk);
   star(arm,.619,1.381,.353,.055,pearl)
  }else if(i===5){
   // Split mitre, two long stoles and an open hymnal.
   m.extrude([[-.35,0],[.35,0],[.308,.306],[0,.597],[-.308,.306]],M(0,1.583,.1,0,0,0,1,1,.528),v);
   m.box(0,1.611,.411,.733,.073,.094,r,2);
   gem(m,0,1.873,.364,.136,.232,c,gold);
   for(let d of sides){
    m.box(.257*d,.585,.361,.121,.815,.034,r,2,0,0,d*.118);
    m.box(.257*d,.585,.386,.068,.805,.022,0x1bc4a3,0,0,0,d*.118);
    m.tube([d*.331,1.415,.025],[d*.643,1.594,-.106],.151,r,5,.011,2);
    arm.box(.198*d,.817,.527,.452,.074,.253,ivory,0,.33,0,d*.265);
    arm.box(.198*d,.77,.53,.471,.037,.271,0x206155,0,.33,0,d*.265)
   }
   arm.cyl(.55,1,.3,.038,1.68,gold,7,.037,2);
   circleTrim(arm,.596,1.81,.34,.211,.047,c);
   arm.box(.596,1.81,.361,.068,.28,.055,c,1).box(.596,1.81,.362,.28,.068,.055,c,1)
  }else if(i===6){
   // A three-layer, breakable heater shield. Head always exposed.
   const shape=[[0,-.672],[.44,-.406],[.578,.473],[0,.575],[-.578,.473],[-.44,-.406]];
   for(let d of sides)m.box(.44*d,1.644,-.056,.111,.44,.184,r,2,0,0,-d*.393);
   m.bevel(0,1.624,.314,.93,.167,.22,iron,.057,2);
   m.bevel(0,1.624,.437,.908,.063,.052,r,.022,2);
   m.box(0,1.453,.545,.081,.423,.038,r,2);
   const shield=new Mesh();
   shield.extrude(shape,M(0,0,0,0,0,0,1,1,.122),r,2)
     .extrude(shape,M(0,0,.068,0,0,0,.895,.88,.026),iron,2)
     .extrude(shape,M(0,0,.097,0,0,0,.781,.782,.039),v);
   for(let d of sides)for(let j=0;j<2;j++)shield.box(.231*d,.315-j*.166,.125,.394,.056,.036,c,1,0,0,-d*.462);
   gem(shield,0,-.137,.141,.184,.268,c,ivory);
   model.shield=shield.bake();
   const crack=new Mesh();
   for(let d of sides){
    const a=[.417*d,.46,.161],b=[.191*d,.187,.164],q=[.266*d,.135,.164];
    crack.tri(a,b,q,coal,1).tri(b,q,[.069*d,-.014,.164],coal,1);
    crack.tri(a,b,[.22*d,.198,.169],pearl,1)
   }
   model.crack=crack.bake();
   arm.cyl(.604,.64,.28,.055,1.073,brass,7);
   arm.cyl(.604,1.212,.28,.143,.442,iron,6,.186,2);
   arm.cyl(.604,1.378,.28,.192,.064,r,6,.186,2)
  }else if(i===7){
   // A live coal inside an iron cage. The fire swells before detonation.
   m.round(0,.657,.144,.548,.523,.493,iron,2);
   for(let j=0;j<2;j++)m.cyl(0,.391+j*.515,.143,.5,.074,r,9,.5,2);
   for(let d of sides){
    m.cyl(.315*d,1.76,-.096,.121,.53,dark,6,.095,2);
    m.cyl(.315*d,2.006,-.096,.119,.086,brass,6,.118,2);
    m.cyl(.315*d,2.117,-.096,.108,.223,c,6,.023,1);
    m.tube([d*.34,.445,.561],[d*.359,.858,.55],.029,brass,5,.029,2)
   }
   const ember=new Mesh();
   ember.tube([0,0,-.028],[0,0,.009],.337,gold,10,.28,2);
   ember.tube([0,0,.01],[0,0,.031],.262,0xff5522,10,.245,1);
   star(ember,0,0,.045,.224,0xffed88);
   model.ember=ember.bake()
  }else if(i===8){
   // Cyclops. Lined-up crossbow sight follows the pink eye.
   for(let d of sides){
    m.tube([d*.342,1.434,0],[d*.701,1.933,-.338],.123,r,5,.041,2);
    m.tube([d*.701,1.933,-.338],[d*.502,2.114,-.12],.053,r,5,.006,2);
    arm.tube([0,.732,.638],[.572*d,.764,.525],.061,r,5,.052,2);
    arm.tube([.572*d,.764,.525],[.842*d,.954,.384],.054,r,5,.007,2);
    arm.tube([.842*d,.954,.384],[0,.715,.347],.009,c,4,.009,1)
   }
   circleTrim(m,0,1.376,.531,.293,.031,r);
   m.round(0,1.376,.488,.249,.217,.123,ivory,1);
   m.round(0,1.376,.601,.147,.178,.047,c,1);
   m.round(0,1.376,.638,.051,.14,.018,coal,1);
   arm.bevel(0,.716,.574,.208,.162,.787,iron,.042,2);
   arm.tube([0,.776,.947],[0,.776,1.12],.058,c,5,.004,1)
  }else if(i===9){
   for(let j=-3;j<=3;j++){
    const u=j/3,b=.389-.146*abs(u);
    m.tube([u*.464,1.587,b],[u*.771,2.329-.282*abs(u),b-.19],.125,r,4,.005,2)
   }
   for(let d of sides){
    m.tube([d*.472,.943,0],[d*.681,.075,.016],.108,r,4,.005,2);
    m.tube([d*.342,1.469,.097],[d*.65,1.634,.037],.141,c,5,.014,1);
    m.tri([.036*d,.135,.349],[.28*d,1.03,.31],[d*.48,.12,.208],r,2)
   }
   const ice=new Mesh();
   for(let j=0;j<4;j++){
    const x=.492+j*.169,y=.641-j*.43;
    ice.tube([0,y*.235,-.15],[x,y+.382,-.35],.173,j%2?v:r,4,.002,2);
    ice.tube([.099,y*.24,-.103],[x,y+.382,-.35],.056,c,4,.009,1)
   }
   model.wing=ice.bake();
   arm.cyl(.6,1.066,.393,.047,1.923,r,6,.048,2);
   gem(arm,.6,1.929,.414,.23,.4,c,r);
   for(let d of sides)arm.tube([.6,1.593,.388],[.6+.347*d,2.034,.396],.062,ivory,4,.009,2)
  }else if(i===10){
   // Hammered iron, a barred furnace and two hooked horns.
   m.bevel(0,.662,.309,.771,.632,.541,iron,.126,2);
   m.bevel(0,.719,.589,.613,.422,.082,c,.071,1);
   for(let j=-2;j<=2;j++)m.box(.107*j,.718,.645,.035,.401,.051,brass,2);
   for(let d of sides){
    m.tube([.33*d,1.482,0],[.758*d,1.71,0],.177,brass,6,.159,2);
    m.tube([.758*d,1.71,0],[.858*d,2.044,-.108],.156,r,6,.059,2);
    m.tube([.858*d,2.044,-.108],[.654*d,2.224,.037],.065,c,6,.006,1);
    m.cyl(.646*d,1.139,-.29,.16,.714,iron,8,.13,2);
    m.cyl(.646*d,1.46,-.29,.147,.137,c,8,.102,1)
   }
   m.box(0,1.632,.392,.792,.103,.173,r,2);
   gem(m,0,1.642,.496,.129,.188,c,brass);
   arm.cyl(.69,.827,.43,.065,1.431,brass,8,.074,2);
   arm.bevel(.811,1.398,.417,.821,.478,.487,iron,.081,2);
   arm.bevel(.811,1.398,.669,.724,.394,.081,r,.067,2);
   arm.bevel(.811,1.398,.722,.638,.321,.043,iron,.068,2);
   star(arm,.811,1.398,.747,.136,c)
  }else{
   const sun=i===12;
   model.wing=wing(sun);
   model.halo=halo(c,sun?24:12,sun?.953:.754);
   for(let d of sides){
    m.tube([d*.289,1.507,0],[d*.608,1.87,-.078],.162,r,5,.036,2);
    m.tube([d*.606,1.87,-.078],[d*.364,2.237,.078],.089,r,5,.013,2);
    for(let j=0;j<3;j++)m.box(d*(.171+j*.056),.703-j*.118,.412,.412,.069,.05,r,2,0,0,d*.491);
    if(sun){
     // Twin, single-edged falchions.
     arm.cyl(.537*d,.715,.35,.047,.52,brass,6);
     arm.box(.537*d,.942,.35,.422,.07,.133,r,2);
     arm.quad([.49*d,.975,.35],[.65*d,.975,.35],[1.017*d,1.598,.249],[.821*d,1.592,.352],r,2);
     arm.tri([.821*d,1.592,.352],[1.017*d,1.598,.249],[1.109*d,2.063,.192],pearl,1);
     arm.tri([.49*d,.975,.361],[.821*d,1.592,.361],[.91*d,1.585,.361],light,1)
    }
   }
   gem(m,0,1.673,.473,.131,.236,c,r);
   if(!sun){
    // Three prongs alternate violet and cold white.
    arm.cyl(.654,.993,.369,.047,1.775,r,6,.047,2);
    for(let j=-1;j<=1;j++){
     arm.tube([.654,1.497,.381],[.654+j*.236,1.759,.381],.057,r,5,.059,2);
     arm.tube([.654+j*.236,1.759,.381],[.654+j*.238,2.274-.222*abs(j),.357],.071,0xaffaff,4,.001,1)
    }
   }
  }
  // Move a whole weapon assembly about the grip in a single transform.
  for(let j=0;j<arm.data.length;j+=10){arm.data[j+1]-=.719;arm.data[j+2]-=.257}
  model.body=m.bake();model.arm=arm.bake();return model
 }
 function prepare(i){
  if(mobs[i])return mobs[i];
  if(!(i>=4&&i<=12))return mobs[0];
  if(!crest)crest=rank();
  return mobs[i]=make(i)
 }
 function render(e,s,tint,turning,animation){
  const i=e.kind,b=prepare(i),warning=e.wind>0,charged=e.phase2;
  // Use the same clock for attack anticipation, impact and follow-through.
  // Hold the lance low through its dash; ease it up after the lunge.
  const elapsed=e.castAt==null?1:time-e.castAt;
  const follow=1-span(elapsed,0,i===6||i===10?.43:.27);
  let wind=warning?1-span(e.wind,0,e.castTime||.82):follow;
  let pitch=i===7?.093*wind:0;
  if(i===4){
   if(e.charge>0)wind=1;
   pitch=warning?-.123*wind:e.charge>0?lerp(-.123,.17,span(.46-e.charge,0,.094)):.17*follow
  }
  const tilt=i===6||i===10?.034:.075;
  const m=M(e.x,e.y,e.z,pitch-e.hit*2.2,turning,tilt*sin(animation*.48),s);
  shadowMesh.draw(M(e.x,.033,e.z,0,0,0,s*.87));
  b.body.draw(m,tint);
  if(i<4){
   for(let d of sides){
    if(i===1||i===3)b.wing.draw(compose(m,.34*d,1.09,0,0,.073*d,d*sin(animation*1.88)*.545,d,1,1),tint);
    const raise=wind*(.58-.44*wind);
    b.fist.draw(compose(m,.503*d,.72+.114*sin(animation+d)+raise,.204+wind*.454,raise,0,d*.19),tint)
   }
  }else{
   const beat=sin(animation*.813);
   let y=.719+.065*beat,z=.257,rx=.11*beat,rz=0;
   switch(i){
    case 4:
     rx=lerp(.239+.109*beat,1.57-pitch,wind);
     y+=.262*wind;z+=.273*wind;rz=-.11;
     break;
    case 5:
     y+=.126*wind;rz=-.089+.061*beat;rx=.292*wind;
     break;
    case 6:
     rz=-.178;rx+=1.42*wind;z+=.192*wind;
     if(e.guard>0){
      const guard=compose(m,-.043,.61+.028*beat,.622+.076*wind,-.102*wind,.046*beat);
      b.shield.draw(guard,tint);
      if(e.guard<e.guardMax*.5)b.crack.draw(guard)
     }
     break;
    case 7:
     b.ember.draw(compose(m,0,.649,.638,0,0,animation*.36,.913+.069*sin(animation*(warning?4:1))+.169*wind));
     break;
    case 8:
     y+=.306*wind;z+=.165*wind;rx*=1-wind;
     break;
    case 9:
     y+=.259*wind;rz=-.154+.084*beat;rx=.519*wind;
     break;
    case 10:
     y+=warning?.427*sin(PI*wind):0;rx+=wind*(warning?2.349*wind-.868:1.481);rz=-.21;
     break;
    case 11:
     y+=.148*wind;rx=.169+1.136*wind;rz=-.221+.104*beat;
     break;
    case 12:
     y+=.236*wind;rx+=1.015*wind;rz=.206*beat;
     break
   }
   // Retain the weapon's color during the red attack warning.
   b.arm.draw(compose(m,0,y,z,rx,0,rz),warning&&e.flash<=.01?noTint:tint);
   if(b.wing){
    const sweep=(charged?.32:.222)*sin(animation*(charged?1.08:.762))+.228*wind;
    for(let d of sides)b.wing.draw(compose(m,.34*d,1.015,-.054,0,.091*d,d*sweep,d,1,1),tint)
   }
   if(b.halo)b.halo.draw(compose(m,0,1.345,-.489,0,0,animation*.082))
  }
  if(e.elite&&!e.boss){
   if(!crest)crest=rank();
   crest.draw(m,tint)
  }
  if(charged){
   if(!corona)corona=halo(0xff842d,16,1.217);
   corona.draw(compose(m,0,1.357,-.693,0,0,-animation*.188))
  }
 }
 return [prepare,render]
})();
function setupProps(){
 crates.length=0;for(let [x,z,t] of [[-3.9,3,0],[-5.2,3,0],[4.7,5.6,1],[8.7,-4,0],[10,-4,0],[-8.8,-4,1],[3.55,-12.9,0],[4.91,-12.9,0],[-4.9,-12,1],[10,11,0],[-10,13.9,1],[-3.64,13,0],[3.46,14,0],[2.86,-2.65,1],[-9,7,0],[10,-9,1]]){
 let s=t?.535:.675;crates.push({x,z,w:s,d:s,h:1.32,hp:t?39:55,type:t?'keg':'box'})
 }}


// Range furniture. The wall and the two sets of rails each use one static
// buffer made on first use. Local +Z faces the firing line.
const drawRangeProps=(()=>{
 const mount=M(),cream=0xffecbd,teal=0x59f5da,oxblood=0x98162e,ink=0x211b31;
 let wall,rails=[],holes,vertices,lastMark,lastX,lastY,lastShot,lastCount,lastDistance;
 function panel(m,x,y,w,h,color,z=0){
  const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5;
  m.quad([l,b,z],[r,b,z],[r,t,z],[l,t,z],color,1)
 }
 function makeWall(){
  const m=new Mesh(),center=1.58,metal=0x46394e;
  // A brass-bound survey board, flush with the collision plane.
  // The backing and ink are drawn in print order on the front plane.
  panel(m,0,2.25,6,4.5,metal);
  panel(m,0,2.25,5.94,4.44,ink);
  panel(m,0,2.25,5.65,4.20,0xe5c69c);
  for(let s of [-1,1]){
   const x=2.878*s;
   m.bevel(x,2.25,-.025,.19,4.46,.09,brass,.055,2);
   panel(m,x,2.25,.113,4.23,ink,.021);
   for(let y of [.27,.57,3.93,4.23])star(m,x,y,.024,.047,cream);
   panel(m,x,2.25,.024,3.09,0xdb9551,.023);
   m.bevel(2.4*s,.08,-.05,.87,.16,.77,metal,.045,2);
   m.bevel(2.4*s,.087,.33,.54,.055,.022,brass,.016,2);
   for(let y of [.082,4.418]){
    panel(m,1.53*s,y,2.42,.024,gold);
    star(m,.185*s,y,.001,.043,gold)
   }
  }
  // Quarter-metre squares, heavier half-metre lines, and 5 cm subdivisions
  // on each axis. The zero line passes through the standing eye position.
  for(let i=-11;i<=11;i++){
   const pos=i*.25,width=i%2?.013:.024,c=i%2?0xc5a586:0xb28970;
   panel(m,pos,2.25,width,4.2,c);
   if(i>=-5)panel(m,0,center+pos,5.65,width,c)
  }
  panel(m,0,center,5.65,.032,metal);
  panel(m,0,2.25,.032,4.2,metal);
  for(let i=-55;i<=55;i++){
   if(abs(i)<8)continue;
   const major=i%5===0,l=major?.162:.061,c=major?ink:0x805945;
   panel(m,i*.05,center,major?.021:.008,l,c);
   if(i>=-27)panel(m,0,center+i*.05,l,major?.021:.008,c)
  }
  for(let s of [-1,1]){
   for(let j=-1;j<=2;j++){
    const y=center+j,x=2.625*s;
    panel(m,x,y,.248,.269,ink);
    const c=j===0?gold:cream;
    if(!j){star(m,x,y,0,.087,c);continue}
    panel(m,x,y-.05,.026,.077,c);
    if(j===2){
     for(let d of [-1,0,1])panel(m,x+.039,y+.075*d,.103,.025,c);
     panel(m,x+.078,y+.05,.026,.077,c)
    }else panel(m,x,y+.038,.026,.103,c);
    if(j<0)panel(m,x-.06,y,.057,.025,c)
   }
   for(let j=1;j<=2;j++){
    const x=s*j;
    panel(m,x,4.22,.11,.26,ink);
    panel(m,x,.255,.11,.21,ink)
   }
  }
  // Engraved sight rings surround a matte, high-contrast bull.
  function band(r,inner,color){
   const pts=circle(64),at=(i,t)=>[pts[i%64][0]*t,center+pts[i%64][1]*t,0];
   for(let i=0;i<64;i++){
    if(inner)m.quad(at(i,r),at(i+1,r),at(i+1,inner),at(i,inner),color,1);
    else m.tri([0,center,0],at(i,r),at(i+1,r),color,1)
   }
  }
  band(1.01,.99,0xa17152);
  band(.762,.738,0x956146);
  band(.519,.481,ink);
  band(.39,0,ink);
  band(.278,.258,cream);
  band(.183,0,0xec452e);
  band(.077,0,cream);
  for(let s of [-1,1]){
   panel(m,s*.39,center,.16,.043,oxblood);
   panel(m,0,center+s*.39,.043,.16,oxblood)
  }
  return m.bake()
 }
 function makeRails(moving){
  const m=new Mesh(),half=moving?1.76:.86;
  for(let x of [-3.8,0,3.8]){
   m.bevel(x,.061,0,half*2,.116,.76,ink,.043,2);
   m.box(x,.117,.263,half*2,.04,.074,brass,2);
   m.box(x,.117,-.263,half*2,.04,.074,brass,2);
   panel(m,x,.071,half*2-.22,.024,0xb4733d,.381);
   for(let s of [-1,1]){
    const a=x+s*(half-.086);
    m.bevel(a,.154,0,.169,.31,.84,steel,.039,2);
    m.box(a,.268,.018,.155,.046,.849,brass,2);
    panel(m,a,.156,.076,.123,moving?teal:gold,.421);
    if(moving){
     for(let j=0;j<2;j++){
      const p=a-s*(.18+.16*j);
      m.tri([p,.031,.384],[p+.108*s,.072,.384],[p,.116,.384],teal,1)
     }
    }
   }
   star(m,x,.075,.385,.066,cream)
  }
  return m.bake()
 }
 // A single depth-writing decal batch. Only an impact changes the pattern.
 // Each mark takes at most two octagons and a short connector.
 let write=0;
 function vertex(x,y,c){
  const b=vertices;
  b[write++]=clamp(x,-3,3);b[write++]=clamp(y,0,4.5);b[write++]=0;
  b[write++]=0;b[write++]=0;b[write++]=1;
  b[write++]=c[0];b[write++]=c[1];b[write++]=c[2];b[write++]=1
 }
 function spot(x,y,r,c){
  const pts=circle(8);
  for(let i=1;i<7;i++){
   vertex(x+r,y,c);vertex(x+r*pts[i][0],y+r*pts[i][1],c);
   vertex(x+r*pts[i+1][0],y+r*pts[i+1][1],c)
  }
 }
 function stamp(lane,marks){
  if(!holes){
   holes=new Mesh();holes.buf=gl.createBuffer();
   vertices=new Float32Array(160*42*10)
  }
  write=0;
  const end=marks.length-1,latest=marks[end].shot,first=marks[0].shot;
  const edge=col(0x100f1a),link=col(0xb52732),start=col(teal),hot=col(0xff923d),now=col(0xfffbc9);
  const radius=.024+.0024*lane.distance;
  let prev=null;
  for(let i=0;i<=end;i++){
   const p=marks[i],x=p.x,y=p.y;
   if(p.main){
    if(prev&&p.shot===prev.shot+1){
     const dx=x-prev.x,dy=y-prev.y,d=sqrt(dx*dx+dy*dy);
     if(d>radius&&d<.98){
      const k=.31*radius/d,u=-dy*k,v=dx*k;
      vertex(prev.x+u,prev.y+v,link);vertex(prev.x-u,prev.y-v,link);vertex(x-u,y-v,link);
      vertex(prev.x+u,prev.y+v,link);vertex(x-u,y-v,link);vertex(x+u,y+v,link)
     }
    }
    prev=p
   }
  }
  for(let i=0;i<=end;i++){
   const p=marks[i],x=p.x,y=p.y;
   const r=radius*(p.main?(p.shot===latest?1.19:1):.69);
   const color=p.shot===latest?now:p.shot===first?start:hot;
   spot(x,y,r,edge);spot(x,y,.62*r,color)
  }
  holes.len=write/10;
  gl.bindBuffer(gl.ARRAY_BUFFER,holes.buf);
  gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,write),gl.DYNAMIC_DRAW)
 }
 return function drawRangeProps(){
  rangeCourt.draw();
  const lane=rangeLane;
  mount[14]=11.4-lane.distance;
  if(!lane.wall){
   const i=lane.motion?1:0;
   if(!rails[i])rails[i]=makeRails(i);
   rails[i].draw(mount);return
  }
  if(!wall)wall=makeWall();
  const marks=lane.marks,n=marks.length,tail=marks[n-1];
  if(!tail){lastCount=0;lastMark=null}
  else if(n!==lastCount||tail!==lastMark||lastShot!==tail.shot||tail.x!==lastX||tail.y!==lastY||lastDistance!==lane.distance){
   stamp(lane,marks);
   lastCount=n;lastMark=tail;lastShot=tail.shot;lastX=tail.x;lastY=tail.y;lastDistance=lane.distance
  }
  // The firing line is locked and clear. Print in order so fine marks
  // never fight for depth at 25 m, while still occluding scenery behind.
  gl.depthFunc(gl.ALWAYS);
  wall.draw(mount);
  if(tail)holes.draw(mount);
  gl.depthFunc(gl.LEQUAL)
 }
})();

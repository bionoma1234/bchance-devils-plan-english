// A single baked courtyard, with separate meshes for anything that can move or break.
const stone=0x6e536b,slate=0x47374e,roof=0x261a32,trim=0xa27a82,lava=0xff792b;
let mapMesh,crateMesh,kegMesh,holeMesh,chunkMesh,brassMesh,shellMesh,boltMesh,shadowMesh,fireMesh,lootMesh,heartMesh,ringMesh,bellMesh;
const walls=[],lamps=[],enemies=[],ruins=[],lights=[],crates=[],mobs=[],power=[],scars=[];
function solid(x,z,w,d,h,type='stone'){let b={x,z,w:w*.5,d:d*.5,h,type};walls.push(b);return b}
function mapBuild(){
 let seed=91;function roll(){seed=seed*16807%2147483647;return seed/2147483647}
 const R=(a,b)=>a+roll()*(b-a),m=mapMesh=new Mesh();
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
 for(let z of [-6,7.8]){let x=d*(z>0?9.77:4.16);solid(x,z,3,1.14,1.22);
 m.box(x,.57,z,2.9,1.14,1.05,slate).box(x,1.144,z,3.06,.18,1.22,trim);
 for(let j=-1;j<=1;j++)m.box(x+j*.95,.62,z,.897,.78,1.11,stone)}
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
 // Warm pools and cool ambient occlusion are baked once into the static vertices.
 for(let j=0;j<m.data.length;j+=10){
 let a=m.data;if(a[j+9]||a[j+1]>7)continue;
 let x=a[j],y=a[j+1],z=a[j+2],b=0;
 for(let l of lamps){let q=(l[0]-x)**2+(l[1]+.32-y)**2+(l[2]-z)**2;if(q<21)b+=.82*l[3]/(1+q*.55)}
 a[j+6]+=b;a[j+7]+=b*.34;a[j+8]+=b*.05;
 }
 m.bake();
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
function setupProps(){
 crates.length=0;for(let [x,z,t] of [[-3.9,3,0],[-5.2,3,0],[4.7,5.6,1],[8.7,-4,0],[10,-4,0],[-8.8,-4,1],[3.55,-12.9,0],[4.91,-12.9,0],[-4.9,-12,1],[10,11,0],[-10,13.9,1],[-3.64,13,0],[3.46,14,0],[2.86,-2.65,1],[-9,7,0],[10,-9,1]]){
 let s=t?.535:.675;crates.push({x,z,w:s,d:s,h:1.32,hp:t?39:55,type:t?'keg':'box'})
 }}


// Mechanisms are separate rigid meshes. Each pose is evaluated against the same
// magazine, shot clock and reload clock used for combat.
const guns=[
 ['Vesper','Drum rifle','The first shots climb straight. Hold fire and the drum pulls right, then left.',18,126,26,460,1.75,.014,.062,0xbf2737,'auto'],
 ['Wayward','Slide pistol','A quick draw and a short kick to the right. Let the slide settle between taps.',10,100,43,310,1.08,.009,.085,0x47ad9e,'semi'],
 ['Hymnal','Strip rifle','Heavy rounds pierce a line of enemies. The scope lifts almost straight up.',6,60,95,128,1.68,.003,.108,0x466999,'pierce'],
 ['Thorn','Repeating bow','A quiet bow with a soft sideways flick. Bolts pierce foes and pin into stone.',7,63,74,172,1.52,.007,.071,0xe7d6ad,'bolt'],
 ['Switchback','Shuttle SMG','Fast to shoulder. The first rounds pull left, then sweep right in sustained fire.',24,168,15,900,1.6,.028,.037,0xe48a39,'auto'],
 ['Molar','Lever rifle','Explosive slugs kick up and left. The sight settles as the lever cycles.',5,45,65,112,1.88,.006,.127,0xea897b,'blast'],
 ['Triptych','Triple scattergun','Six pellets per shot. The three chambers kick left, right, then straight up.',3,39,19,195,1.62,.082,.124,0x875083,'scatter'],
 ['Vigil','Burst carbine','Short, tight bursts climb right, then nudge left on the third round.',21,147,24,760,1.48,.012,.045,0x57715e,'burst'],
 ['Dynamo','Arc cannon','The beam drifts in a small oval as it chains between nearby enemies.',36,216,15,660,1.95,.009,.026,0x32868a,'arc'],
 ['Last Rites','Double barrel','Ten pellets per blast. The first barrel kicks right, the second kicks left.',2,36,21,150,1.43,.12,.168,0xae5331,'scatter']
].map(([name,kind,desc,cap,stock,dmg,rpm,reload,spread,kick,color,mode],id)=>({name,kind,desc,cap,stock,dmg,rpm,reload,spread,kick,color,mode,id,pellets:id===9?10:id===6?6:1}));
// Per-weapon handling. Timing in seconds, sight field of view as a fraction
// of base FOV, recoil in milliradians [right, up] before shouldering.
// One sequence is shared by all instances. Only the shot index is per gun.
function handling(raise,draw,strafe,fov,settle,reset,brace,path){
 const attack=settle*13;
 const peak=Math.log(attack/settle)/(attack-settle);
 const gain=.001/(Math.exp(-settle*peak)-Math.exp(-attack*peak));
 return {raise:3.89/raise,draw,strafe,fov,settle,attack,reset,brace,path,gain}
}
const handlingTable=[
 // Vesper starts straight, pulls right, then sweeps back left.
 handling(.075,.339,.59,.71,5.25,.34,.63,[
  [.6,10],[1.2,12],[2.5,14],[4,15],[6,16],[7,15],[6,14],[3,13],[0,13],
  [-4,14],[-6,14],[-8,13],[-7,13],[-4,12],[-2,13],[3,14],[5,13],[4,12]]),
 // Wayward snaps up and to the right with a quick return.
 handling(.055,.258,.79,.765,11.4,.35,.69,[
  [3.2,17],[4.6,19],[2.2,18],[-2.5,18],[-3,17],[2,17]]),
 // Hymnal has a long, almost straight lift and deep magnification.
 handling(.106,.398,.42,.54,7.15,.68,.56,[
  [-1.2,29],[1.5,32],[-.8,30],[-1.8,31],[1,30],[.5,29]]),
 // Thorn releases with a soft sideways flick.
 handling(.083,.35,.665,.69,9.85,.51,.71,[
  [-2.8,6],[2.1,5],[-2.5,6.5],[2.8,5.5]]),
 // Switchback reverses direction in runs of four to six shots.
 handling(.061,.281,.75,.74,6.6,.244,.71,[
  [-.6,6],[-2,7],[-3.5,7.5],[-5,8],[-6,9],[-3.5,9],[2,8],[4,8],
  [6,8.5],[7,9],[5.5,8],[3,8],[-2,7],[-5,8],[-6,8],[-5,7.5],
  [-2,8],[4,9],[6,8],[5,8],[2,7],[-2,7],[-5,7.5],[-4,8]]),
 // Molar rolls left as the lever opens.
 handling(.092,.388,.49,.66,6.54,.795,.72,[
  [-7.5,31],[-9,34],[-6,33],[-8.5,34],[-6,32]]),
 // The three Triptych chambers kick left, right, then up.
 handling(.074,.323,.625,.78,7.4,.63,.75,[[-8,23],[8,24],[0,29]]),
 // Vigil forms a compact three-point group and resets between bursts.
 handling(.070,.316,.61,.68,8.3,.19,.62,[[1.6,10],[2.6,11],[-3.8,13]]),
 // Dynamo traces a shallow oval while the cells alternate.
 handling(.080,.367,.52,.725,8.85,.27,.57,[
  [1.3,3],[2.7,3.5],[2.4,4],[.8,5],[-1.6,5.5],[-2.8,5],[-2.5,4],[-.7,3.5]]),
 // Last Rites recoils away from the barrel that fired.
 handling(.088,.375,.56,.80,5.9,.78,.76,[[11,39],[-12,43]])
];
for(let g of guns)g.handle=handlingTable[g.id];
// Fixed, evenly spaced pellet groups turn with each chamber. The center
// pellet always lands on the reticle. Build the rings once at startup.
for(let g of guns)if(g.pellets>1){
 g.groups=Array.from({length:g.cap},(_,step)=>{
  let rays=[[0,0]];
  function ring(n,r,angle){
   for(let j=0;j<n;j++){
    let t=angle+j*T/n+step*1.21;rays.push([r*cos(t),r*sin(t)])
   }
  }
  if(g.pellets===6)ring(5,.73,-PI/2);
  else{ring(3,.39,0);ring(6,.87,PI/6)}
  return rays
 })
}
// Weapon-space poses. Each row specifies the service pose, sprint carry,
// shoulder arc and draw path. Distances are metres and angles radians.
// All motion follows the live action clocks, even after a handling upgrade.
function motion(load,run,aim,swap){return {load,run,aim,swap}}
const weaponMotion=[
 // Vesper: roll the drum out, carry it low and swing it up from the right.
 motion([.183,-.168,-.895,.316,.423,-.47],[.27,-.36,-.774,-.116,.62,-.36],[.033,.024,.078],[.22,-.23,.34,-.42]),
 // Wayward: bring the grip to eye level and punch out of a close holster.
 motion([.146,-.067,-.763,.282,.375,-.79],[.329,-.273,-.739,.348,.055,-.34],[.018,-.026,-.091],[.31,.08,-.09,.31]),
 // Hymnal: keep the long optic away from the face while working the strip.
 motion([.222,-.207,-.963,.355,.282,-.357],[.329,-.369,-.84,-.143,.483,-.192],[.045,.036,.119],[.16,-.38,.25,-.28]),
 // Thorn: tilt the limbs outboard to clear the cord.
 motion([.157,-.225,-.96,.14,.293,.384],[.263,-.354,-.85,-.07,.336,.423],[-.027,.022,-.127],[-.084,.396,.32,.41]),
 // Switchback: cross the body on the way in and slap the side feed home.
 motion([.243,-.173,-.789,.288,.463,-.714],[.196,-.323,-.737,-.193,.687,-.485],[-.023,.017,-.085],[.12,-.46,.52,-.52]),
 // Molar: tip the gate toward the support hand.
 motion([.199,-.234,-.954,.183,.483,.532],[.285,-.362,-.816,-.184,.534,.211],[.036,.041,.14],[.208,.31,.37,.18]),
 // Triptych: turn out the triangular breech, then snap the hinge shut.
 motion([.103,-.205,-.928,.235,.272,-.295],[.188,-.321,-.795,-.179,.708,-.204],[-.039,.032,-.115],[.11,-.4,.496,-.29]),
 // Vigil: roll the magwell left into a clean, straight insert.
 motion([.189,-.096,-.897,.266,.458,-.892],[.274,-.334,-.805,-.098,.63,-.138],[.019,.016,.049],[.198,-.19,.21,-.18]),
 // Dynamo: expose the cells and rotate the latch.
 motion([.205,-.21,-.873,.117,.415,.774],[.33,-.358,-.825,-.139,.513,.224],[.038,.027,.146],[.248,.329,.32,.397]),
 // Last Rites: open the barrels almost flat in the supporting palm.
 motion([.073,-.205,-.933,.232,.156,.167],[.287,-.384,-.811,-.11,.722,-.258],[.027,.046,-.135],[.18,-.54,.534,-.358])
];
// Smooth attack followed by a separate recovery, with no state to reset.
function motionPulse(t,a,b,c){return span(t,a,b)*(1-span(t,b,c))}
const runes=[['Ember','Ignites targets for extra damage over time.'],['Frost','Slows movement and attacks for 2 seconds.'],['Siphon','Recover 4 health per kill.']];
const dark=0x241827,coal=0x130f1c,steel=0x564659,gold=0xf4a143,light=0xffdf84,brass=0xb26638,wood=0x6d2930,glove=0x432638,silk=0xb71831;
let models=[],hands={},shellModel,bowCord,armMesh;
function star(mesh,x,y,z,s,v=light){
 let a=[x,y+s,z],b=[x+s*.58,y,z],c=[x,y-s,z],d=[x-s*.58,y,z];
 mesh.quad(a,b,c,d,v,1);mesh.quad([x,y+s*.46,z+.001],[x+s*1.03,y,z+.001],[x,y-s*.46,z+.001],[x-s*1.03,y,z+.001],v,1)
}
function makeGuns(){

 shellModel=new Mesh().tube([0,0,-.182],[0,0,-.022],.04,0xc9382b,12).tube([0,0,-.025],[0,0,0],.041,gold,12,.041,2)
  .tube([0,0,-.01],[0,0,.004],.046,light,12,.046,1).tube([0,0,.004],[0,0,.009],.016,brass,8).bake();
 bowCord=new Mesh().tube([0,0,-.5],[0,0,.5],1,coal,5).bake();
 for(let d of [-1,1]){
 let h=new Mesh().round(0,0,0,.08,.088,.11,glove,0,9);
 h.bevel(0,.005,.035,.146,.145,.113,0x3a2032,.034);
 for(let j=0;j<4;j++){
 let z=-.078+j*.044;
 h.tube([-.046*d,.018,z],[-.055*d,.082-j*.006,z+.004],.027,dark,7,.026).tube([-.055*d,.08-j*.006,z],[.012*d,.088-j*.005,z],.026,glove,7,.021);
 h.tube([-.065*d,.044,z],[-.068*d,.061,z],.024,j===1?brass:0x6b4149,7)
 }
 h.tube([.042*d,.006,.047],[.069*d,.073,.002],.037,glove,8,.032).round(.067*d,.082,-.012,.03,.035,.043,0x583243);
 hands[d]=h.bake()}
 armMesh=new Mesh().tube([0,0,-.5],[0,0,.5],.074,0x3c2030,10,.134);
 for(let [z,r,c] of [[-.31,.091,coal],[-.27,.094,gold],[-.18,.101,dark],[-.11,.106,brass],[-.05,.11,silk],[.11,.126,0x92192d],[.19,.13,0xca2134],[.28,.143,0xac152c],[.38,.15,0xd72d39],[.48,.157,0x941327]])armMesh.tube([0,0,z-.048],[0,0,z+.042],r,c,10,r*1.065);
 armMesh.bake();
 for(let g of guns)models.push(buildGun(g))
}
function buildGun(g){
 let i=g.id,c=g.color,body=new Mesh(),front=new Mesh(),mag=new Mesh(),mech=new Mesh(),feed=[],extra=new Mesh();
 let length=[1.04,.54,1.19,.88,.75,1.08,.75,1.1,.9,.98][i],shot=i===6||i===9,small=i===1||i===4,bow=i===3;
 let back=small?.086:.2,fore=small?-.31:-.47;
 let tube=(obj,x,y,z,to,r,v,r2=r,n=12,e=0)=>obj.tube([x,y,z],[x,y,to],r,v,n,r2,e);
 let plate=(obj,z,w,h,d,v,y=0)=>obj.bevel(0,y,z,w,h,d,v,.022,v===gold?2:0);
 let peg=(m,x,y,z,r,v)=>m.tube([x,y,z],[x+Math.sign(x)*.008,y,z],r,v,10,r,2);
 
 // Wraparound grips and forged stocks
 body.bevel(0,-.065,0,.132,.09,.31,dark);
 body.box(0,-.177,.035,.098,.242,.117,wood,0,-.22);
 for(let j=0;j<5;j++)body.box(0,-.109-j*.036,.02+j*.008,.105,.014,.123,j===4?gold:dark,0,-.22);
 body.tube([0,-.093,-.22],[0,-.185,-.162],.014,brass,6).tube([0,-.185,-.162],[0,-.185,0],.014,gold,6).tube([0,-.092,-.107],[0,-.15,-.131],.012,gold,6);
 if(!small){
 tube(body,0,-.028,.12,.32,.08,dark,.058);tube(body,0,-.028,.213,.25,.083,gold,.078);
 body.bevel(0,-.054,.373,.114,.142,.265,wood,.021).bevel(0,-.075,.517,.129,.202,.035,dark,.023);
 for(let z of [.345,.413,.454])plate(body,z,.12,.151,.011,z===.413?gold:brass,-.054)
 }
 plate(body,shot?.094:(back+fore)/2,.167,.166,shot?.222:back-fore,c,-.005);
 if(!shot){
 plate(body,fore+.025,.177,.17,.045,dark);plate(body,back-.035,.179,.17,.032,brass);
 plate(body,back-.039,.181,.174,.01,light);
 plate(body,back+.005,.15,.14,.014,dark);
 star(body,0,-.018,back+.015,.038);
 for(let x of [-1,1]){
 for(let k=0;k<4;k++)body.box(x*.085,-.01,fore+.084+k*.046,.012,.067,.021,coal,0,-.29);
 for(let z of [back-.093,fore+.077])peg(body,x*.086,-.035,z,.013,gold);
 body.box(x*.081,.041,(fore+back)/2,.009,.009,back-fore-.04,gold,2);
 }
 for(let z of [fore+.03,fore+.059])plate(body,z,.177,.18,.013,gold)
 // Sight, bright inlaid line, fluted fore-end and barrel
 plate(body,fore/2,.038,.008,-fore*.85,brass,.079);
 if(i!==1&&i!==5&&i!==8)for(let x of [-1,1]){
 body.bevel(x*.042,.099,.037,.025,.051,.054,dark,.008);tube(body,x*.042,.107,.064,.068,.006,light,.006,8,1)}
 tube(front,0,.004,fore,-length,.058,dark,.04,14);
 if(!small&&!bow){
 tube(front,0,-.002,fore,-length+.24,.084,i===5?c:wood,.071,10);
 for(let n=0;n<7;n++){let z=fore-.026*n;tube(front,0,0,z,z-.012,.087-n*.001,n%3===0?brass:dark)}
 }
 if(!bow){
 let muzzle=i===0?.112:i===8?.086:.068;
 tube(front,0,.004,-length+.215,-length+.02,.059,i===8?c:steel,muzzle,12,2);
 for(let [z,r,color] of [[.207,.07,gold],[.162,.072,coal],[.053,muzzle*.98,brass],[.04,muzzle,light],[.024,muzzle*1.02,gold]])tube(front,0,.004,-length+z,-length+z-.018,r,color);
 for(let j=0;j<8;j++){let a=j*PI/4;
 front.tube([.059*cos(a),.004+.059*sin(a),-length+.148],[(muzzle-.004)*cos(a),.004+(muzzle-.004)*sin(a),-length+.065],.013,i===8?0x71ffe7:coal,6,.014,i===8?1:0)}
 tube(front,0,.004,-length+.01,-length,.8*muzzle,coal);
 front.box(0,.079,-length+.19,.024,.064,.022,dark).box(0,.11,-length+.19,.021,.015,.024,light,1)
 }}
 let origin=[0,0,0],aux=[0,0,0],grip=[-.069,-.113,fore],handTarget=[-.08,-.17,-.2];
 function socket(x,y,z,s=1,obj=mag){tube(obj,x,y,z-.005,z,.032*s,coal,.032*s,10,1);feed.push([x,y,z+.003,s])}
 if(i===0){
 origin=[-.105,-.048,-.215];handTarget=[-.31,-.125,-.19];
 tube(mag,0,0,-.101,.061,.238,coal,.238,24);tube(mag,0,0,.06,.078,.234,brass,.234,36,2);tube(mag,0,0,.078,.087,.217,dark,.217,36);
 tube(mag,0,0,.087,.094,.142,gold,.142,24,2);tube(mag,0,0,.094,.099,.127,wood,.127,24);tube(mag,0,0,.099,.108,.077,dark,.077,12);
 for(let n=0;n<18;n++){let a=T*n/18,x=cos(a),y=sin(a);socket(x*.182,y*.182,.09,.99);
 tube(mag,x*.233,y*.233,-.08,.058,.013,n%3===0?gold:steel,.013,6);
 if(n%3===0)mag.tube([0,0,.107],[x*.117,y*.117,.104],.011,brass,5,.005)}
 tube(mag,0,0,.108,.128,.044,gold,.035,8,2);star(mag,0,0,.13,.027);
 body.bevel(0,.003,-.043,.177,.16,.15,c,.023);plate(body,-.014,.182,.171,.012,gold);
 for(let k=0;k<3;k++)body.box(0,.082,.086+.025*k,.066-.014*k,.004,.009,gold,2);
 mech.box(0,0,0,.044,.044,.148,steel);aux=[0,.071,-.088];grip=[-.064,-.124,-.542]
 }else if(i===1){
 origin=[0,-.274,.064];mag.bevel(0,0,0,.11,.18,.135,steel).bevel(0,-.045,.005,.123,.075,.145,c);
 plate(mag,.006,.125,.016,.145,gold,-.045);
 mech.bevel(0,0,0,.186,.117,.433,c);aux=[0,.063,-.113];plate(mech,.217,.166,.105,.018,dark);
 for(let n=0;n<6;n++)plate(mech,.04+n*.022,.19,.108,.012,n===5?gold:0x256460);
 for(let x of [-1,1])mech.box(x*.052,.066,.16,.024,.042,.041,gold,2);
 handTarget=[-.06,-.28,.041];grip=[-.065,-.139,-.048];star(mech,0,-.003,.228,.04)
 }else if(i===2||i===3||i===4){
 let count=i===4?12:g.cap,space=i===4?.047:.072,w=count*space+.036;
 origin=[0,i===3?.017:.018,i===4?-.102:-.241];let h=i===4?.13:.092;
 mag.bevel(0,0,0,w,h,.124,i===2?0xd6c5ab:steel,.012);
 for(let s of [-1,1])mag.box(s*(w*.5-.012),0,0,.022,h+.01,.134,gold,2);
 for(let k=0;k<count;k++){
 let x=(k-(count-1)/2)*space;
 for(let y of i===4?[.028,-.028]:[0])socket(x,y,.064,i===4?.72:1);
 mag.box(x,h*.5,.004,.021,.008,.083,coal)
 }
 handTarget=[-.255,.015,-.21];aux=[-.09,.045,-.073];mech.bevel(-.048,0,0,.119,.041,.05,gold,.012);
 if(bow){
 for(let d of [-1,1]){
 let a=[0,.02,-.683],b=[d*.34,.047,-.59],p=[d*.568,.068,-.378];
 front.tube(a,b,.057,c,7,.044).tube(b,p,.044,wood,7,.02);
 for(let j=0;j<3;j++)front.tube(mix(b,p,j*.28),mix(b,p,j*.28+.08),.046-j*.006,gold,8,.044-j*.006);
 tube(front,p[0],p[1],p[2],p[2]+.024,.036,light)}
 tube(front,0,.043,-.5,-.821,.066,brass,.034);
 extra.tube([0,0,.05],[0,0,-.7],.011,light,6).tube([0,0,-.698],[0,0,-.791],.034,gold,5,.002)
 }
 }else if(i===5){
 origin=[0,.095,-.16];aux=[0,.035,.065];
 mag.bevel(0,-.028,0,.139,.07,.325,steel);
 for(let k=0;k<5;k++)mag.tube([-.062,.005,k*.059-.118],[.062,.005,k*.059-.118],.027,coal,8,.027,2);
 extra.tube([-.058,.006,0],[.058,.006,0],.028,light,9,.028,1);
 for(let d of [-1,1]){
 mech.tube([d*.09,0,0],[d*.09,.06,-.24],.021,0xf9d6a0,7);
 for(let k=0;k<7;k++){let a=T*k/7;mech.tube([d*.08,.053*cos(a),.053*sin(a)],[d*.104,.053*cos(a),.053*sin(a)],.017,brass,5)}
 mech.tube([d*.075,0,0],[d*.11,0,0],.057,gold,12,.043,2)}
 handTarget=[-.064,.166,-.17]
 }else if(shot){
 origin=[0,-.071,-.115];aux=origin;
 let pts=i===6?[[-.059,.049],[.059,.049],[0,.151]]:[[-.059,.087],[.059,.087]];
 for(let [x,y] of pts){
 tube(front,x,y,.098,.115-length,.06,steel,.049,14,2);
 tube(front,x,y,.075,.103,.063,dark);tube(front,x,y,.034,.066,.061,brass);
 for(let z of [-.29,-length+.18,-length+.144])tube(front,x,y,z,z-.015,.055,gold);
 tube(front,x,y,.118-length,.109-length,.04,coal);socket(x,y,.106,1.57,front)}
 front.bevel(0,-.029,-.3,.178,.094,.35,wood);
 for(let j=0;j<7;j++)front.box(0,-.038,-.404+j*.033,.184,.084,.014,brass);
 front.box(0,.092,-length+.208,.027,.115,.035,light);
 plate(body,.084,.259,.209,.18,c,.009);plate(body,.173,.248,.2,.023,brass,.009);
 plate(body,.186,.233,.182,.014,dark,.009);star(body,0,.009,.197,.065);
 mech.bevel(0,.168,.116,.163,.066,.115,dark);
 handTarget=[-.053,.09,.08];grip=[-.072,-.139,-.432]
 }else if(i===7){
 origin=[0,-.153,-.205];mag.box(0,-.068,.016,.125,.293,.16,steel,0,-.21);
 for(let k=0;k<5;k++)mag.box(0,-.036-k*.036,.005+k*.008,.129,.018,.166,k===4?gold:dark,0,-.21);
 plate(body,-.044,.069,.031,.321,dark,.175);for(let z of [-.176,.06])body.box(0,.123,z,.063,.097,.048,dark,0,.17);
 aux=[-.094,.037,-.064];mech.box(0,-.026,0,.02,.067,.167,gold);
 handTarget=[-.076,-.227,-.19]
 }else if(i===8){
 origin=[-.088,.047,-.118];aux=[-.047,.076,.042];
 plate(body,-.16,.186,.264,.25,c,-.062);
 for(let d of [-1,1]){
 tube(mag,d*.042,0,-.18,.097,.041,dark);
 tube(mag,d*.042,0,.088,.11,.036,0x418984,.036,10,1);
 tube(mag,d*.042,0,.11,.12,.023,0x3caaae);
 for(let j=0;j<7;j++)tube(mag,d*.042,0,j*.035-.149,j*.035-.14,.042,j%3===0?gold:0x31737a,.042,10,1)}
 for(let d of [-1,1])tube(extra,d*.042,0,0,.016,.043,0x73ffde,.043,10,1);
 mech.bevel(-.039,0,-.05,.186,.04,.318,steel);
 handTarget=[-.14,.088,-.117];body.bevel(0,.121,-.309,.145,.124,.027,dark,.03).bevel(0,.125,-.291,.105,.085,.012,0x378987,.032);star(body,0,.12,-.283,.036)
 }
 // Sight height is shared with the view model. The camera looks straight
 // through the physical aperture at full aim, including on narrow screens.
 const sight=[.271,.159,.218,.159,.155,.182,.184,.265,.263,.179][i];
 if(i===0||i===2||i===7||i===8){
  let z=i===8?-.18:i===7?-.044:.038,base=i===7?.183:i===8?.146:.075;
  let r=i===2?.084:i===8?.091:.075,depth=i===2?.165:.048;
  let mount=i===0?.055:i===2?.036:z;
  // Open bore. The inner bevel and brass lip share the existing body draw.
  body.bevel(0,(base+sight-r)/2,mount,.075,sight-r-base+.014,depth+.015,dark,.009);
  body.box(0,sight-r-.011,mount,.089,.012,depth+.024,brass);
  let n=i===2?24:i===8?8:16;
  function rim(k,radius,atZ){
   let a=(k+.5)*T/n;return [sin(a)*radius,sight+cos(a)*radius,atZ]
  }
  for(let k=0;k<n;k++){
   let b=z+depth*.5,f=z-depth*.5;
   let a=rim(k,r,b),u=rim(k+1,r,b),o=rim(k,r+.012,b),v=rim(k+1,r+.012,b);
   body.quad(a,u,v,o,dark);
   body.quad(a,rim(k,r,f),rim(k+1,r,f),u,coal);
   body.quad(o,v,rim(k+1,r+.012,f),rim(k,r+.012,f),k%4?steel:brass);
   body.quad(rim(k,r,f),rim(k,r+.012,f),rim(k+1,r+.012,f),rim(k+1,r,f),steel);
   body.quad(rim(k,r+.009,b+.001),rim(k+1,r+.009,b+.001),rim(k+1,r+.012,b+.001),rim(k,r+.012,b+.001),gold,2)
  }
  for(let d of [-1,1]){
   body.box(d*(r+.009),sight,z,.017,.02,depth+.009,dark);
   body.box(d*(r+.004),sight,z+depth*.5+.005,.012,.004,.004,i===8?0x92ffff:light,1)
  }
 }else{
  // A high-contrast foresight sits just below the point of impact.
  let z=-length+(bow?.172:.198);
  let start=shot?(i===6?.113:.082):bow?.076:.095;
  let tip=sight-.026;
  front.box(0,(tip+start)*.5,z,.024,tip-start+.007,.027,coal);
  front.box(0,tip,z+.006,.016,.014,.029,light,1);
  if(shot||i===5)for(let d of [-1,1]){
   let x=.044*d,b=shot?.161:.061;
   body.bevel(x,sight-.047,b,.026,.059,.039,dark,.006);
   body.box(x,sight-.028,b+.021,.011,.009,.004,gold,1)
  }
 }
 return {rest:M(...aux),rounds:cartridgeStrip(i,feed),sight,body:body.bake(),front:front.bake(),mag:mag.bake(),mech:mech.bake(),extra:extra.bake(),origin,aux,feed,length,grip,handTarget,shot,
  mounts:fittingMounts(i,small,shot,sight)}
}
// Siege hardware. Mounts are fixed to each receiver, clear of the feed
// and independent of the barrel hinge, drum, slide and reload animation.
// Seven shared static meshes cover every combination on all ten guns.
const fittingMeshes=[];
function fittingMounts(i,small,shot,sight){
 const x=shot?1.48:small?1.08:1,sz=small?.65:shot?.87:1;
 const rear=small?.034:shot?.094:.111;
 const radius=i===2?.084:i===8?.091:.075;
 const z=[.064,-.044,.123,.088,.006,.089,.151,-.018,-.154,.151][i];
 const glass=i===0||i===2||i===7||i===8;
 // The tall optics on Vesper and Vigil have room for a high socket.
 // Clamp the cell to their riser, away from the moving drum and bolt.
 const high=i===0||i===7;
 return {
  rail:M(0,shot?.078:.057,rear,0,0,0,x,small?.82:1,sz),
  core:high?M(-.08,.148,.065,0,0,0,.84):M(-.127-(x-1)*.087,shot?-.011:-.022,rear+.009,0,0,0,small?.84:1,small?.84:1,sz),
  lens:M(0,sight,z,0,0,0,radius/.075,radius/.075,1),glass
 }
}
function forgeRail(id){
 const m=new Mesh();
 for(let side of [-1,1]){
  const x=.111*side;
  m.bevel(.091*side,0,0,.035,.048,.151,dark,.008);
  if(id===1){
   // Split brass counterweight over a steel spring.
   m.tube([x,0,-.077],[x,0,.087],.019,steel,8,.019,2);
   for(let j=0;j<5;j++){
    const z=-.045+j*.018;
    m.tube([x,0,z],[x,0,z+.009],.026,j===2?light:brass,8,.026,2)
   }
   for(let z of [-.069,.066])m.bevel(x,0,z,.068,.064,.039,gold,.015,2);
   m.tube([x,0,.085],[x,0,.091],.023,coal,8).tube([x,0,.091],[x,0,.094],.015,light,6,.015,2);
   m.box(x,0,.095,.018,.005,.002,wood)
  }else{
   // Swept vanes with an illuminated cutting edge.
   m.bevel(x,0,-.004,.042,.035,.163,0x175762,.007,2);
   for(let j=0;j<3;j++){
    const z=-.057+j*.044,h=.032+j*.009;
    m.box(x,.013,z,.039,h,.024,0x28b3a2,2,.61);
    m.box(x,.013+h*.41,z+h*.29,.041,.008,.026,0x82fff4,1,.61)
   }
   m.box(x,.001,.079,.027,.013,.005,0x82fff4,1)
  }
 }
 return m.bake()
}
function forgeLens(glass){
 const m=new Mesh(),n=glass?24:8;
 // A shallow ruby bezel sleeves the existing optic. Open sights get a
 // freestanding octagonal bridge, with the same unglazed sight line.
 const p=(k,r,z)=>[sin((k+.5)*T/n)*r,cos((k+.5)*T/n)*r,z];
 for(let k=0;k<n;k++){
  let a=p(k,.075,.014),b=p(k+1,.075,.014),c=p(k+1,.09,.014),d=p(k,.09,.014);
  m.quad(a,b,c,d,0xa11733,2);
  m.quad(a,b,p(k+1,.075,-.02),p(k,.075,-.02),coal);
  m.quad(c,d,p(k,.09,-.02),p(k+1,.09,-.02),k%3?0x75152a:gold,2);
  m.quad(p(k,.075,-.02),p(k+1,.075,-.02),p(k+1,.09,-.02),p(k,.09,-.02),dark)
 }
 for(let j=0;j<4;j++){
  const t=j*PI/2,x=sin(t),y=cos(t);
  m.box(.079*x,.079*y,.015,.008,.021,.002,light,1,0,0,-t);
  for(let d of [-1,1]){
   const a=t+.23*d;
   m.box(.079*sin(a),.079*cos(a),.015,.004,.009,.002,0xff6970,1,0,0,-a)
  }
 }
 for(let d of [-1,1]){
  if(!glass)m.tube([.07*d,-.107,-.007],[.068*d,-.042,-.007],.016,dark,6,.014);
  m.bevel(.09*d,0,-.005,.025,.039,.046,dark,.007);
  m.box(.09*d,0,.019,.016,.011,.005,0xff4e50,1)
 }
 return m.bake()
}
function forgeCore(id){
 const m=new Mesh(),c=[0,0x4384ff,0xff6b22,0x51ffbe][id],ice=[0,0xa6eeff,0xffe58d,0xd6fff1][id];
 // Recessed glowing cell in a brass socket, readable in profile and ADS.
 m.bevel(.04,0,0,.05,.071,.128,dark,.014);
 const shaft=(z,end,r,v,em=0,n=10)=>m.tube([0,0,z],[0,0,end],r,v,n,r,em);
 shaft(-.075,.059,.033,c,1,id===3?6:10);
 shaft(-.085,-.058,.047,dark);shaft(-.069,-.061,.049,gold,2);
 shaft(.052,.078,.048,brass,2);shaft(.065,.071,.05,gold,2);
 shaft(.078,.082,.041,coal);shaft(.082,.086,.033,c,1);
 shaft(.086,.088,.027,id===1?0x162253:id===2?0x76201b:0x0a5353);
 if(id===1){
  const pt=k=>[.036*cos(T*k/7),.036*sin(T*k/7),-.058+.11*k/21];
  for(let k=0;k<21;k++)m.tube(pt(k),pt(k+1),.006,k%7===0?ice:gold,5,.006,k%7===0?1:2);
  m.quad([.011,.022,.089],[-.017,-.003,.089],[.001,-.003,.089],[.007,.006,.089],ice,1);
  m.tri([.016,.004,.089],[-.006,.004,.089],[-.01,-.022,.089],ice,1)
 }else if(id===2){
  for(let k=0;k<6;k++){
   let x=.033*cos(k*T/6),y=.033*sin(k*T/6);
   m.tube([x,y,-.06],[x,y,.057],.008,brass,6,.008,2)
  }
  shaft(-.006,.005,.04,coal);
  m.tri([-.014,-.007,.089],[.014,-.007,.089],[.006,.023,.089],ice,1);
  m.tri([-.014,-.007,.089],[.014,-.007,.089],[0,-.019,.089],ice,1)
 }else{
  for(let k=0;k<6;k++){
   let x=cos(k*T/6),y=sin(k*T/6);
   m.tube([x*.032,y*.032,.052],[x*.036,y*.036,-.045],.016,k%2?ice:0x279582,5,.001,k%2?1:2)
  }
  star(m,0,0,.089,.021,ice)
 }
 return m.bake()
}
function drawFittings(f,a,m){
 const h=a.mounts;
 if(f.rail===3){
  const index=h.glass?3:4;
  (fittingMeshes[index]??=forgeLens(h.glass)).draw(mul(m,h.lens))
 }else if(f.rail===1||f.rail===2){
  (fittingMeshes[f.rail]??=forgeRail(f.rail)).draw(mul(m,h.rail))
 }
 if(f.core>=1&&f.core<=3){
  (fittingMeshes[4+f.core]??=forgeCore(f.core)).draw(mul(m,h.core))
 }
}
// Loaded cartridges in each rigid magazine share one vertex buffer.
// Ordering the sockets by feed direction makes every ammo state a prefix.
// No buffer rewrite or per-round draw call is necessary during fire.
function cartridgeStrip(i,feed){
 if(!feed.length||i===6||i===9)return null;
 const row=new Mesh(),reverse=i===3||i===4;
 for(let k=0;k<feed.length;k++){
  const [x,y,z,s]=feed[reverse?feed.length-k-1:k];
  row.tube([x,y,z-.069*s],[x,y,z],.026*s,gold,9,.026*s,2)
     .tube([x,y,z-.009*s],[x,y,z+.005*s],.029*s,light,10,.029*s,1)
     .tube([x,y,z+.005*s],[x,y,z+.009*s],.011*s,brass,7)
 }
 row.bake();
 const step=row.len/feed.length;
 return feed.map((_,k)=>({buf:row.buf,len:(k+1)*step,draw:row.draw}))
}
const triggerGrip=[.062,-.15,.052],leftElbow=[-.48,-.49,-.093],rightElbow=[.515,-.49,-.093];
function drawGrip(side,m,pos,pitch,roll){
 const hand=compose(m,...pos,pitch,side<0?.09:-.04,roll);
 hands[side].draw(hand);
 armMesh.draw(axis(at(hand,0,-.034,.043),side<0?leftElbow:rightElbow,1))
}
// Moving rounds are separate from the hinged barrel assembly. On a
// partial reload the unspent shells stay seated throughout the break.
function loadShells(a,m,old,fill,r){
 const shells=fill-old;
 for(let k=0;k<fill;k++){
  const [x,y,z]=a.feed[k];
  if(k<old){shellModel.draw(compose(m,x,y,z));continue}
  const order=k-old,t=r-order*.041;
  if(r<.159)continue;
  const away=1-span(t,.316,.517),fan=motionPulse(t,.303,.387,.497);
  const side=(order-(shells-1)*.5)*.024,pickup=1-span(r,.159,.323);
  // Bring each rim to the breech, then push straight down its channel.
  shellModel.draw(compose(m,x+away*(.46+side)-fan*.022+pickup*.64,y+away*.026-fan*.034-pickup*.606,z+away*.244+fan*.08-pickup*.31,.18*away,-.37*away,side*away))
 }
}
function gunPose(i,m,ammo,cycle=1,r=0,held=false,old=ammo,fill=ammo){
 const a=models[i],g=guns[i],empty=!old,shot=a.shot;
 // Lift the catch, withdraw, insert, work the action and return to grip.
 // Empty weapons get the full rack. Tactical reloads get a short check.
 const hold=r?span(r,.024,.178)*(1-span(r,.684,.901)):0;
 const release=r?span(r,.18,.337):0,insert=r?span(r,.361,.541):0;
 const out=release-insert,arc=r?motionPulse(r,.153,.327,.53):0;
 const lock=r?motionPulse(r,.504,.542,.639):0;
 const rack=r?motionPulse(r,.594,.738,.822)*(empty?1:.36):0;
 const cycleOut=cycle<1?motionPulse(cycle,.012,.314,.884):0;
 const advance=old<g.cap?1-span(cycle,.09,.76):0;
 const n=r&&r>.35?fill:old,emptySlide=empty?1-span(r,.698,.764):0;
 const root=a.origin;
 let left=a.grip,right=triggerGrip,lp=.08,lr=-.53,rp=-.31,rr=.12;
 let x=root[0],y=root[1],z=root[2],pitch=0,yaw=0,roll=0;
 let mech=a.rest,front=I;
 if(i===0){
  // Vesper unlocks counterclockwise, then indexes the new drum.
  x-=.252*out;y-=1.056*out;z+=.024*arc;
  pitch=.29*out;yaw=.22*arc;
  roll=T*(g.cap-n-advance)/g.cap-.61*arc+.19*lock;
  mech=compose(a.rest,0,0,.099*max(cycleOut,rack))
 }else if(i===1){
  // Retain a partial mag, let an empty one fall, then thumb the slide.
  x-=.146*arc;y-=.533*out;z+=.036*arc;
  pitch=-.31*arc;roll=.3*out;
  const slide=max(emptySlide*span(cycle,0,.215),cycleOut);
  mech=compose(a.rest,0,0,.13*slide)
 }else if(i===2||i===3||i===4){
  const l=i===4?.565:i===2?.432:.504;
  const feed=(i===2?-1:1)*((n+advance)/g.cap-.5)*l*.99;
  // Each strip has a different ejection side and insertion angle.
  if(i===2){x+=feed*(1-out)-out*1.54;y-=.77*arc;z+=.047*arc;roll=.55*arc}
  if(i===3){x+=feed*(1-out)-out*.829;y-=.413*out;z+=.053*arc;roll=-.27*arc}
  if(i===4){x+=feed*(1-out)-out*1.135;y-=1.145*arc;z+=.047*arc;roll=.367*arc}
  const travel=i===2?motionPulse(cycle,.028,.43,.858):cycleOut;
  mech=compose(a.rest,0,0,.166*max(rack,travel),0,0,i===2?-.71*max(rack,travel):0);
  if(i===3){
   // The string springs forward before the carriage pulls back. It
   // stays at rest on empty until the new bolts have been seated.
   const loose=max(motionPulse(cycle,0,.102,.725),empty?1-span(r,.51,.744):hold*.18);
   const draw=-.018-.34*loose+.012*rack;
   const center=[0,.11,draw];
   bowCord.draw(mul(m,axis([-.568,.068,-.378],center,.006)));
   bowCord.draw(mul(m,axis([.568,.068,-.378],center,.006)));
   if(n&&cycle>.438&&(!empty||r>.511))a.extra.draw(compose(m,0,.115-.033*loose,draw))
  }
 }else if(i===5){
  // Molar pivots its lever before the top tray clears the gate.
  const gate=motionPulse(r,.063,.206,.362)+motionPulse(r,.501,.672,.757);
  x-=.546*out;y+=.204*gate-.523*out;z+=.071*arc;roll=1.32*arc;
  mech=compose(a.rest,0,0,0,max(.83*cycleOut,1.025*hold+.12*rack));
 }else if(shot){
  const hinge=span(r,.074,.239)*(1-span(r,.618,.75));
  const angle=(i===6?-.837:-.955)*hinge;
  front=M(x,y+.122*hinge,z-.021*hinge,angle);
  mech=compose(a.rest,0,-.126*hinge,.081*hinge,angle);
  left=at(front,-.072,-.068,-.317);
  lp+=angle;lr+=.115*hinge;
  if(r){
   const pass=span(r,.092,.228)*(1-span(r,.605,.804));
   const over=1-span(r,.327,.566),pickup=1-span(r,.159,.323);
   const reach=at(front,.065+.438*over+pickup*.64,.11-pickup*.606,.159+.239*over-pickup*.31);
   right=mix(triggerGrip,reach,pass);rp+=angle*pass;rr+=.721*pass
  }
 }else if(i===7){
  // Rock the curved magazine forward and press it into the well.
  x-=.223*out;y-=.594*out;z+=.053*arc;pitch=-.501*arc;
  mech=compose(a.rest,0,0,0,0,0,-1.52*max(cycleOut,rack))
 }else if(i===8){
  // Dynamo unseals, rotates the cell pair and reseats the same carrier.
  x-=.257*out;y+=.068*arc;z+=.223*out;
  roll=PI*span(r,.225,.514)+.11*lock;
  mech=compose(a.rest,0,0,0,0,0,-1.81*hold-.28*cycleOut)
 }
 const barrel=shot?mul(m,front):m;
 a.body.draw(m);a.front.draw(barrel);a.mech.draw(mul(m,mech));
 const fitted=typeof activeFittings==='function'&&activeFittings(i);
 if(fitted)drawFittings(fitted,a,m);
 if(shot)loadShells(a,barrel,old,fill,r);
 else{
  const mag=M(x,y,z,pitch,yaw,roll),mx=mul(m,mag);
  a.mag.draw(mx);
  if(n&&a.rounds)a.rounds[n-1].draw(mx);
  if(i===5)for(let k=0;k<n;k++)a.extra.draw(compose(mx,0,0,k*.059-.118));
  if(i===8)for(let k=0;k<Math.ceil(n/6);k++)a.extra.draw(compose(mx,0,0,.068-k*.041));
  if(held&&r){
   const p=i===2||i===3||i===4?at(mag,-.129,-.048,.026):add(a.handTarget,[x-root[0],y-root[1],z-root[2]]);
   const catchMag=i===1&&empty?span(r,.212,.364):1;
   left=mix(left,p,hold*catchMag);
   lp+=hold*(pitch+.093);lr+=hold*(.226+roll*(i===0?0:i===8?.24:.549));
   // The support hand lets go of the magazine before reaching the bolt.
   if(rack&&i!==5&&i!==8){
    const latch=i===1?[-.087,.059,.064]:at(mech,-.067,.033,.059);
    left=mix(left,latch,rack);lp+=.23*rack;lr-=.3*rack
   }
  }
 }
 if(held){
  drawGrip(-1,m,left,lp,lr);
  drawGrip(1,m,right,rp,rr)
 }
 return at(m,0,.012,-a.length)
}
function makePreview(i,angle=0,high=false,canvas=null){
 let w=high?960:360,h=high?365:112;
 if(world.width!==w)world.width=w;if(world.height!==h)world.height=h;gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 let f=.38,k=max(i===3||i===4?2.23:1.78,(models[i].length+(i===1||i===4?.25:.68))*(high?1.28:1.19));
 let projM=proj(f,w/h);pass(projM,[0,0,0],1);let tr=M(0,.069,-k,.15,1.35+angle,.095);
 let m=compose(tr,0,0,(models[i].length-(i===1||i===4?.16:.48))*.5);gunPose(i,m,guns[i].cap);
 let cn=canvas||document.createElement('canvas');if(!canvas){cn.width=w;cn.height=h}
 let cx=cn.getContext('2d');cx.globalCompositeOperation='copy';cx.drawImage(world,0,0);return high?cn:cn.toDataURL()
}



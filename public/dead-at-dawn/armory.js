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
 drum(mag,feed,g.cap);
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
 origin=[0,i===3?.017:.018,i===4?-.102:-.241];
 stripMagazine(mag,feed,i,g.cap);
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

 mech.bevel(-.039,0,-.05,.186,.04,.318,steel);
 handTarget=[-.14,.088,-.117];body.bevel(0,.121,-.309,.145,.124,.027,dark,.03).bevel(0,.125,-.291,.105,.085,.012,0x378987,.032);star(body,0,.12,-.283,.036)
 }
 const bodyCount=body.data.length/10,frontCount=front.data.length/10;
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
 return {hardware:weaponHardware(i,length,shot,small),magazines:[],
  rest:M(...aux),rounds:i===5||i===8?liveRounds(i,g.cap):cartridgeStrip(i,feed),sight,body:body.bake(),front:front.bake(),glass:opticMount(i,body,front,bodyCount,frontCount),mag:mag.bake(),mech:mech.bake(),extra:extra.bake(),origin,aux,feed,length,grip,handTarget,shot,
  mounts:fittingMounts(i,small,shot,sight)}
}
// Siege hardware. Mounts are fixed to each receiver, clear of the feed
// and independent of the barrel hinge, drum, slide and reload animation.
// Seven shared static meshes cover every combination on all ten guns.
// Optics share a clear bore along the weapon's -Z axis. A shorter
// draw of the factory receiver and barrel omits their original sights
// without uploading a second copy of either mesh.
const glassParts=[];
function opticMount(i,body,front,bodyCount,frontCount){
 const y=[.258,.268,.248,.268,.25,.262,.269,.354,.286,.269][i];
 const z=[.031,-.052,.048,.103,-.027,.099,.11,-.055,-.096,.11][i];
 const prefix=(part,len)=>({buf:part.buf,len,draw:part.draw});
 return {height:y,pose:M(0,y,z),shell:prefix(body,bodyCount),barrel:prefix(front,frontCount)}
}
function buildGlass(type){
 const b=new Mesh(),red=0xcf303f,aqua=0x62fbed,navy=0x183548;
 // Follow the inside edge from rear to front. Bevels catch light but
 // no translucent polygon or second scene pass is needed for the view.
 function bezel(path,front,back,width,metal,accent){
  const point=(i,z,d)=>{const [x,y]=path[i%path.length];return [x*d,y*d,z]};
  for(let i=0;i<path.length;i++){
   const a=point(i,back,1),c=point(i+1,back,1);
   const d=point(i,back,width),e=point(i+1,back,width);
   const f=point(i,front,1),g=point(i+1,front,1);
   const u=point(i,front,width),v=point(i+1,front,width);
   b.quad(a,c,g,f,coal).quad(a,d,e,c,metal,2).quad(d,u,v,e,metal,2).quad(f,g,v,u,dark);
   b.quad(point(i,back+.001,1),point(i,back+.001,1.022),
    point(i+1,back+.001,1.022),point(i+1,back+.001,1),accent,1)
  }
 }
 const band=(x,y,z,w,h,d,c)=>b.bevel(x,y,z,w,h,d,c,.008,2);
 if(type===4){
  // Piggyback rangefinder for a Focus rail fitted under custom glass.
  band(.069,-.126,0,.05,.025,.053,dark);
  band(.113,-.121,0,.079,.054,.093,coal);
  band(.124,-.12,.012,.074,.053,.048,red);
  b.tube([.124,-.12,.036],[.124,-.12,.061],.021,brass,10);
  b.tube([.124,-.12,.061],[.124,-.12,.064],.014,0xff5339,10,.014,1);
  return b.bake()
 }
 const finish=type===1?red:type===2?navy:steel;
 band(0,-.186,0,.073,.052,.093,dark);
 band(0,-.161,0,.141,.027,.155,coal);
 band(0,-.144,0,.157,.015,.122,brass);
 band(0,-.122,0,.122,.044,.109,finish);
 for(let s of [-1,1]){
  b.tube([.047*s,-.122,.052],[.047*s,-.122,.061],.009,gold,6);
  b.box(.047*s,-.122,.062,.011,.002,.002,coal)
 }
 if(type===1){
  // A single low-profile arch, ruby light guides and rear emitter.
  const arc=[[-.09,-.081],[.09,-.081],[.09,.009]];
  for(let i=1;i<=12;i++)arc.push([.09*cos(i*PI/12),.009+.076*sin(i*PI/12)]);
  bezel(arc,-.018,.017,1.128,dark,0xd53738);
  band(0,-.097,.01,.178,.029,.105,coal);
  band(0,-.087,.054,.059,.015,.029,red);
  b.box(0,-.085,.069,.024,.004,.003,0xff8762,1);
  for(let s of [-1,1]){
   band(.099*s,-.049,-.002,.027,.078,.07,red);
   b.tube([.108*s,-.057,-.009],[.12*s,-.057,-.009],.019,brass,10);
   b.box(.099*s,-.04,.034,.01,.029,.003,0xff6740,1)
  }
 }else if(type===2){
  // Deep rectangular hood, dual power cells and luminous registration marks.
  const hood=[[-.111,-.061],[-.09,-.08],[.09,-.08],[.111,-.061],
    [.111,.057],[.083,.085],[-.083,.085],[-.111,.057]];
  bezel(hood,-.066,.053,1.19,navy,aqua);
  band(0,-.109,-.03,.24,.035,.14,dark);
  for(let s of [-1,1]){
   band(.123*s,-.025,-.018,.04,.12,.135,0x204c58);
   b.tube([.09*s,-.117,-.092],[.09*s,-.117,.057],.028,steel,10);
   b.tube([.09*s,-.117,.057],[.09*s,-.117,.066],.022,navy,10);
   b.box(.09*s,-.117,.067,.022,.006,.002,aqua,1);
   for(let j=0;j<3;j++)b.box(.124*s,.027-j*.017,.055,.012,.006,.002,j?brass:aqua,j?2:1);
   for(let j=0;j<4;j++)b.box(.143*s,-.022,-.07+.031*j,.006,.074,.014,j===3?gold:coal,2)
  }
 }else{
  // Tapered marksman tube, split brass retaining rings and two turrets.
  // The objective bell flares out so the far rim doesn't pinch the view.
  const rim=(k,z,r)=>[sin(k*T/30)*r,cos(k*T/30)*r,z];
  const rings=[[.157,.098,coal],[.157,.111,brass],[.156,.115,dark],[.151,.12,steel],
   [.108,.12,coal],[.103,.117,gold],[.092,.117,dark],[.087,.108,steel],
   [-.064,.124,brass],[-.114,.146,dark],[-.13,.146,gold],[-.143,.146,coal],
   [-.146,.132,coal],[.157,.098,coal]];
  for(let k=0;k<30;k++){
   for(let j=0;j<rings.length-1;j++){
    const [z,r,c]=rings[j],[p,q]=rings[j+1];
    b.quad(rim(k,z,r),rim(k+1,z,r),rim(k+1,p,q),rim(k,p,q),c,c===coal?0:2)
   }
   const x=sin(k*T/30),y=cos(k*T/30);
   b.box(x*.116,y*.116,.129,.014,.012,.039,k%5?dark:brass,2,0,0,-k*T/30);
   if(k%5===0)b.box(x*.105,y*.105,.158,.004,.009,.001,light,1,0,0,-k*T/30)
  }
  b.cyl(0,.12,0,.039,.05,dark,12).cyl(0,.149,0,.044,.017,brass,12);
  b.cyl(0,.164,0,.043,.018,coal,12);
  b.tube([.105,0,0],[.154,0,0],.039,dark,12);
  b.tube([.154,0,0],[.174,0,0],.042,brass,12);
  for(let j=0;j<10;j++)b.box(.042*sin(j*T/10),.162,.042*cos(j*T/10),.009,.016,.009,steel,2)
 }
 return b.bake()
}
function fittedGlass(f,a,m){
 const pose=mul(m,a.glass.pose);
 (glassParts[f.optic]??=buildGlass(f.optic)).draw(pose);
 if(f.rail===3)(glassParts[4]??=buildGlass(4)).draw(pose)
}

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
 if(f.rail===3&&!f.optic){
  const index=h.glass?3:4;
  (fittingMeshes[index]??=forgeLens(h.glass)).draw(mul(m,h.lens))
 }else if(f.rail===1||f.rail===2){
  (fittingMeshes[f.rail]??=forgeRail(f.rail)).draw(mul(m,h.rail))
 }
 if(f.core>=1&&f.core<=3){
  (fittingMeshes[4+f.core]??=forgeCore(f.core)).draw(mul(m,h.core))
 }
}
// Attachment geometry is indexed by component, never by build. Shared
// parts are baked only on first use. The hinge and magazine own their
// moving attachments, so they also follow an interrupted reload.
const shopMeshes={stock:[],grip:[],muzzle:[]};
const tealTrim=0x50ebe1,gunMetal=0x284259,deepTeal=0x16656e;
function rearAssembly(style){
 const m=new Mesh(),shaft=(z,end,r,c,r2=r)=>m.tube([0,-.028,z],[0,-.028,end],r,c,12,r2,2);
 shaft(.12,.228,.08,dark,.068);shaft(.204,.231,.084,gold,.078);
 if(!style){
  shaft(.222,.32,.075,dark,.058);
  m.bevel(0,-.054,.373,.114,.142,.265,wood,.021).bevel(0,-.075,.517,.129,.202,.035,dark,.023);
  for(const z of [.345,.413,.454])m.bevel(0,-.054,z,.12,.151,.011,z===.413?gold:brass,.022,z===.413?2:0)
 }else if(style===1){
  // Split tubular brace with a floating toe.
  m.bevel(0,-.064,.452,.101,.199,.032,coal,.012);
  m.bevel(0,-.057,.429,.109,.177,.018,deepTeal,.012,2);
  for(const d of [-1,1]){
   const x=d*.038;
   m.tube([x,.002,.206],[x,.008,.424],.018,gunMetal,7,.015,2);
   m.tube([x,-.054,.212],[x,-.122,.421],.019,deepTeal,7,.013,2);
   m.tube([x,.002,.302],[x,-.106,.416],.01,gold,6);
   m.box(d*.053,.004,.307,.008,.007,.191,tealTrim,1);
   m.tube([x,-.046,.398],[x,-.046,.429],.018,brass,6)
  }
  for(let j=0;j<5;j++)m.box(0,-.138+j*.037,.469,.092,.014,.01,j===4?tealTrim:steel)
 }else{
  // Broad cheek rest, bolted side plates and a ribbed rubber pad.
  m.bevel(0,-.047,.36,.143,.155,.274,wood,.022);
  m.bevel(0,.014,.367,.159,.079,.217,0x592c33,.018);
  for(const d of [-1,1]){
   m.box(.072*d,-.063,.359,.014,.081,.215,gold,2);
   m.box(.08*d,-.063,.357,.008,.06,.185,dark);
   for(let j=0;j<3;j++)m.box(.086*d,-.063,.309+j*.044,.005,.05,.019,j===1?light:brass,2,.43);
   for(const z of [.27,.449])m.tube([.078*d,-.06,z],[.091*d,-.06,z],.012,gold,6)
  }
  m.bevel(0,-.062,.491,.167,.208,.038,brass,.018,2);
  m.bevel(0,-.07,.542,.177,.245,.077,coal,.022);
  for(let j=0;j<7;j++)m.box(0,-.17+j*.034,.578,.166,.018,.016,j===5?brass:steel)
 }
 return m.bake()
}
function foregrip(style){
 const m=new Mesh(),straight=style===1,c=straight?brass:deepTeal;
 m.bevel(0,0,0,.128,.076,.192,gunMetal,.014,2);
 for(const d of [-1,1]){
  m.box(.063*d,.007,0,.022,.046,.14,c);
  for(const z of [-.048,.048])m.tube([.069*d,.006,z],[.079*d,.006,z],.013,light,6,.013,2)
 }
 if(straight){
  m.cyl(0,-.14,0,.052,.259,dark,10,.047);
  for(let j=0;j<7;j++)m.cyl(0,-.051-j*.029,0,.056,.015,j<2?gold:wood,10);
  m.cyl(0,-.264,0,.072,.028,c,10,.064,2);
  m.cyl(0,-.283,0,.05,.009,coal)
 }else{
  const a=[0,-.015,-.094],b=[0,-.164,.093];
  m.tube(a,b,.059,deepTeal,8,.052,2);
  for(let j=1;j<7;j++)m.tube(mix(a,b,j/8),mix(a,b,j/8+.048),.064,j===2?tealTrim:gunMetal,8,.064,j===2?1:0);
  for(const d of [-1,1])m.tube([d*.031,-.013,.092],[d*.031,-.16,.09],.016,brass,6);
  m.bevel(0,-.162,.101,.116,.05,.089,deepTeal,.015)
 }
 return m.bake()
}
// Standardized muzzle joint. A suppressor ends at -.311, a brake at -.146.
// Paired and triangular muzzles share a single draw per barrel assembly.
function muzzleUnit(m,x,y,z,s,style){
 const tube=(a,b,r,c,r2=r,e=0)=>m.tube([x,y,z+a*s],[x,y,z+b*s],r*s,c,s<1?8:12,r2*s,e);
 tube(.04,-.016,.087,gunMetal,.098,2);tube(.015,.032,.093,gold,.093,2);
 if(style===1){
  tube(-.016,-.288,.099,0x192938,.098,2);
  for(let j=0;j<3;j++)tube(-.02-j*.019,-.029-j*.019,.105,j===1?tealTrim:steel,.105,j===1?1:0);
  for(let d=0;d<10;d++){
   const a=d*T/10;
   m.box(x+.098*s*cos(a),y+.098*s*sin(a),z-.176*s,.008*s,.023*s,.155*s,d%5?coal:deepTeal,0,0,0,a)
  }
  tube(-.264,-.276,.101,deepTeal);tube(-.278,-.289,.101,gold);
  tube(-.289,-.31,.098,gunMetal,.076,2);
  tube(-.31,-.311,.048,coal)
 }else{
  tube(-.012,-.143,.076,coal);
  for(let j=0;j<3;j++){
   const d=-.033-.048*j;
   m.bevel(x,y,z+d*s,.215*s,.172*s,.029*s,j===2?gold:brass,.026*s,2);
   for(const side of [-1,1])m.box(x+side*.091*s,y,z+(d+.006)*s,.038*s,.121*s,.015*s,steel)
  }
  tube(-.143,-.146,.055,dark)
 }
}
function muzzleAssembly(key,style){
 const m=new Mesh();
 if(key===3){
  // Thorn catches the string at both limb tips. A brake instead
  // counterbalances the two limbs with a pair of faceted weights.
  for(const d of [-1,1]){
   const x=d*.524;
   m.tube([d*.49,.063,-.435],[d*.579,.068,-.375],.049,gunMetal,8,.042,2);
   m.tube([x,.061,-.42],[x,.061,-.36],.051,style===1?tealTrim:gold,8,.051,2);
   if(style===1){
    m.tube([x,.061,-.363],[x,.061,-.313],.057,coal,12,.047);
    m.tube([x,.061,-.32],[x,.061,-.308],.048,deepTeal,10)
   }else{
    m.tube([x,.061,-.42],[x,.061,-.53],.05,brass,8,.069,2);
    m.tube([x,.061,-.49],[x,.061,-.511],.074,gold,8,.074,2)
   }
  }
  // Open channel below the bolt path.
  m.bevel(0,.018,-.81,.139,.101,.165,style===1?gunMetal:brass,.019);
  for(let j=0;j<3;j++)m.bevel(0,.018,-.762-j*.047,.146,.113,.016,style===1?deepTeal:gold,.018)
 }else if(key===6||key===9){
  for(const [x,y] of models[key].feed)muzzleUnit(m,x,y,0,.55,style);
  // The sidecar is the last muzzle in a shared buffer.
  const len=m.data.length/10;
  muzzleUnit(m,-.17,key===6?.049:.087,0,.55,style);
  m.bake();return [{buf:m.buf,draw:m.draw,len},m]
 }else muzzleUnit(m,0,0,0,1,style);
 return [m.bake()]
}
function weaponHardware(i,length,shot,small){
 const gripZ=shot?-.347:i===1?-.292:i===4?-.387:i===3?-.504:-.535;
 const scale=i===1?.67:i===4?.83:1;
 const gripY=i===1?-.066:shot?-.075:-.078;
 const stock=small?M(0,i===1?-.049:0,-.034,0,0,0,.82,.83,.85):I;
 const joint=shot?.109-length:-length;
 const tipScale=shot?.55:i===0?1.15:i===1?.745:i===4?.84:1;
 return {
  stock,small,grip:M(0,gripY,gripZ,0,0,0,scale),tipScale,joint,
  hand:[null,[-.058*scale,gripY-.136*scale,gripZ],[-.065*scale,gripY-.096*scale,gripZ+.018]],
  tip:shot?M(0,0,joint):i===3?I:M(0,.004,joint,0,0,0,tipScale)
 }
}
function drawHardware(i,a,m,barrel,f){
 const h=a.hardware,stock=f?.stock||0,grip=f?.grip,tip=f?.muzzle;
 if(stock||!h.small)(shopMeshes.stock[stock]??=rearAssembly(stock)).draw(h.small?mul(m,h.stock):m);
 if(grip)(shopMeshes.grip[grip]??=foregrip(grip)).draw(mul(barrel,h.grip));
 if(tip){
  const key=a.shot||i===3?i:0;
  (shopMeshes.muzzle[key*2+tip]??=muzzleAssembly(key,tip))[a.shot&&f.mag===1?1:0].draw(mul(barrel,h.tip))
 }
}
// Construct only the moving feed that changes. Reuse the receiver,
// mechanical linkage, sights and barrel on every magazine variant.
function drum(m,feed,cap){
 const ext=cap>18,r=ext?.266:.238,c=ext?gunMetal:dark;
 const shaft=(z,to,rad,color,n=24,em=0)=>m.tube([0,0,z],[0,0,to],rad,color,n,rad,em);
 shaft(ext?-.159:-.101,.061,r,coal);shaft(.06,.078,r-.004,brass,36,2);shaft(.078,.087,r-.021,c,36);
 shaft(.087,.094,.142,gold,24,2);shaft(.094,.099,.127,ext?deepTeal:wood);shaft(.099,.108,.077,dark,12);
 if(ext){shaft(-.147,-.131,r+.006,gold,24,2);shaft(.07,.081,r-.007,tealTrim,36)}
 for(let n=0;n<cap;n++){
  const a=T*n/cap,x=cos(a),y=sin(a),s=ext?.86:.99;
  const px=x*(r-.056),py=y*(r-.056);
  m.tube([px,py,.085],[px,py,.09],.032*s,coal,10,.032*s,1);feed.push([px,py,.093,s]);
  m.tube([x*(r-.005),y*(r-.005),ext?-.13:-.08],[x*(r-.005),y*(r-.005),.058],.013,n%3?steel:gold,6);
  if(n%(cap/6)===0)m.tube([0,0,.107],[x*.117,y*.117,.104],.011,brass,5,.005)
 }
 m.tube([0,0,.108],[0,0,.128],.044,gold,8,.035,2);star(m,0,0,.13,.027)
}
function stripMagazine(m,feed,i,cap){
 const count=i===4?cap/2:cap,space=i===4?.047:.072,w=count*space+.036,h=i===4?.13:.092;
 m.bevel(0,0,0,w,h,.124,i===2?0xd6c5ab:steel,.012);
 for(const s of [-1,1])m.box(s*(w*.5-.012),0,0,.022,h+.01,.134,gold,2);
 for(let k=0;k<count;k++){
  const x=(k-(count-1)/2)*space,s=i===4?.72:1;
  for(const y of i===4?[.028,-.028]:[0]){
   m.tube([x,y,.059],[x,y,.064],.032*s,coal,10,.032*s,1);feed.push([x,y,.067,s])
  }
  m.box(x,h*.5,.004,.021,.008,.083,coal)
 }
 if(cap>guns[i].cap)for(const side of [-1,1]){
  const x=side*w*.5;
  m.bevel(x,0,0,.047,h+.026,.148,gunMetal,.009);
  m.box(x,0,.076,.022,h-.012,.012,tealTrim,1)
 }
}
function liveRounds(i,cap){
 // Bake one prefix for every fill level, even for the paired cells.
 const m=new Mesh(),cell=i===8,n=cell?cap/6:cap;
 for(let j=0;j<n;j++){
  const z=cell?.068-j*.041:j*.059-.118;
  if(cell)for(const d of [-1,1])m.tube([d*.042,0,z],[d*.042,0,z+.016],.043,0x73ffde,10,.043,1);
  else m.tube([-.058,.006,z],[.058,.006,z],.028,light,9,.028,1)
 }
 m.bake();
 const step=m.len/n;
 return Array.from({length:cap},(_,k)=>({buf:m.buf,len:step*(cell?1+floor(k/6):k+1),draw:m.draw}))
}
function magUpgrade(i,a,mode){
 const extended=mode===1,cap=guns[i].cap+(extended?Math.ceil(guns[i].cap/3):0);
 let m=new Mesh(),feed=[],rounds=a.rounds,replace=false;
 if(a.shot){
  feed=a.feed.slice();
  if(extended){
   // Sidecar chamber stays on the barrel when the breech is opened.
   const x=-.17,y=i===6?.049:.087,end=.109-a.length;
   m.tube([x,y,.103],[x,y,end],.06,gunMetal,12,.049,2);
   m.tube([x,y,.098],[x,y,.106],.052,coal,10);
   m.tube([x,y,end],[x,y,end-.002],.038,coal,10);
   for(const z of [.07,-.253,end+.121]){
    m.bevel(-.134,y,z,.2,.117,.024,brass,.031,2);
    m.box(-.233,y,z,.012,.059,.018,tealTrim,1)
   }
   feed.push([x,y,.109,1.57])
  }else{
   for(const [x,y,z] of feed){
    m.tube([x,y,z-.038],[x,y,z-.009],.068,deepTeal,10,.068,2);
    m.tube([x,y,z-.012],[x,y,z-.007],.063,tealTrim,10,.063,1)
   }
   m.bevel(-.134,.017,-.113,.058,.091,.288,gunMetal,.019);
   for(let j=0;j<3;j++)m.box(-.164,.017,-.04-j*.068,.011,.068,.025,tealTrim,1,.27)
  }
 }else if(i===0){
  if(extended){drum(m,feed,cap);replace=true}
  else{
   m.tube([0,0,.106],[0,0,.137],.109,deepTeal,12,.099,2);
   for(const d of [-1,1])m.tube([d*.079,0,.128],[d*.079,0,.185],.019,gold,8);
   m.bevel(0,0,.187,.205,.052,.037,gunMetal,.017);
   m.box(0,0,.207,.15,.014,.006,tealTrim,1)
  }
 }else if(i===2||i===3||i===4){
  if(extended){stripMagazine(m,feed,i,cap);replace=true}
  else for(const d of [-1,1]){
   const x=d*((i===4?.564:.072*cap)*.5+.041);
   m.bevel(x,0,0,.075,.121,.144,deepTeal,.019);
   m.box(x,0,.075,.05,.081,.014,gunMetal);
   for(let j=0;j<3;j++)m.box(x,.022*(j-1),.084,.043,.008,.007,tealTrim,1)
  }
 }else if(i===5){
  if(extended){
   m.bevel(0,-.028,.216,.139,.07,.135,gunMetal);
   for(let j=5;j<cap;j++)m.tube([-.062,.005,j*.059-.118],[.062,.005,j*.059-.118],.027,coal,8,.027,2);
   m.box(0,-.019,.282,.155,.074,.021,gold,2);
   rounds=liveRounds(i,cap)
  }else{
   for(const d of [-1,1]){
    m.bevel(d*.077,-.008,0,.03,.061,.274,deepTeal,.012);
    for(let j=0;j<3;j++)m.box(d*.092,-.003,.053*(j-1),.012,.029,.019,tealTrim,1,.37)
   }
  }
 }else if(i===8){
  for(const d of [-1,1]){
   const x=d*.042;
   if(extended){
    m.tube([x,0,-.265],[x,0,-.174],.043,gunMetal,10);
    m.tube([x,0,-.272],[x,0,-.248],.048,gold,10,.048,2)
   }else{
    m.tube([x,0,.082],[x,0,.14],.049,deepTeal,10,.049,2);
    m.tube([x,0,.14],[x,0,.145],.039,tealTrim,10,.039,1)
   }
  }
  if(extended){
   rounds=liveRounds(i,cap);
   m.box(-.088,0,-.143,.017,.051,.209,gold,2)
  }else m.bevel(0,.004,.114,.209,.042,.032,brass,.011)
 }else{
  const base=i===1?-.072:-.197,z=i===1?.009:.053,d=i===1?.145:.167;
  if(extended){
   m.box(0,base-.055,z+.011,.126,.145,d,gunMetal,0,-.21);
   for(let k=0;k<3;k++)m.box(0,base-.031-.037*k,z+.011*k,.133,.012,d+.004,k===2?gold:steel,2,-.21);
   m.box(0,base-.121,z+.024,.143,.029,d+.015,dark,0,-.21)
  }else{
   m.bevel(0,base-.012,z,.153,.045,d+.007,deepTeal,.01);
   for(const k of [-1,1])m.box(0,base-.053,z+k*.051,.118,.073,.018,gunMetal,0,k*.3);
   m.bevel(0,base-.088,z,.126,.024,.117,tealTrim,.009,1)
  }
 }
 if(replace)rounds=cartridgeStrip(i,feed);
 return {mesh:m.bake(),feed,rounds,replace}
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
function loadShells(a,m,old,fill,r,fast){
 fill=min(fill,a.feed.length);
 const shells=fill-old;
 for(let k=0;k<fill;k++){
  const [x,y,z]=a.feed[k];
  if(k<old){shellModel.draw(compose(m,x,y,z));continue}
  const order=k-old,t=r-(fast?0:order*.033);
  if(r<.159)continue;
  const away=1-span(t,.316,.517),fan=motionPulse(t,.303,.387,.497);
  const side=fast?0:(order-(shells-1)*.5)*.024,pickup=1-span(r,.159,.323);
  // Bring each rim to the breech, then push straight down its channel.
  shellModel.draw(compose(m,x+away*(.46+side)-fan*.022+pickup*.64,y+away*.026-fan*.034-pickup*.606,z+away*.244+fan*.08-pickup*.31,.18*away,-.37*away,side*away))
 }
}
function gunPose(i,m,ammo,cycle=1,r=0,held=false,old=ammo,fill=ammo){
 const a=models[i],g=guns[i],empty=!old,shot=a.shot;
 const fitted=typeof activeFittings==='function'&&activeFittings(i);
 const mode=fitted?.mag||0,handle=fitted?.grip;
 const cap=fitted?.capacity||(mode===1?g.cap+Math.ceil(g.cap/3):g.cap);
 const magKit=mode?(a.magazines[mode]??=magUpgrade(i,a,mode)):null;
 const rounds=magKit?.rounds||a.rounds;
 // Lift the catch, withdraw, insert, work the action and return to grip.
 // Empty weapons get the full rack. Tactical reloads get a short check.
 const hold=r?span(r,.024,.178)*(1-span(r,.684,.901)):0;
 const release=r?span(r,.18,.337):0,insert=r?span(r,.361,.541):0;
 const out=release-insert,arc=r?motionPulse(r,.153,.327,.53):0;
 const lock=r?motionPulse(r,.504,.542,.639):0;
 const rack=r?motionPulse(r,.594,.738,.822)*(empty?1:.36):0;
 const cycleOut=cycle<1?motionPulse(cycle,.012,.314,.884):0;
 const advance=old<cap?1-span(cycle,.09,.76):0;
 const n=clamp(r&&r>.35?fill:old,0,cap),emptySlide=empty?1-span(r,.698,.764):0;
 const root=a.origin;
 let left=a.grip,right=triggerGrip,lp=.08,lr=-.53,rp=-.31,rr=.12;
 let x=root[0],y=root[1],z=root[2],pitch=0,yaw=0,roll=0;
 let mech=a.rest,front=I;
 if(handle){
  left=a.hardware.hand[handle];lp=handle===1?.96:.51;lr=-.43
 }
 if(i===0){
  // Vesper unlocks counterclockwise, then indexes the new drum.
  x-=.252*out;y-=1.056*out;z+=.024*arc;
  pitch=.29*out;yaw=.22*arc;
  roll=T*(cap-n-advance)/cap-.61*arc+.19*lock;
  mech=compose(a.rest,0,0,.099*max(cycleOut,rack))
 }else if(i===1){
  // Retain a partial mag, let an empty one fall, then thumb the slide.
  x-=.146*arc;y-=.533*out;z+=.036*arc;
  pitch=-.31*arc;roll=.3*out;
  const slide=max(emptySlide*span(cycle,0,.215),cycleOut);
  mech=compose(a.rest,0,0,.13*slide)
 }else if(i===2||i===3||i===4){
  const l=cap*(i===4?.0235:.072);
  const feed=(i===2?-1:1)*((n+advance)/cap-.5)*l*.99;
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
  left=handle?at(front,...left):at(front,-.072,-.068,-.317);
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
 if(fitted?.optic){a.glass.shell.draw(m);a.glass.barrel.draw(barrel);fittedGlass(fitted,a,m)}
 else{a.body.draw(m);a.front.draw(barrel)}
 a.mech.draw(mul(m,mech));
 drawHardware(i,a,m,barrel,fitted);
 if(fitted)drawFittings(fitted,a,m);
 if(shot){
  if(magKit)magKit.mesh.draw(barrel);
  loadShells(magKit||a,barrel,old,min(fill,cap),r,mode===2)
 }
 else{
  const mag=M(x,y,z,pitch,yaw,roll),mx=mul(m,mag);
  if(!magKit?.replace)a.mag.draw(mx);
  if(magKit)magKit.mesh.draw(mx);
  if(n&&rounds)rounds[min(n,rounds.length)-1].draw(mx);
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
 const h=a.hardware;
 if(i===3)return at(m,0,.115,-a.length);
 const tip=h.joint-h.tipScale*(fitted?.muzzle===1?.311:fitted?.muzzle===2?.146:0);
 if(shot){
  const sockets=magKit?.feed||a.feed;
  const bore=sockets[n%sockets.length];
  return at(barrel,bore[0],bore[1],tip-(n===g.cap&&mode===1&&!fitted.muzzle ? .002 : 0))
 }
 return at(m,0,.004,tip)
}
function makePreview(i,angle=0,high=false,canvas=null){
 let w=high?960:360,h=high?365:112;
 if(world.width!==w)world.width=w;if(world.height!==h)world.height=h;gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const a=models[i],g=guns[i],fit=typeof activeFittings==='function'&&activeFittings(i);
 const cap=fit?.capacity||(fit?.mag===1?g.cap+Math.ceil(g.cap/3):g.cap);
 const tip=i===3?.905:-a.hardware.joint+a.hardware.tipScale*(fit?.muzzle===1?.311:fit?.muzzle===2?.146:0);
 const butt=a.hardware.small?(fit?.stock ? .46 : .145):fit?.stock===2?.59:.54;
 const top=fit?.optic===3?.53:fit?.optic ? .46 : max(.232,a.sight+.114);
 const bottom=fit?.mag&&(i===7||i===1)?.506:.37;
 const f=.38,k=max((tip+butt)*(high?1.17:1.1),(top+bottom)*2.95+.18)+.392*(1-abs(sin(1.35+angle)));
 const projM=proj(f,w/h);pass(projM,[0,0,0],1);
 const tr=M(0,(bottom-top)*.5+.015,-k,.096,1.35+angle,.087);
 const m=compose(tr,0,0,(tip-butt)*.5);gunPose(i,m,cap);
 let cn=canvas||document.createElement('canvas');if(!canvas){cn.width=w;cn.height=h}
 let cx=cn.getContext('2d');cx.globalCompositeOperation='copy';cx.drawImage(world,0,0);return high?cn:cn.toDataURL()
}



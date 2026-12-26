// Dead at Dawn • shared, rigid-jointed character rigs. Local +Z is forward.
// Skin, cloth and accessories are baked together by joint. No per-actor geometry.
const [initInfected,drawInfected]=(()=>{
 const rigs=[],ink=0x191521,iron=0x393445,bone=0xffdeac,heat=0xff621c,acid=0xceff52,ice=0x71faff;
 const palette=[
  // face, jacket, trim, trousers, hair
  [0x95b694,0x51697b,0xd34537,0x333245,0x302634],
  [0xb6a181,0xb42437,0xffd28a,0x402a42,0x701828],
  [0x849c89,0xdf7627,0xffe491,0x3c4053,0x3e3431],
  [0xa1ca48,0x358a76,0xcce154,0x26374a,0x183b41],
  [0xb17a87,0x772138,0xf98334,0x33233a,0x3d1d35],
  [0x464459,0x31598f,ice,0x2d324d,0x141927]
 ];
 // Octagonal cross sections, preserving a flat front for graphic facial details.
 const ring=[[-.64,1],[.64,1],[1,.53],[1,-.56],[.58,-1],[-.58,-1],[-1,-.56],[-1,.53]];
 function loft(m,c,sections,em=0){
  let a;
  for(let [y,w,d,z=0,x=0] of sections){
   let b=ring.map(([u,v])=>[x+u*w,y,z+v*d]);
   for(let i=0;i<8;i++){let j=(i+1)%8;if(a)m.quad(a[i],a[j],b[j],b[i],c,em);else if(i>0&&i<7)m.tri(b[0],b[i+1],b[i],c,em)}
   a=b
  }
  for(let i=1;i<7;i++)m.tri(a[0],a[i],a[i+1],c,em);
  return m
 }
 function build(k,far){
  const [skin,coat,trim,pants,hair]=palette[k],runner=k===1,brute=k===2,spit=k===3,boss=k===4,man=k===5,big=brute||boss;
  const w=[.221,.191,.31,.23,.345,.233][k],d=big?.199:.154,armX=w+.033,hip=big?.145:.109;
  const chest=new Mesh(),head=new Mesh(),jaw=new Mesh(),leg=new Mesh(),shin=new Mesh(),arm=new Mesh(),hand=new Mesh(),rifle=new Mesh(),flash=new Mesh();
  const glow=spit?acid:boss?0xff3235:heat,hi=spit?0xffffcb:0xffeb79;
  const skinDark=shade(skin,.60), coatDark=shade(coat,.66);
  const bevel=(m,x,y,z,a,b,c,col,em=0)=>m.bevel(x,y,z,a,b,c,col,min(a,b)*.19,em);
  // Pelvis, coat and shirt all pivot around the hips.
  loft(chest,pants,[[-.104,w*.72,d*.81],[.075,w*.8,d*.86]]);
  loft(chest,coat,[[0,w*.84,d*.88],[.146,w*.8,d*.77],[.41,w,d],[.535,w*.92,d*.85],[.598,w*.54,d*.6]]);
  chest.cyl(0,.591,.017,.109,.17,skinDark,6,.121);
  if(!far){
   loft(chest,ink,[[.01,w*.86,d*.913],[.068,w*.85,d*.91]]);
   chest.box(0,.036,d*.933,.088,.042,.025,0xbf9361);
   for(let side of [-1,1]){
    chest.tri([side*w*.75,.539,d*.63],[side*w*.32,.53,d],[side*.021,.263,d+.003],shade(coat,1.19));
    if(!man)for(let j=0;j<3;j++){
     let x=side*w*(.14+j*.19);
     chest.tri([x,.12,d*.81],[x+side*.072,.075,d*.83],[x+side*.052,-.087-j*.032,d],j===0?coatDark:coat)
    }
   }
   if(k===0){
    chest.tri([-.12,.536,d+.002],[.125,.536,d+.002],[0,.26,d+.005],0xbbad8c);
    chest.box(.012,.46,d+.011,.059,.073,.018,trim,0,0,0,.3);
    chest.quad([-.02,.446,d+.021],[.035,.432,d+.022],[-.049,.107,d+.078],[-.117,.146,d+.082],trim);
    bevel(chest,.129,.326,d+.01,.082,.073,.014,0xb99b73);
    chest.box(.119,.329,d+.02,.036,.009,.005,ink)
   }
   if(runner||brute||man)for(let s of [-1,1]){
    chest.box(s*w*.54,.301,d*.917,brute?.061:.031,.44,.025,trim,0,0,0,-s*.08);
    if(brute)chest.box(s*w*.36,.21,d*.959,.143,.052,.018,trim);
   }
   if(man){
    bevel(chest,0,.317,-.184,.346,.386,.17,ink);
    bevel(chest,0,.337,-.273,.285,.167,.052,iron);
    chest.box(0,.286,-.307,.25,.036,.008,trim,1);
    bevel(chest,0,.325,.15,.335,.287,.104,0x243049);
    for(let i=-1;i<=1;i++){bevel(chest,.093*i,.214,.22,.081,.129,.06,iron);chest.box(.093*i,.232,.255,.08,.027,.012,ink)}
    chest.box(0,.42,.21,.198,.034,.01,trim,1)
   }
  }
  if(spit||boss){
   const v=spit?acid:heat;
   chest.cyl(0,.523,0,w*.95,.144,hair,7,w*1.04);
   for(let s of [-1,1]){
    if(spit){
     chest.tube([s*.14,.2,-.139],[s*.168,.633,-.186],.106,hair,6,.145)
      .tube([s*.162,.55,-.184],[s*.168,.767,-.15],.147,acid,6,.036,1);
     if(!far)for(let j=0;j<3;j++)chest.cyl(s*.15,.362+j*.069,-.155,.116,.022,0x9dcb35,6)
    }else{
     for(let j=0;j<(far?2:4);j++){
      let x=s*(.118+.069*j),y=.523+.019*j;
      chest.tube([x,.376,-.113],[x,y,-.138],.106,hair,5,.124)
       .tube([x,y,-.14],[x+s*(.069+j*.061),1.04-.088*j,-.214],.095,0xffce8a,5,.004)
     }
     if(!far)for(let j=0;j<3;j++)chest.tube([s*.258,.434-.092*j,.123],[s*.062,.348-.085*j,.224],.042,0xc39d87,5,.022);
    }
   }
   loft(chest,v,[[.156,.012,.017,d+.022],[.306,.088,.059,d+.026],[.48,.032,.041,d+.019]],1);
   if(!far)chest.tri([-.034,.325,d+.09],[0,.223,d+.084],[.039,.318,d+.089],hi,1)
  }
  // The skull and bite assembly stay independently articulated near the camera.
  const face=far?chest:head,fy=far?.782:0,fz=far?.084:0;
  if(far){
   face.box(0,fy,fz,.369,.372,.344,man?ink:skin);
   face.box(0,fy+.163,fz,.408,.116,.378,man?coat:brute?trim:hair);
   face.box(0,fy-.017,fz+.187,.329,.101,.032,ink);
   for(let s of [-1,1])face.box(s*.083,fy-.009,fz+.208,.119,.048,.008,man?ice:glow,1,0,0,s*.21);
   if(!man)face.box(0,fy-.119,fz+.18,.16,.047,.019,bone);
   if(man)face.box(0,fy+.101,fz,.411,.047,.393,ice,1)
  }else{
   loft(head,skin,[[-.147,.124,.126,.016],[-.074,.192,.17],[.112,.204,.176],[.179,.169,.142],[.206,.101,.107]]);
   for(let s of [-1,1]){
    head.cyl(s*.199,-.037,-.001,.04,.119,s===1&&!man?skinDark:skin,5,.037);
    if(!man){
     // Hollow sockets, raised temple and a sharp lower lid.
     bevel(head,s*.09,-.01,.173,.148,.113,.032,ink);
     head.box(s*.091,-.003,.196,.112,.056,.011,glow,1,0,0,s*.25);
     head.box(s*.075,-.007,.204,.046,.04,.005,hi,1,0,0,s*.2);
     head.box(s*.091,.056,.198,.183,.042,.04,skinDark,0,0,0,s*.28);
     head.tri([s*.032,-.064,.208],[s*.183,-.021,.205],[s*.14,-.092,.187],skinDark);
     head.tri([s*.116,-.085,.188],[s*.172,-.048,.18],[s*.122,-.118,.184],hair)
    }
   }
   if(man){
    loft(head,ink,[[-.186,.106,.104,.045],[-.082,.151,.176,.054],[.038,.157,.175,.02]]);
    bevel(head,0,.015,.19,.349,.124,.084,0x111420);
    bevel(head,0,.023,.237,.301,.061,.018,ice,1);
    head.box(.07,.026,.251,.094,.041,.01,0xd4ffff,1,0,0,.014);
    for(let s of [-1,1]){
     head.tube([s*.111,-.106,.127],[s*.156,-.113,.218],.073,iron,8,.064)
      .tube([s*.156,-.113,.218],[s*.161,-.113,.23],.045,ink,8);
     head.cyl(.211*s,.012,.013,.049,.149,coat,6)
    }
    loft(head,coat,[[.065,.226,.213],[.179,.216,.195],[.241,.149,.155],[.26,.083,.087]]);
    loft(head,trim,[[.126,.227,.217],[.165,.224,.212]],1);
    bevel(head,0,.091,.174,.427,.044,.174,ink)
   }else{
    head.tri([0,-.008,.215],[-.033,-.074,.212],[.033,-.074,.212],ink,1);
    bevel(head,0,-.125,.15,.227,.117,.074,0x36152a);
    for(let j=-2;j<=2;j++){
     if(j!==1)head.box(.042*j,-.097,.196,.033,.036+(j===-2?.022:0),.022,bone,0,0,0,.083*j);
     if(j!==-1)jaw.box(.038*j,.017,.143,.03,.035,.019,spit?acid:bone)
    }
    bevel(jaw,0,-.024,.052,.235,.066,.181,skinDark);
    if(spit){
     jaw.tube([0,-.043,.056],[0,-.065,.174],.074,acid,7,.069,1);
     jaw.cyl(-.051,-.103,.162,.024,.106,acid,6,.033,1)
    }
    if(brute){
     loft(head,coat,[[.081,.236,.232],[.175,.206,.193],[.241,.133,.149]]);
     head.cyl(0,.085,.025,.264,.039,trim,8);
     bevel(head,0,.186,0,.053,.139,.374,trim)
    }else if(runner){
     for(let j=0;j<6;j++){
      const z=.128-j*.057;
      head.tube([0,.12,z],[-.011,.327-.019*j,z-.086],.077,coat,5,.007)
     }
     head.box(0,.107,.004,.426,.054,.374,trim);
     head.tri([-.202,.093,.163],[-.074,.163,.18],[-.14,.187,.169],0x50233b)
    }else if(spit){
     loft(head,hair,[[.071,.224,.193],[.161,.224,.19],[.255,.151,.144]]);
     head.box(0,.113,.093,.407,.032,.248,acid,1)
    }else if(boss){
     for(let j=-2;j<=2;j++)head.tube([j*.064,.106,-.01],[j*.112,.43-abs(j)*.07,-.12],.077,0xffc59a,6,.004);
     head.tri([0,.19,.186],[-.027,.101,.194],[.027,.101,.194],heat,1)
    }else{
     loft(head,hair,[[.104,.212,.193],[.18,.188,.155],[.249,.124,.12,.015,-.049]]);
     for(let j=-1;j<=1;j++)head.tri([j*.084-.091,.177,.198],[j*.084+.064,.175,.194],[j*.084-.104,.049+(j+1)*.027,.213],hair);
     head.box(.146,.088,.169,.018,.081,.022,0x642538,0,0,0,-.39)
    }
   }
  }
  const foot=new Mesh(),r=big?.117:.085,a=big?.153:.087;
  if(far){
   leg.tube([0,.035,0],[0,-.648,0],r*1.21,pants,5,r*.82);
   leg.box(0,-.65,.036,r*1.86,.117,.254,ink)
  }else{
   leg.cyl(0,-.151,0,r,.41,pants,7,r*1.21);
   bevel(leg,0,-.321,r*.52,r*1.55,.128,r*1.18,brute||man?iron:shade(pants,1.34));
   shin.cyl(0,-.155,0,r*.74,.383,runner?skinDark:pants,7,r);
   shin.cyl(0,-.224,0,r*.98,.21,ink,7,r*1.07);
   shin.cyl(0,-.136,0,r*1.09,.034,runner||brute?trim:iron,7);
   bevel(foot,0,-.017,.044,r*1.98,.116,.267,ink);
   foot.box(0,-.069,.049,r*2,.029,.259,runner?bone:iron);
   foot.box(0,.002,.111,r*1.71,.049,.089,0x453c4c)
  }
  if(man){
   for(let s of [-1,1]){
    let shoulder=[s*armX,0,0],elbow=[s*.306,-.251,.143],grip=s<0?[-.032,-.102,.492]:[.077,-.145,.274];
    rifle.tube(shoulder,elbow,.103,coat,far?5:8,.074).tube(elbow,grip,.088,iron,far?5:7,.067);
    if(!far)rifle.tube(mix(shoulder,elbow,.23),mix(shoulder,elbow,.39),.105,trim,8,.101,1);
    bevel(rifle,...grip,.119,.114,.128,ink)
   }
   bevel(rifle,.041,-.04,.382,.128,.142,.543,ink);
   rifle.tube([.041,-.041,.62],[.041,-.041,.887],.042,iron,7);
   if(!far){
    bevel(rifle,.041,.043,.33,.065,.082,.127,iron);
    bevel(rifle,.041,-.184,.394,.07,.182,.12,ink);
    rifle.tube([.041,.045,.399],[.041,.045,.406],.022,heat,6,.022,1);
    for(let j=0;j<4;j++)rifle.cyl(.041,-.043,.514+j*.032,.065,.103,coat,6);
    rifle.tube([.041,-.041,.834],[.041,-.041,.904],.057,ink,8)
   }
   flash.tube([.041,-.041,.89],[.041,-.041,1.206],.095,heat,6,.001,1);
   for(let j=0;j<6;j++)flash.tube([.041,-.041,.897],[.041+.147*cos(j*T/6),-.041+.147*sin(j*T/6),1.13],.063,0xffefab,4,.002,1)
  }else{
   arm.cyl(0,-.126,0,a*.87,.399,coat,far?5:7,a*1.21);
   if(!far){
    arm.cyl(0,-.205,0,a*1.014,.066,brute||runner?trim:coatDark,7);
    if(boss)arm.tube([.023,.03,.012],[.151,.259,-.058],.092,bone,6,.003);
    arm.tri([a*.89,-.161,.049],[a*.479,-.255,.062],[a*.974,-.357,.058],coat)
   }
   let h=far?arm:hand,o=far?-.301:0;
   h.tube([0,o+.024,0],[0,o-.278,0],big?a*1.12:a*.88,skin,far?5:7,a*.75);
   if(!far&&big)for(let j=0;j<2;j++)h.cyl(0,-.107-.067*j,0,a*1.04,.047,hair,7);
   const palm=big?.211:.145;
   h.box(0,o-.304,.008,palm,.136,palm*.67,skin);
   if(!far)for(let j=-1;j<=1;j++){
    let x=palm*j*.31,tip=[x*1.35,o-.481+abs(j)*.034,.061];
    h.tube([x,o-.334,.008],tip,palm*.156,skinDark,5,palm*.117)
     .tube(tip,[x*1.25,tip[1]-.025,.129],palm*.115,spit?acid:bone,5,.001)
   }
  }
  const rig={hip,armX};
  for(let [name,m] of Object.entries({chest,head,jaw,leg,shin,foot,arm,hand,rifle,flash}))if(m.data.length)rig[name]=m.bake();
  return rig
 }
 function init(){
  if(rigs.length)return;
  for(let k=0;k<palette.length;k++)rigs.push([build(k,false),build(k,true)])
 }
 function draw(e,t,dist,tint=noTint){
  const k=e.kind,runner=k===1,man=k===5,spit=k===3,big=k===2||k===4;
  const size=e.s||1,far=dist>16*size,rig=rigs[k][+far];
  const alpha=span(e.appear??1,0,.235);
  if(alpha<.004)return;
  const a=e.phase||0,speed=[5.2,10.8,4.7,5.43,4.84,8.86][k],step=t*speed+a;
  const move=e.moving?1:0,sw=move*sin(step),lift=move*cos(step),breathe=sin(a+t*2.59);
  const hit=clamp((e.hit||0)/.096),wind=e.wind>0?clamp(1-e.wind/.5):0;
  const drawBack=span(wind,0,.5)*(1-span(wind,.57,.89)),swipe=span(wind,.57,.95);
  const recoil=e.recoil||0,heel=move*(.017-.033*abs(sw)),hip=.705+heel-.038*drawBack;
  const base=M(e.x,e.y||0,e.z,0,e.yaw||0,0,size,alpha*size,size);
  const hips=compose(base,.024*sw,hip,0);
  const tilt=(man?.038:runner?.223:big?.126:.104)+.021*breathe-.245*hit-.17*drawBack+.195*swipe;
  const twist=sw*(man?.046:.114)+drawBack*.264-swipe*.183;
  const trunk=compose(hips,0,0,0,tilt,twist,(man?.022:.061)*sw+(man?0:.027)*breathe);
  rig.chest.draw(trunk,tint);
  if(!far){
   const nod=man?0:.092*sin(a+t*2.2)+.041*sw;
   const hm=compose(trunk,0,.786,man?.042:.073,-tilt*.71+.03*breathe-hit*.36-(spit?.44:.154)*drawBack,(-twist+nod)*.71,nod-.185*hit);
   rig.head.draw(hm,tint);
   if(rig.jaw)rig.jaw.draw(compose(hm,0,-.159,.04,.147+.072*breathe+.32*drawBack+.23*swipe+.178*hit),tint)
  }
  if(man){
   const gun=compose(trunk,0,.46,.043-.087*recoil,-tilt+.33*(1-move*.28)*(1-drawBack)-.343*recoil-.28*swipe,-twist,0);
   rig.rifle.draw(gun,tint);
   if(recoil>.43)rig.flash.draw(gun)
  }
  for(let side=-1;side<=1;side+=2){
   const stride=(runner||man?.273:big?.192:.23)*sw*side;
   const raised=max(0,lift*side)*(runner?.199:man?.142:.096);
   if(far){
    rig.leg.draw(compose(hips,side*rig.hip,raised*.51,0,-stride*1.54,0,side*.039),tint)
   }else{
    // Two-bone leg solve, with the boot on a separate arc to keep the heel planted.
    const down=hip-.084-raised,z=stride+.023*side;
    const len=clamp(hypot(down,z),.15,.677);
    const theta=-atan2(z,down),bend=Math.acos(clamp((len*len+.0136)/(.70*len),-1,1));
    const thigh=theta-bend,calf=theta+Math.acos(clamp((len*len-.0136)/(.66*len),-1,1));
    const x=side*rig.hip;
    rig.leg.draw(compose(hips,x,0,0,thigh),tint);
    rig.shin.draw(compose(hips,x,-.35*cos(thigh),-.35*sin(thigh),calf),tint);
    rig.foot.draw(compose(base,.024*sw+x,.084+raised,z,.69*raised,side*.11),tint)
   }
   if(!man){
    const up=spit?.24:big?.41:runner?.47:.862;
    const pitch=-up+(runner?.87:.364)*sw*side+(runner?0:.13)*side+.049*breathe-.39*hit-1.14*drawBack-.61*swipe;
    const roll=side*(.15+.435*drawBack+.048*breathe);
    const shoulder=compose(trunk,side*rig.armX,.464,.013,pitch-(far?.228:0),-.113*side,roll,side,1,1);
    rig.arm.draw(shoulder,tint);
    if(!far)rig.hand.draw(compose(shoulder,0,-.293,0,-(runner?.965:.397)-.116*breathe-.234*drawBack+.26*swipe),tint)
   }
  }
 }
 return [init,draw]
})();

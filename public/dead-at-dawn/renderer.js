'use strict';
const $=s=>document.querySelector(s), world=$('#world'),hud=$('#hud'),ctx=hud.getContext('2d');
const PI=Math.PI,T=2*PI,{sin,cos,atan2,hypot,abs,min,max,sqrt,pow,random,floor}=Math;
const clamp=(n,a=0,b=1)=>max(a,min(b,n)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>(t=clamp(t),t*t*(3-2*t)),span=(n,a,b)=>smooth((n-a)/(b-a)),rnd=(a,b)=>a+random()*(b-a),pick=a=>a[floor(random()*a.length)];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],times=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>times(a,1/(sqrt(dot(a,a))||1)),mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
function M(x=0,y=0,z=0,a=0,b=0,c=0,s=1,u=s,v=s){
 let A=cos(a),B=sin(a),C=cos(b),D=sin(b),E=cos(c),F=sin(c);
 return new Float32Array([(C*E+D*B*F)*s,A*F*s,(C*B*F-D*E)*s,0,(D*B*E-C*F)*u,A*E*u,(D*F+C*B*E)*u,0,D*A*v,-B*v,A*C*v,0,x,y,z,1])
}
const I=M();
function mul(a,b){let m=new Float32Array(16);for(let i=0;i<16;i+=4)for(let k=0;k<4;k++)m[i+k]=a[k]*b[i]+a[k+4]*b[i+1]+a[k+8]*b[i+2]+a[k+12]*b[i+3];return m}
const at=(m,x,y,z)=>[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
const compose=(p,...args)=>mul(p,M(...args));
function proj(fov,aspect,near=.025,far=180){let f=1/Math.tan(fov*.5);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0])}
function axis(a,b,r,ry=r){
 const z=norm(sub(b,a)),x=norm(cross(abs(z[1])>.98?[1,0,0]:[0,1,0],z)),y=cross(z,x);
 return new Float32Array([...times(x,r),0,...times(y,ry),0,...sub(b,a),0,...mix(a,b,.5),1])
}
const cols=new Map();
function col(v){if(typeof v!='number')return v;if(!cols.has(v))cols.set(v,[((v>>16)&255)/255,((v>>8)&255)/255,(v&255)/255]);return cols.get(v)}
function shade(c,s){return times(col(c),s)}
const gl=world.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:false,powerPreference:'high-performance'})||world.getContext('webgl',{alpha:true,antialias:true});
let W=innerWidth,H=innerHeight,ratio=W/H,dpr=1,renderScale=1,viewProj,draws=0,verts=0;
function resizeGL(scale){renderScale=scale;let w=Math.round(W*scale),h=Math.round(H*scale);if(world.width!==w)world.width=w;if(world.height!==h)world.height=h;if(gl)gl.viewport(0,0,world.width,world.height)}
function resize(){W=innerWidth;H=innerHeight;ratio=W/H;dpr=min(devicePixelRatio||1,1.6,2200/W);hud.width=W*dpr;hud.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);resizeGL(min(devicePixelRatio||1,1.35,sqrt(2280000/(W*H))))}
resize();window.addEventListener('resize',resize);
function program(vs,fs,names){
 let p=gl.createProgram();for(let [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){let s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s)}
 ;['pos','nor','color','em'].forEach((n,i)=>gl.bindAttribLocation(p,i,n));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 let obj={p};for(let n of names.split(' '))obj[n]=gl.getUniformLocation(p,n);return obj
}
let sh,sky,quad;
// Periodic fBm, differentiated across wrapped boundaries. Material maps are
// generated once per context and shared by props, actors and the armory.
function makeSurfaceMaps(){
 if(!gl.createTexture)return null;
 const heightTex=gl.createTexture();
 if(!heightTex)return null;
 const tex=[heightTex,gl.createTexture(),gl.createTexture()];
 if(!tex[1]||!tex[2])return null;
 let seed=453021;
 const unit=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const n=128,total=n*n,bytes=()=>new Uint8Array(total*4);
 const normal=bytes(),rough=bytes(),mist=bytes(),height=new Float32Array(total);
 const byte=x=>Math.round(255*clamp(x));
 const lattice=Float32Array.from({length:total},unit);
 function value(x,y,d,offset=0){
  const i=floor(x),j=floor(y),u=smooth(x-i),v=smooth(y-j),mask=d-1;
  const a=(j&mask)*n,b=((j+1)&mask)*n,l=(i+offset)&mask,r=(i+offset+1)&mask;
  return lerp(lerp(lattice[a+l],lattice[a+r],u),lerp(lattice[b+l],lattice[b+r],u),v)
 }
 for(let i=0;i<total;i++){
  let x=(i%128)/n,y=floor(i/n)/n;
  const broad=value(4*x,4*y,4),p=value(x*8,y*8,8,3),q=value(x*16,y*16,16,9);
  const chip=value(x*32,y*32,32),fleck=value(x*64,y*64,64),fine=unit();
  const grain=.35*p+.25*q+.22*chip+.1*fleck+.08*fine;
  const pores=span(grain,.58,.82),h=.29*p+.24*q+.24*chip+.13*fleck+.1*fine-.14*pores;
  height[i]=h;
  const j=i*4;
  rough[j]=byte(.18+grain*.63+pores*.27+(fine-.5)*.12);
  rough[j+1]=byte(grain);rough[j+2]=byte(pores);rough[j+3]=255;
  mist[j]=byte(.52*broad+.27*p+.134*q+.056*chip+.02*fleck);
  mist[j+1]=byte(.57*p+.31*q+.12*chip);mist[j+2]=byte(fine);mist[j+3]=255
 }
 for(let i=0;i<total;i++){
  const r=i&-128,x=i&127;
  const dx=3.65*(height[r+((x-1)&127)]-height[r+((x+1)&127)]);
  const dy=3.65*(height[(i-n)&(total-1)]-height[(i+n)&(total-1)]);
  const inv=1/sqrt(1+dx*dx+dy*dy),j=i*4;
  normal[j]=byte(.5+.5*dx*inv);normal[j+1]=byte(.5+.5*dy*inv);
  normal[j+2]=byte(.5+.5*inv);normal[j+3]=byte(height[i])
 }
 [normal,rough,mist].forEach((buf,i)=>{
  gl.activeTexture(gl.TEXTURE0+2+i);gl.bindTexture(gl.TEXTURE_2D,tex[i]);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,buf);
  gl.generateMipmap(gl.TEXTURE_2D)
 });
 gl.activeTexture(gl.TEXTURE0);
 return tex
}
let materialMaps;
function useSurfaceMaps(p){
 const useFilm=opts.film!==false,fast=opts.quality==='Performance';
 gl.uniform1f(p.film,useFilm?1:0);
 gl.uniform1f(p.detail,materialMaps&&useFilm&&!fast?1:0);
 if(materialMaps){
  for(let i=p===sky?2:0;i<3;i++){
   gl.activeTexture(gl.TEXTURE0+2+i);gl.bindTexture(gl.TEXTURE_2D,materialMaps[i])
  }
  if(p===sh){gl.uniform1i(p.normalMap,2);gl.uniform1i(p.roughnessMap,3)}
  gl.uniform1i(p.atmosphereMap,4);gl.activeTexture(gl.TEXTURE0)
 }
}
const dawnCurve=`
 vec3 acesDawn(vec3 x){
  vec3 p=max(x,vec3(0.));
  vec3 f=(p*(2.51*p+.03))/(p*(2.43*p+.59)+.14);
  return sqrt(clamp(f,0.,1.));
 }
`;
if(gl){
 sh=program(`
 attribute vec3 pos,nor,color;attribute float em;
 uniform mat4 vp,model;uniform float style;
 varying vec3 wp,vN;
 varying vec4 vC,vT;
 varying vec2 vUv;
 void main(){
  wp=(model*vec4(pos,1.)).xyz;
  gl_Position=vp*vec4(wp,1.);
  vec3 n=dot(nor,nor)>.0001?normalize(nor):vec3(0.,1.,0.);
  mat3 m=mat3(model);
  vec3 lengths=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
  vN=normalize(m*(n/max(lengths,vec3(.000001))));
  vec3 t=normalize(cross(abs(n.y)>.78?vec3(0.,0.,1.):vec3(0.,1.,0.),n));
  vec3 b=cross(n,t);
  vT=vec4(normalize(m*t),sign(dot(cross(m[0],m[1]),m[2])));
  vC=vec4(color,em);
  // Lock microstructure to local geometry. Animated hands and drums don't swim.
  vUv=vec2(dot(pos,t),dot(pos,b))*(style>.5?4.5:(em>2.5?2.6:.585));
 }`,`precision highp float;
 uniform vec3 eye,flare,ink,skyTint;
 uniform float style,flash,detail,film,uTime;
 uniform sampler2D normalMap,roughnessMap,atmosphereMap;
 varying vec3 wp,vN;
 varying vec4 vC,vT;
 varying vec2 vUv;
 ${dawnCurve}
 ${typeof shadowShader==='string'?shadowShader:'vec2 sunlight(vec3 p){return vec2(1.);}'}
 void main(){
  vec3 V=eye-wp;
  float d=max(length(V),.0001);
  V/=d;
  vec3 N=normalize(vN);
  vec3 base=vC.rgb;
  float metal=step(1.5,vC.w)*(1.-step(2.5,vC.w));
  float skin=step(2.5,vC.w);
  float emissive=step(.5,vC.w)*(1.-step(1.5,vC.w));
  float sunMask=1.;
  float ao=1.;
  vec3 sunAxis=normalize(vec3(.42,.497,-1.));
  bool viewmodel=style>.5;
  if(!viewmodel){
   vec2 lightField=sunlight(wp);
   sunMask=lightField.x;ao=mix(.57,1.,lightField.y);
  }
  vec3 L=viewmodel?normalize(vec3(-.54,.74,.46)):sunAxis;
  vec3 off=wp-flare;
  float facing=max(dot(N,L),0.);
  vec3 c;
  if(film>.5){
   float roughness=mix(.72,.32,metal);
   if(detail>.5){
    vec3 material=texture2D(roughnessMap,vUv).rgb;
    vec3 bump=texture2D(normalMap,vUv).rgb*2.-1.;
    float w=(1.-smoothstep(12.,32.,d))*(1.-emissive);
    vec3 tangent=normalize(vT.xyz);
    vec3 bitangent=cross(N,tangent)*vT.w;
    float scale=mix(.36,.126,metal)*w*(viewmodel?.61:1.);
    N=normalize(N*max(bump.z,.75)+scale*(bump.x*tangent+bump.y*bitangent));
    roughness=clamp(roughness+(material.r-.48)*.63*w,.19,.94);
    base*=1.+((material.g-.5)*.44-material.b*.09)*w;
   }
   vec3 H=normalize(L+V+vec3(.00001));
   float nDotL=dot(N,L),nDotV=clamp(dot(N,V),0.,1.);
   float edge=1.-nDotV,fr=edge*edge*edge*edge*edge;
   float rough2=roughness*roughness;
   float exponent=2./max(.012,rough2*rough2)-2.;
   float lobe=pow(max(0.,dot(N,H)),exponent)*(.18+exponent*.012);
   vec3 f0=mix(vec3(.039),base*base*.76,metal);
   vec3 fresnel=f0+(1.-f0)*fr;
   float key=max(nDotL,0.)*sunMask;
   float wrap=clamp((nDotL+.54)/1.54,0.,1.)*sunMask;
   vec3 ambient=mix(vec3(.32,.211,.245),vec3(.56,.54,.71),.5+.5*N.y);
   if(viewmodel)ambient=vec3(.429,.389,.467);
   vec3 warm=viewmodel?vec3(.991,.927,.822):vec3(1.21,.807,.49);
   vec3 diffuse=base*base*(ambient*ao+warm*mix(key,wrap,.48*skin));
   // Wrapped skin diffuse and warm transmission around the thinner silhouette.
   float transmitted=skin*max(-nDotL,0.)*sunMask*(.17+.83*edge*edge);
   diffuse+=base*vec3(.41,.101,.043)*transmitted;
   vec3 reflection=fresnel*warm*(key*lobe);
   float skyLight=clamp(.5+reflect(-V,N).y*.5,0.,1.);
   reflection+=fresnel*mix(vec3(.103,.037,.035),vec3(.29,.298,.42),skyLight)*(1.-rough2)*ao;
   vec3 rim=vec3(.41,.195,.068)*fr*(.22+.75*max(dot(sunAxis,N),0.))*sunMask;
   vec3 radiance=diffuse+reflection+rim;
   radiance+=flash*vec3(1.,.375,.082)*(viewmodel?.37*(.32+max(0.,N.y)):2.6/(1.+dot(off,off)*.65));
   c=acesDawn(radiance);
   c=mix(c,base,emissive);
  }else{
   c=base*((viewmodel?vec3(.6,.525,.61):vec3(.76,.68,.79))*ao+facing*sunMask*vec3(.537,.484,.423));
   c+=vec3(1.,.48,.14)*flash*(viewmodel?.39:2.6/(1.+dot(off,off)*.48));
   c=mix(c,base,emissive);
  }
  c=mix(c,ink,max(ink.r,max(ink.g,ink.b))*.92);
  if(!viewmodel){
   if(film>.5){
    // Closed-form integral of exponential height extinction along the sightline.
    float dh=clamp((wp.y-eye.y)*.126,-2.5,10.);
    float integral=abs(dh)<.002?1.-.5*dh:(1.-exp(-dh))/dh;
    float density=.0067+.012*exp(-.126*max(-2.,eye.y))*integral;
    if(detail>.5){
     vec2 sampleXZ=mix(eye.xz,wp.xz,.67);
     float bank=texture2D(atmosphereMap,sampleXZ*.018+uTime*vec2(.004,.0016)).r;
     density*=.62+.75*bank;
    }
    float transmission=exp(-max(d-2.,0.)*density);
    float ray=max(0.,dot(-V,sunAxis));
    vec3 haze=mix(vec3(.501,.267,.353),vec3(.29,.148,.312),smoothstep(8.,49.,wp.y))+skyTint*.59;
    haze+=vec3(.51,.279,.112)*pow(ray,7.);
    c=mix(haze,c,transmission);
   }else c=mix(c,vec3(.461,.244,.341)+skyTint*.59,smoothstep(3.,55.,d)*.58);
  }
  gl_FragColor=vec4(c,1.);
 }`,'vp model eye flare flash ink style normalMap roughnessMap atmosphereMap detail film uTime skyTint');
 sky=program(`attribute vec3 pos;varying vec2 uv;void main(){uv=pos.xy;gl_Position=vec4(pos.xy,.999,1.);}`,`precision highp float;
 varying vec2 uv;uniform mat4 rot;uniform vec2 lens;uniform float time,film,detail;uniform vec3 skyTint;
 uniform sampler2D atmosphereMap;
 void main(){
  vec3 r=normalize(mat3(rot)*vec3(uv*lens,-1.));
  float y=max(0.,r.y);
  vec3 c=mix(vec3(1.,.468,.243),vec3(.794,.141,.218),smoothstep(0.,.411,y));
  c=mix(c,vec3(.116,.059,.219),smoothstep(.287,.97,y));
  vec3 dir=normalize(vec3(.42,.497,-1.));
  float d=distance(r,dir);
  float halo=exp(-3.62*d),disc=1.-smoothstep(.144,.147,d);
  float cloud;
  if(detail>.5){
   vec2 flow=r.xz/(.25+y)*.27+time*vec2(-.0041,.00071);
   vec2 bank=texture2D(atmosphereMap,flow).rg;
   float wisps=texture2D(atmosphereMap,flow*2.83+time*vec2(-.0024,0.)).r;
   cloud=.61*bank.r+.19*bank.g+.20*wisps;
  }else{
   cloud=.448+.109*sin(r.x*17.+r.z*16.+time*.11+sin(y*31.))+.048*sin(r.x*37.-r.z*11.);
  }
  float w=smoothstep(.03,.264,y);
  float overcast=(.39*smoothstep(.458,.548,cloud)+.417*smoothstep(.56,.64,cloud))*w;
  vec3 shade=mix(vec3(.445,.098,.205),vec3(.14,.077,.204),smoothstep(.22,.86,y));
  c+=skyTint*(1.-.45*y);
  shade+=skyTint*.72;
  c+=vec3(.62,.419,.171)*halo;
  c=mix(c,vec3(1.,.923,.688),disc);
  c=mix(c,shade,overcast*(1.-.503*disc));
  c+=film*vec3(1.,.49,.122)*halo*(.11+.36*overcast);
  gl_FragColor=vec4(c,1.);
 }`,'rot lens time atmosphereMap film detail skyTint');
 quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 materialMaps=makeSurfaceMaps();
 if(typeof prepareShadows==='function')prepareShadows()
}
// Chapter light affects only sky and distant fog. Viewmodels and the
// other game modes keep their original exposure.
const abbeyTints=[[0,0,0],[-.48,.16,.49],[.146,.035,-.109],[-.217,-.042,.385],[.17,.278,.104]];
function beginSky(yaw,pitch,fov,t){
 draws=verts=0;gl.disable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(sky.p);useSurfaceMaps(sky);gl.bindBuffer(gl.ARRAY_BUFFER,quad);
 for(let i=1;i<=3;i++)gl.disableVertexAttribArray(i);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 gl.uniformMatrix4fv(sky.rot,false,M(0,0,0,pitch,-yaw));let k=Math.tan(fov/2);gl.uniform2f(sky.lens,ratio*k,k);gl.uniform1f(sky.time,t);gl.uniform3fv(sky.skyTint,siege?abbeyTints[floor((wave-1)/10)]:noTint);gl.drawArrays(gl.TRIANGLES,0,3)
}
function pass(vp,eye,style=0,flash=0,flare=eye){
 gl.useProgram(sh.p);
 if(typeof bindShadows==='function')bindShadows();
 useSurfaceMaps(sh);gl.uniform1f(sh.uTime,time);gl.uniform3fv(sh.skyTint,siege&&!style?abbeyTints[floor((wave-1)/10)]:noTint);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);for(let i=0;i<4;i++)gl.enableVertexAttribArray(i);
 gl.uniformMatrix4fv(sh.vp,false,vp);gl.uniform3fv(sh.eye,eye);gl.uniform3fv(sh.flare,flare);gl.uniform1f(sh.flash,flash);gl.uniform1f(sh.style,style)
}
const skinPigments=new Set([0x95b694,0xb6a181,0x849c89,0xa1ca48,0xb17a87]);
const noTint=[0,0,0];
class Mesh{
 constructor(){this.data=[];this.len=0}
 tri(a,b,c,color,e=0,n=null){
 if(!e&&skinPigments.has(color))e=3;
 let v=col(color),N=n||norm(cross(sub(b,a),sub(c,a)));
 for(let p of [a,b,c])this.data.push(...p,...N,...v,e);return this}
 quad(a,b,c,d,v,e=0){let n=norm(cross(sub(b,a),sub(c,a)));this.tri(a,b,c,v,e,n);this.tri(a,c,d,v,e,n);return this}
 box(x,y,z,w,h,l,v,e=0,rx=0,ry=0,rz=0){
 let m=M(x,y,z,rx,ry,rz,w*.5,h*.5,l*.5),p=corner.map(a=>at(m,...a));
 for(let f of boxFaces)this.quad(p[f[0]],p[f[1]],p[f[2]],p[f[3]],v,e);return this}
 // Convex extrusions run from back to front along the local z axis.
 extrude(points,m,v,e=0,top=1){
 let a=points.map(([x,y])=>at(m,x,y,-.5)),b=points.map(([x,y])=>at(m,x*top,y*top,.5));
 for(let i=0;i<a.length;i++){let j=(i+1)%a.length;this.quad(a[i],a[j],b[j],b[i],v,e);if(i>0&&j){this.tri(b[0],b[i],b[j],v,e);this.tri(a[0],a[j],a[i],v,e)}}return this}
 tube(a,b,r,v,n=10,end=r,e=0){return this.extrude(circle(n),axis(a,b,r),v,e,end/r)}
 cyl(x,y,z,r,h,v,n=10,r2=r,e=0){return this.tube([x,y-h*.5,z],[x,y+h*.5,z],r,v,n,r2,e)}
 round(x,y,z,rx,ry,rz,color,e=0,n=8){
 for(let j=0;j<5;j++){let a=(j/5-.5)*PI,b=a+.2*PI;
 let f=(t,q)=>[x+rx*cos(q)*cos(t),y+ry*sin(q),z+rz*cos(q)*sin(t)];
 for(let i=0;i<n;i++){let t=i*T/n,u=t+T/n;this.quad(f(t,a),f(t,b),f(u,b),f(u,a),color,e)}}return this}
 bevel(x,y,z,w,h,d,v,b=.02,e=0){
 let a=w/2,c=h/2;b=min(a*.8,c*.8,b);
 return this.extrude([[-a+b,-c],[a-b,-c],[a,-c+b],[a,c-b],[a-b,c],[-a+b,c],[-a,c-b],[-a,-c+b]],M(x,y,z,0,0,0,1,1,d),v,e)}
 bake(){
 this.len=this.data.length/10;if(!gl)return this;
 this.buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.data),gl.STATIC_DRAW);this.data=null;return this}
 draw(m=I,tint=noTint){if(!this.len)return;gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);
 for(let i=0;i<4;i++)gl.vertexAttribPointer(i,i===3?1:3,gl.FLOAT,false,40,i*12);
 gl.uniform3fv(sh.ink,tint);gl.uniformMatrix4fv(sh.model,false,m);gl.drawArrays(gl.TRIANGLES,0,this.len);draws++;verts+=this.len}
}
const corner=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],boxFaces=[[0,3,2,1],[4,5,6,7],[1,2,6,5],[0,4,7,3],[3,7,6,2],[0,1,5,4]],circles={};
function circle(n){return circles[n]||(circles[n]=Array.from({length:n},(_,i)=>[cos(i*T/n),sin(i*T/n)]))}
function project(vp,p){let w=vp[3]*p[0]+vp[7]*p[1]+vp[11]*p[2]+vp[15];if(w<.025)return null;let a=at(vp,...p);return [(1+a[0]/w)*W*.5,(1-a[1]/w)*H*.5,w]}

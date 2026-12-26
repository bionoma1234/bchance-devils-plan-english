// Dawnport water. Street puddles and the lower harbor share one surface shader.
// Each visible plane owns a small, independently throttled reflection target.
const [initWater,updateWater,renderWater,waterRipple,inPuddle]=(()=>{
 let started=false,shader=null,layers=[],vao=null,scope=null,field=null,street=null,bay=null;
 let active=false,seed=4007,stepAt=-2,lastTime=-1,ringId=0;
 const outlines=[];
 const pulses=new Float32Array(16),rng=()=> (seed=seed*16807%2147483647)/2147483647;
 // The reflection camera is the view reflected through y=h. Flipping its vertical
 // clip axis makes the normal sky draw at -pitch agree with the mirrored geometry.
 // Replacing near depth by a scaled distance to the plane clips the original floor.
 function mirror(vp,h){
  const q=mul(vp,M(0,2*h,0,0,0,0,1,-1,1));
  for(let i=0;i<16;i+=4){q[i+1]*=-1;q[i+2]=-q[i+3]}
  q[6]+=.68;q[14]-=.68*h;
  return q
 }
 const vs=`
 attribute vec3 pos;
 uniform mat4 vp,reflectionVP;
 uniform float level;
 varying vec3 surface;
 varying vec3 mirrorCoord;
 void main(){
  vec4 p=vec4(pos.x,level,pos.y,1.);
  vec4 q=reflectionVP*p;
  mirrorCoord=vec3(q.xy*.5+q.w*.5,q.w);
  surface=pos;
  gl_Position=vp*p;
 }`;
 const fs=`precision highp float;
 uniform sampler2D reflectionMap,current;
 uniform float t,level,strength,sea;
 uniform vec3 viewer;
 uniform vec4 pulse[4];
 varying vec3 surface;
 varying vec3 mirrorCoord;
 void main(){
  vec2 p=surface.xy;
  vec3 v=viewer-vec3(p.x,level,p.y);
  float d=length(v);v/=max(d,.01);
  float nearWater=1.-smoothstep(6.,23.,d);
  vec2 q=p*(.216-.116*sea);
  vec2 slow=vec2(.021,-.025)*t;
  vec4 a=texture2D(current,q+slow);
  vec4 b=texture2D(current,q.yx*1.37+.072*a.gb-slow*1.22);
  vec2 whorl=(a.gb+b.bg-1.)*.79;
  vec2 phase=vec2(dot(p,vec2(5.9,2.1)),dot(p,vec2(-3.2,9.5)))+vec2(1.42,-1.66)*t;
  vec2 slope=whorl+sin(phase+whorl*1.7)*.21;
  // Thin wind combs and occasional capillary rings from falling droplets.
  vec2 cell=p*.76;
  float hash=fract(dot(floor(cell),vec2(.233761,.463519)));
  float age=fract(t*.473+hash*7.92);
  vec2 dr=fract(cell)-vec2(.28+.44*hash,.28+.44*fract(hash*31.));
  float rad=length(dr);
  float rings=sin((rad-.266*age)*144.)*(1.-smoothstep(.009,.052,abs(rad-.266*age)))*(.88-age*.86)*smoothstep(0.,.1,age);
  rings*=nearWater*step(.51,hash);
  slope+=rings*dr/max(.02,rad);
  if(nearWater>.1){
   for(int i=0;i<4;i++){
    vec4 s=pulse[i];float elapsed=t-s.z;
    if(elapsed>=0.&&elapsed<1.23&&s.w>0.){
     vec2 u=p-s.xy;float l=length(u),k=l-elapsed*1.69;
     float wave=sin(k*37.)*(1.-smoothstep(.0,.26,abs(k)))*(1.-smoothstep(.05,1.2,elapsed))*s.w;
     slope+=wave*u/max(.01,l);rings+=wave;
    }
   }
  }
  float beach=clamp(surface.z+(a.g+b.b-1.)*.107,0.,1.);
  float edge=(1.-smoothstep(.0,.17,beach))*(1.-sea);
  float cutoff=1.-smoothstep(23.,49.,d);
  float openSea=mix(cutoff,1.,sea);
  vec3 n=normalize(vec3(slope.x*(.071+.097*sea),1.,slope.y*(.071+.097*sea)));
  vec3 r=reflect(-v,n);
  float fres=pow(1.-clamp(dot(n,v),0.,1.),3.);
  vec2 uv=mirrorCoord.xy/max(.001,mirrorCoord.z);
  float border=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  float hasImage=strength*smoothstep(0.,.036,border)*step(.01,mirrorCoord.z);
  vec2 distortion=(.009+.016*sea)*slope*(.28+.72*nearWater+.24*sea);
  distortion.y*=1.57;
  vec3 image=texture2D(reflectionMap,clamp(uv+distortion,.002,.998)).rgb;
  vec3 sky=mix(vec3(.83,.33,.27),vec3(.195,.096,.265),smoothstep(.0,.79,r.y));
  vec3 env=mix(sky,image,hasImage);
  vec3 bed=mix(vec3(.072,.115,.158),vec3(.026,.164,.204),sea);
  // Two advected interference scales with domain warping focus the light on
  // shallow ground. Attenuation removes shimmer toward the distant horizon.
  float net=texture2D(current,q*.84+.126*b.bg-slow*.82).r;
  float caustic=pow(clamp(net*.94+b.r*.56,0.,1.),2.)*(.33+.67*a.a);
  float gleam=pow(max(0.,dot(r,normalize(vec3(.42,.497,-1.)))),115.);
  float spec=clamp(.36+.56*fres+.18*(1.-v.y),.34,.93);
  vec3 c=mix(bed,env*vec3(.96,1.,1.04),spec);
  c+=vec3(.29,.74,.78)*caustic*(.035+.22*nearWater+.059*sea)*(1.-.65*fres);
  c+=vec3(1.,.63,.27)*gleam*(.13+.41*a.g);
  c+=vec3(.57,.69,.74)*max(0.,rings)*.23;
  c=mix(c,vec3(.20,.12,.175),edge*.54);
  c+=vec3(1.,.67,.41)*.19*edge*step(.62,a.a);
  gl_FragColor=vec4(c,openSea*mix(.77+.12*fres,1.,sea)*smoothstep(.0,.075,beach));
 }`;
 // Periodic Voronoi focal ridges and a smooth slope field. Calculated only once.
 function makeField(){
  let p=new Uint8Array(128*128*4),j=0;
  const centers=Array.from({length:64},()=>[.12+.76*rng(),.12+.76*rng()]);
  for(let z=0;z<128;z++)for(let x=0;x<128;x++){
   let u=x/16,v=z/16,ix=x>>4,iz=z>>4,f=999,g=999;
   for(let l=iz-1;l<=iz+1;l++)for(let k=ix-1;k<=ix+1;k++){
    let o=centers[(l&7)*8+(k&7)],d=(u-k-o[0])**2+(v-l-o[1])**2;
    if(d<f){g=f;f=d}else if(d<g)g=d
   }
   u*=T/8;v*=T/8;
   p[j++]=255*Math.exp(-10*(Math.sqrt(g)-Math.sqrt(f)));
   p[j++]=127+63*sin(3*u+2*v+.81*cos(v*4))+42*sin(v*9-u*5)+21*cos(u*17+v*6);
   p[j++]=127+65*cos(v*4-u+.94*sin(3*u))+40*sin(8*u+5*v)+21*sin(v*11-u*7);
   p[j++]=127+69*sin(v*2+u*3)+54*cos(2*u-v*4)
  }
  const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,128,128,0,gl.RGBA,gl.UNSIGNED_BYTE,p);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);return tx
 }
 function layer(h,fb){
  return {h,fb,depth:gl.createRenderbuffer(),tex:gl.createTexture(),points:[],bounds:[],buf:gl.createBuffer(),w:0,hp:0,last:-5,transform:I,eye:[0,0,0],live:false,ok:false}
 }
 function pool(x,z,rx,rz,rotation=0){
  let count=rx+rz>2.4?32:14,phi=rng()*T,spin=rng()*T,c=cos(rotation),s=sin(rotation);
  let contour=[];
  street.bounds.push([x,z,max(rx,rz)*1.27]);
  for(let i=0;i<count;i++){
   let a=i*T/count,d=.911+.097*sin(a*3+phi)+.086*cos(a*5+spin)+.113*rng();
   let u=rx*cos(a)*d,v=rz*sin(a)*d;
   contour.push([x+c*u+s*v,z+c*v-s*u,0])
  }
  outlines.push({x,z,r2:(max(rx,rz)*1.27)**2,contour});
  for(let i=0;i<count;i++)street.points.push(x,z,1,...contour[i],...contour[(i+1)%count])
 }
 function geometry(){
  for(let [x,z,a,b,t] of [
   [-.87,8.53,3.08,1.49,-.32],[1.66,10.32,1.88,.54,.16],[-3.66,2.85,1.1,2.43,.83],
   [2.16,-2.14,2.21,1.09,-.5],[-2.8,-4.95,1.82,.62,.04],[3.55,5.6,.8,1.43,-.4],
   [-.88,18.58,3.01,1.72,.33],[.11,28.36,2.22,1.21,0],[-3.06,35.33,1.69,.87,.56],
   [2.8,-26.9,3.71,1.34,.23],[4.39,-18.82,2.2,1.09,.12],[-9.38,-2.03,2.4,1.19,-.21],
   [-27.92,13.9,3.63,1.85,.32],[-31.1,24.5,3.25,.98,.52],[-23.6,-20.9,1.77,1.01,.25],
   [-30.4,-24.37,2.04,.73,.12],[-32.14,30.52,1.28,2.44,.65],[-35.77,12.24,2.44,1.29,0],
   [28.4,-22,3.07,2.47,.35],[20.98,-27,1.37,2.22,-.65],[39.6,-27.5,1.74,5.5,0],
   [31.75,1.18,5.75,2.62,-.19],[37.22,2.74,3.01,2.69,.29],[39.78,14.11,1.58,4.5,0],
   [23.98,30.67,3.35,1.73,-.73],[31.12,26.82,4.01,1.88,.03],[12.16,1.1,2.37,.84,.48]
  ])pool(x,z,a,b,t);
  for(let d of [-1,1])for(let i=-5;i<=5;i++){
   pool(d*16+rng()*3-1.5,i*7.21,.57+rng()*1.31,1.31+rng()*2.18,rng()*.5-.25);
   pool(i*7.48,d*17+rng()*3.6-1.8,1.49+rng()*2.08,.48+rng()*1.08,rng()*.42-.21)
  }
  for(let i=0;i<82;i++)pool(rng()*81-40.5,rng()*81-40.5,.26+rng()*.98,.17+rng()*.38,rng()*T);
  bay.points=[46,-60,1,46,60,1,98,60,1,46,-60,1,98,60,1,98,-60,1];
  for(let w of layers){
   gl.bindBuffer(gl.ARRAY_BUFFER,w.buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(w.points),gl.STATIC_DRAW);
   w.count=w.points.length/3;w.points=null;
   gl.bindTexture(gl.TEXTURE_2D,w.tex);
   for(let a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE);
   for(let a of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,a,gl.LINEAR);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  }
 }

 function init(){
  if(started||!gl||!gl.createFramebuffer)return;
  started=true;
  const fb=gl.createFramebuffer();if(!fb)return;
  const oldTexture=gl.getParameter(gl.TEXTURE_BINDING_2D),oldBuffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  try{
   let ext=!gl.createVertexArray&&gl.getExtension('OES_vertex_array_object');
   if(gl.createVertexArray)scope={bind:p=>gl.bindVertexArray(p),key:gl.VERTEX_ARRAY_BINDING,make:()=>gl.createVertexArray()};
   else if(ext)scope={bind:p=>ext.bindVertexArrayOES(p),key:ext.VERTEX_ARRAY_BINDING_OES,make:()=>ext.createVertexArrayOES()};
   if(scope)vao=scope.make();
   shader=program(vs,fs,'vp reflectionVP level reflectionMap current t strength sea viewer pulse[0]');
   field=makeField();
   street=layer(.021,fb);bay=layer(-1.692,gl.createFramebuffer());layers=[street,bay];
   geometry()
  }catch(e){shader=null;console.warn('Water disabled on this device.',e)}
  finally{gl.bindTexture(gl.TEXTURE_2D,oldTexture);gl.bindBuffer(gl.ARRAY_BUFFER,oldBuffer)}
 }
 function ripple(x,z,t,amplitude=1){
  let k=ringId*4;pulses[k]=x;pulses[k+1]=z;pulses[k+2]=t;pulses[k+3]=amplitude;ringId=(ringId+1)%4
 }
 function target(w,wide,tall){
  if(!w.fb||!w.depth||!w.tex)return false;
  gl.bindFramebuffer(gl.FRAMEBUFFER,w.fb);
  if(w.w!==wide||w.hp!==tall){
   const unit=gl.getParameter(gl.ACTIVE_TEXTURE),old=gl.getParameter(gl.RENDERBUFFER_BINDING);
   gl.activeTexture(gl.TEXTURE6);const prev=gl.getParameter(gl.TEXTURE_BINDING_2D);
   gl.bindTexture(gl.TEXTURE_2D,w.tex);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,wide,tall,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,w.tex,0);
   gl.bindRenderbuffer(gl.RENDERBUFFER,w.depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,wide,tall);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,w.depth);
   w.ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
   w.w=wide;w.hp=tall;
   gl.bindTexture(gl.TEXTURE_2D,prev);gl.activeTexture(unit);gl.bindRenderbuffer(gl.RENDERBUFFER,old)
  }
  return w.ok
 }
 function visible(vp,E){
  let ax=hypot(vp[0],vp[8]),ay=hypot(vp[1],vp[9]),aw=hypot(vp[3],vp[11]);
  for(let p of street.bounds){
   let x=p[0],z=p[1],r=p[2];if((x-E[0])**2+(z-E[2])**2>(49+r)**2)continue;
   let w=vp[3]*x+vp[7]*street.h+vp[11]*z+vp[15]+r*aw;
   if(w<=0)continue;
   let y=vp[1]*x+vp[5]*street.h+vp[9]*z+vp[13];
   if(abs(y)>w+r*ay)continue;
   let u=vp[0]*x+vp[4]*street.h+vp[8]*z+vp[12];
   if(abs(u)<=w+r*ax)return true
  }return false
 }
 // VAOs isolate sky and world bindings. The WebGL 1 fallback restores the
 // renderer's four fixed attribute slots when vertex arrays aren't supported.
 function enter(){
  if(scope){let old=gl.getParameter(scope.key);scope.bind(vao);return old}
  const old=[];
  for(let i=0;i<4;i++)old.push([
   gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_ENABLED),
   gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING),
   gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_SIZE),gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_TYPE),
   gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_NORMALIZED),gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_STRIDE),
   gl.getVertexAttribOffset(i,gl.VERTEX_ATTRIB_ARRAY_POINTER)
  ]);
  return old
 }
 function leave(old){
  if(scope){scope.bind(old);return}
  for(let i=0;i<4;i++){
   let [on,b,size,type,norm,stride,off]=old[i];
   if(b){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.vertexAttribPointer(i,size,type,norm,stride,off)}
   if(on)gl.enableVertexAttribArray(i);else gl.disableVertexAttribArray(i)
  }
 }
 function update(vp,E,yaw,pitch,fov,t,map){
  active=false;if(!shader||!map)return;
  if(t<lastTime){pulses.fill(0);stepAt=-2;street.last=bay.last=-5}
  lastTime=t;
  if(pitch>fov*.5+.02)return;
  if(typeof moveSpeed!=='undefined'&&moveSpeed>.2&&E[1]<1.67&&t-stepAt>.41-.16*moveSpeed){
   ripple(E[0],E[2],t,.96);stepAt=t
  }
  street.live=visible(vp,E);
  // The seawall occludes the lower plane from most of the town.
  bay.live=E[0]>20&&sin(yaw)>-sin(Math.atan(Math.tan(fov*.5)*ratio))&&pitch<fov*.5-.013;
  active=street.live||bay.live;if(!active)return;
  const high=opts.quality==='High',low=opts.quality==='Performance'||opts.quality==='Low';
  const slow=opts.quality==='Balanced'||renderScale<.8;
  let saved=null;
  try{
   for(let w of layers){
    w.amount=0;if(!w.live||low)continue;
    let width=w===bay?400:high?880:slow?448:608;
    if(ratio<1)width=Math.round(width*max(.45,ratio));
    let height=Math.round(clamp(width/ratio,128,960));
    let motion=abs(w.eye[0]-E[0])+abs(w.eye[1]-E[1])+abs(w.eye[2]-E[2])>.015||abs(w.yaw-yaw)+abs(w.pitch-pitch)+abs(w.fov-fov)>.002;
    let dt=t-w.last,interval=motion?(w===bay||slow?1/15:high?1/30:1/24):.23;
    if(dt>=0&&dt<interval-.0001&&w.w===width&&w.hp===height){w.amount=w.ok?1:0;continue}
    if(!saved){
     saved={fb:gl.getParameter(gl.FRAMEBUFFER_BINDING),vp:gl.getParameter(gl.VIEWPORT),p:gl.getParameter(gl.CURRENT_PROGRAM),
      buf:gl.getParameter(gl.ARRAY_BUFFER_BINDING),unit:gl.getParameter(gl.ACTIVE_TEXTURE),
      depth:gl.isEnabled(gl.DEPTH_TEST),func:gl.getParameter(gl.DEPTH_FUNC),old:enter(),draws,verts}
    }
    if(!target(w,width,height))continue;
    gl.viewport(0,0,width,height);
    let q=mirror(vp,w.h),refEye=[E[0],2*w.h-E[1],E[2]];
    beginSky(yaw,-pitch,fov,t);pass(q,refEye,0);map.draw();
    if(w===street&&typeof crates!=='undefined'&&typeof crateMesh!=='undefined'&&crateMesh){
     for(let b of crates)if(b.hp>0&&(E[0]-b.x)**2+(E[2]-b.z)**2<256)(b.type==='box'?crateMesh:kegMesh).draw(M(b.x,0,b.z))
    }
    w.last=t;w.eye=E.slice();w.yaw=yaw;w.pitch=pitch;w.fov=fov;w.transform=q;w.amount=1
   }
  }finally{
   if(saved){
    gl.bindFramebuffer(gl.FRAMEBUFFER,saved.fb);gl.viewport(...saved.vp);gl.useProgram(saved.p);
    gl.depthFunc(saved.func);if(!saved.depth)gl.disable(gl.DEPTH_TEST);else gl.enable(gl.DEPTH_TEST);
    leave(saved.old);gl.bindBuffer(gl.ARRAY_BUFFER,saved.buf);gl.activeTexture(saved.unit);
    draws=saved.draws;verts=saved.verts
   }
  }
 }
 function render(vp,E,t){
  if(!active||!shader)return;
  const s=shader,old=enter(),buf=gl.getParameter(gl.ARRAY_BUFFER_BINDING),unit=gl.getParameter(gl.ACTIVE_TEXTURE);
  const oldProgram=gl.getParameter(gl.CURRENT_PROGRAM),blend=gl.isEnabled(gl.BLEND),write=gl.getParameter(gl.DEPTH_WRITEMASK);
  const blendParams=[gl.BLEND_SRC_RGB,gl.BLEND_DST_RGB,gl.BLEND_SRC_ALPHA,gl.BLEND_DST_ALPHA].map(a=>gl.getParameter(a));
  gl.activeTexture(gl.TEXTURE5);let old5=gl.getParameter(gl.TEXTURE_BINDING_2D);gl.bindTexture(gl.TEXTURE_2D,field);
  gl.activeTexture(gl.TEXTURE6);let old6=gl.getParameter(gl.TEXTURE_BINDING_2D);
  try{
   gl.useProgram(s.p);
   gl.enableVertexAttribArray(0);for(let i=1;i<4;i++)gl.disableVertexAttribArray(i);
   gl.uniformMatrix4fv(s.vp,false,vp);gl.uniform3fv(s.viewer,E);gl.uniform1f(s.t,t);
   gl.uniform1i(s.current,5);gl.uniform1i(s.reflectionMap,6);gl.uniform4fv(s['pulse[0]'],pulses);
   gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   gl.depthMask(false);
   for(let w of layers){
    if(!w.live)continue;
    gl.bindTexture(gl.TEXTURE_2D,w.tex);
    gl.uniformMatrix4fv(s.reflectionVP,false,w.amount?w.transform:vp);
    gl.uniform1f(s.level,w.h);gl.uniform1f(s.strength,w.amount);gl.uniform1f(s.sea,w===bay?1:0);
    gl.bindBuffer(gl.ARRAY_BUFFER,w.buf);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLES,0,w.count);draws++;verts+=w.count
   }
  }finally{
   gl.depthMask(write);gl.blendFuncSeparate(...blendParams);if(!blend)gl.disable(gl.BLEND);
   gl.bindTexture(gl.TEXTURE_2D,old6);gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,old5);gl.activeTexture(unit);
   leave(old);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.useProgram(oldProgram)
  }
 }
 function contains(x,z){
  for(let p of outlines){
   if((p.x-x)**2+(p.z-z)**2>p.r2)continue;
   let q=p.contour,inside=false;
   for(let i=0,j=q.length-1;i<q.length;j=i++){
    let a=q[i],b=q[j];
    if((a[1]>z)!==(b[1]>z)&&x<a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]))inside=!inside
   }
   if(inside)return true
  }
  return false
 }
 return [init,update,render,ripple,contains]
})();

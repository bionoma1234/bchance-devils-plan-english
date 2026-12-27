// A single static lighting texture. RG stores the fractional sun disk blocked and the
// highest occluder on each inclined ray. BA stores short and long range sky obscurance
// in plan view. Both coordinate systems meet at street level, so two lookups suffice.
const shadowShader=`
uniform sampler2D bakedLight;
uniform float shadowScale;
vec2 sunlight(vec3 worldPosition) {
    if (shadowScale <= 0.) return vec2(1.);
    float elevation = max(worldPosition.y, 0.);
    vec2 floorPos = worldPosition.xz * shadowScale;
    vec2 rayPos = floorPos + vec2(-.84507042,2.01207243)*(elevation * shadowScale);
    vec2 occ = texture2D(bakedLight,floorPos + .5).ba;
    vec2 blocker = texture2D(bakedLight,rayPos + .5).rg;
    float sun = blocker.r * smoothstep(.125,.325,blocker.g * 32. - elevation);
    float contact = occ.r * (1.-smoothstep(.03,1.12,elevation));
    float broad = occ.g * (1.-smoothstep(.13,5.6,elevation));
    float sky = (1.-contact)*(1.-broad);
    vec2 edges = max(abs(vec2(rayPos.x,floorPos.x)),abs(vec2(rayPos.y,floorPos.y)));
    return vec2(1.) - vec2(sun,1.-sky)*(1. - smoothstep(vec2(.480),vec2(.5),edges));
}
`;
let staticLight=null;
function prepareShadows(){
 if(!gl || !gl.createTexture || staticLight)return;
 const handle=gl.createTexture();
 if(!handle)return;
 staticLight={handle,scale:0,mode:-1,
  sampler:gl.getUniformLocation(sh.p,'bakedLight'),
  inverseSpan:gl.getUniformLocation(sh.p,'shadowScale')};
 gl.activeTexture(gl.TEXTURE1);
 gl.bindTexture(gl.TEXTURE_2D,handle);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
 gl.activeTexture(gl.TEXTURE0)
}
function bindShadows(){
 if(!staticLight)return;
 const b=staticLight;
 gl.activeTexture(gl.TEXTURE1);
 gl.bindTexture(gl.TEXTURE_2D,b.handle);
 gl.uniform1i(b.sampler,1);
 gl.uniform1f(b.inverseSpan,b.scale);
 gl.activeTexture(gl.TEXTURE0)
}
function bakeShadows(walls,royale,range=false){
 if(!staticLight || !walls.length)return;
 const mode=royale?1:range?2:0;
 if(staticLight.mode===mode)return;
 const span=royale?96:48, size=royale?1024:512;
 const pixels=new Uint8Array(size*size*4);
 const step=span/size, origin=(step-span)*.5, low=coord=>Math.max(0,Math.floor((coord-origin)/step)),
 high=coord=>Math.min(size-1,Math.ceil((coord-origin)/step));
 const X=.42/.497, Z=1/.497; // sun direction (.42, .497, -1)
 const {abs,min,max,sqrt}=Math;
 // Clip the oblique ray to a box in height coordinates. The rim becomes wider as
 // the distance between blocker and pavement grows. Only visit its projected bounds.
 function box(x,z,w,d,h,base=0,weight=1){
  const x0=x-w,x1=x+w,z0=z-d,z1=z+d, pen=.22+.14*h;
  let left=low(x0-X*h-pen),right=high(x1-X*base+pen),
      near=low(z0+Z*base-pen),far=high(z1+Z*h+pen);
  for(let j=near;j<=far;j++){
   const pz=origin+j*step,entryZ=max(base,(pz-z1)/Z),exitZ=min(h,(pz-z0)/Z);
   let i=(j*size+left)*4;
   for(let k=left;k<=right;k++,i+=4){
    const px=origin+k*step,enter=max(entryZ,(x0-px)/X),exit=min(exitZ,(x1-px)/X);
    const margin=exit-enter, softness=.095+.073*max(0,enter);
    if(margin<=-softness || exit<0)continue;
    const t=min(1,.5+.5*margin/softness);
    const coverage=(255*weight*t*t*(3-2*t)+.5)|0;
    if(coverage>pixels[i])pixels[i]=coverage;
    if(coverage>0)pixels[i+1]=max(pixels[i+1],min(255,(exit*(255/32)+.5)|0))
   }
  }
  if(base>.05)return;
  // Relative solid angle of nearby mass. Multiplication of the residual light
  // lets two perpendicular walls darken their shared corner without black seams.
  const reach=min(4.3,.88+h*.58),reach2=reach*reach;
  const wide=min(.39,h*.092)*min(1,(w+d)*.46),short=min(.61,h*.49);
  left=low(x0-reach);right=high(x1+reach);near=low(z0-reach);far=high(z1+reach);
  for(let j=near;j<=far;j++){
   const dz=max(0,abs(origin+j*step-z)-d),dz2=dz*dz;
   let i=(j*size+left)*4+2;
   for(let k=left;k<=right;k++,i+=4){
    const dx=max(0,abs(origin+k*step-x)-w),d2=dx*dx+dz2;
    if(d2>=reach2)continue;
    const dist=sqrt(d2),falloff=1-dist/reach;
    const contact=short*max(0,1-dist/1.24)/(1+dist*3.6);
    pixels[i]+=((255-pixels[i])*contact+.5)|0;
    pixels[i+1]+=((255-pixels[i+1])*wide*falloff*falloff+.5)|0
   }
  }
 }
 for(const a of walls)box(a.x,a.z,a.w,a.d,a.h);
 // Raised pieces are independent from the collision plan: light still passes
 // through the gap under the checkpoint, tower openings and between the arches.
 if(royale){
  for(let k=0;k<6;k++)box(0,-11,4.66-.69*k,4.66,9.86+.81*k,9+.81*k);
  box(0,-11,2.17,2.31,15.9,11.9);
  for(let dx of [-1.87,1.87])for(let dz of [-1.86,1.86])box(dx,-11+dz,.26,.26,20,15.5);
  box(0,-11,1.89,1.95,22.5,19.3);box(0,-11,.98,.98,24.8,22.4);
  box(0,30,4.91,.46,5.27,4.51);
  for(let x of [22.84,28.8])box(x,-33,.94,.94,20.97,8.4);
  for(let [x,z] of [[40,6.1],[49,-32],[48,38]]){
   box(x,z,1.84,1.64,15.9,13.2);
   box(x-3,z,10,.85,18.4,17,.48);
   box(x+5.4,z,1.56,1.37,17.04,14.36)
  }
 }else{
  for(let s of [-1,1]){
   box(0,s*18,3.58,1.01,6.76,6.27);
   for(let x of [-3.43,3.43])box(x,s*18.15,.98,.98,10.6,3.78);
   for(let j=-2;j<2;j++){
    const z=j*7.41+3.705;
    for(let k=-5;k<=5;k++){
     const u=.61*k;
     const y=5.12+sqrt(max(0,3.11*3.11-u*u));
     box(s*12.87,z+u,.64,.32,y+.74,y)
    }
   }
  }
 }
 gl.activeTexture(gl.TEXTURE1);
 gl.bindTexture(gl.TEXTURE_2D,staticLight.handle);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 gl.generateMipmap(gl.TEXTURE_2D);
 gl.activeTexture(gl.TEXTURE0);
 staticLight.mode=mode;staticLight.scale=1/span
}

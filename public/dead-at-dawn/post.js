// Soft additive bloom. Copy the resolved scene once, extract bright pixels and
// blur on a downsampled target before compositing on the original image.
const radiancePass=(()=>{
 let g=null,disabled=false;
 function init(){
  let fb=gl.createFramebuffer();if(!fb)return null;
  let shader=program('attribute vec3 pos;varying vec2 uv;void main(){uv=pos.xy*.5+.5;gl_Position=vec4(pos.xy,0.,1.);}',`precision highp float;
  varying vec2 uv;uniform sampler2D src;uniform vec2 delta;uniform float mode;
  vec3 bright(vec2 v){vec3 c=texture2D(src,v).rgb;return c*smoothstep(.63,.985,max(c.r,max(c.g,c.b)))*smoothstep(.38,.85,dot(c,vec3(.42,.45,.13)));}
  void main(){vec3 c;
  if(mode<.5){c=(bright(uv+delta)+bright(uv-delta)+bright(uv+vec2(delta.x,-delta.y))+bright(uv+vec2(-delta.x,delta.y)))*.25;}
  else{
  c=texture2D(src,uv).rgb*.22703;
  c+=(texture2D(src,uv+delta*1.3846).rgb+texture2D(src,uv-delta*1.3846).rgb)*.316216;
  c+=(texture2D(src,uv+delta*3.2308).rgb+texture2D(src,uv-delta*3.2308).rgb)*.07027;
  }
  gl_FragColor=vec4(c*(mode>1.5?.39:1.),1.);}`,'delta mode src');
  return {fb,shader,w:0,h:0,tex:[0,1,2].map(()=>gl.createTexture())}
 }
 return ()=>{
  if(!opts.bloom||disabled||opts.quality==='Performance'||!gl.createFramebuffer)return;
  try{
   if(!g)g=init();if(!g){disabled=true;return}
   let {fb,shader:s,tex}=g,w=world.width,h=world.height,d=opts.quality==='High'?4:6,x=max(1,floor(w/d)),y=max(1,floor(h/d));
   gl.activeTexture(gl.TEXTURE0);
   if(w!==g.w||h!==g.h||x!==g.x){
    g.w=w;g.h=h;g.x=x;
    for(let j=0;j<3;j++){gl.bindTexture(gl.TEXTURE_2D,tex[j]);for(let [a,b] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,j?x:w,j?y:h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)}
   }
   gl.bindTexture(gl.TEXTURE_2D,tex[0]);gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);
   gl.disable(gl.DEPTH_TEST);gl.useProgram(s.p);gl.uniform1i(s.src,0);gl.bindBuffer(gl.ARRAY_BUFFER,quad);
   for(let j=1;j<4;j++)gl.disableVertexAttribArray(j);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,x,y);
   for(let i=0;i<3;i++){
    if(i<2)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex[i+1],0);
    else {gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE_MINUS_DST_COLOR,gl.ONE)}
    gl.bindTexture(gl.TEXTURE_2D,tex[i]);gl.uniform1f(s.mode,i);gl.uniform2f(s.delta,i===2?0:(i===0?.24:1.3)/x,i===1?0:(i===0?.24:1.3)/y);gl.drawArrays(gl.TRIANGLES,0,3)
   }
  }catch(err){disabled=true;console.warn('Bloom disabled',err)}
  finally{if(g){gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,world.width,world.height);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null)}}
 }
})();

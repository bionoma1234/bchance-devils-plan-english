// Only the rectangles are included in game options. Pixels live in memory here.
import {W,H,cleanOptions} from './sim.js';
import {drawMap} from './render.js';
const $=id=>document.getElementById(id);
let source=null,session=0,renderId,edit=null;
export const background=()=>source;
export const streaming=()=>!!source?.srcObject;
function release(video){if(video?.srcObject){video.srcObject.getTracks().forEach(t=>t.stop());video.srcObject=null;video.remove()}}
export function shutdown(){
 session++;cancelAnimationFrame(renderId);release(source);source=edit=null;
}
function raster(src){
 const w=src.videoWidth||src.naturalWidth||src.width,h=src.videoHeight||src.naturalHeight||src.height;
 if(!w||!h)return null;
 const cv=document.createElement('canvas'),k=Math.min(w/W,h/H);
 cv.width=W;cv.height=H;
 cv.getContext('2d').drawImage(src,(w-W*k)/2,(h-H*k)/2,W*k,H*k,0,0,W,H);
 return cv;
}
export function freeze(){
 if(!streaming())return;
 const pic=raster(source);release(source);source=pic;
}
export function done(){
 session++;cancelAnimationFrame(renderId);
 const opts=edit?.opts;edit=null;return opts;
}
export function setup(opts){
 const token=++session,cv=$('editor'),c=cv.getContext('2d');
 const draft=edit={opts:cleanOptions({...opts,map:3}),start:null,box:null};
 const note=txt=>{if(token===session)$('feedback').textContent=txt};
 function show(){
  if(token!==session)return;
  cancelAnimationFrame(renderId);
  drawMap(c,draft.opts,source);
  if(draft.opts.mode){
   c.fillStyle='#ffdd6590';c.beginPath();c.arc(W/2,H/2,86,0,2*Math.PI);c.fill();
  }
  if(draft.box){
   const {x,y,w,h}=draft.box;
   c.fillStyle='#84e6ff77';c.strokeStyle='#fff';c.lineWidth=6;c.fillRect(x,y,w,h);c.strokeRect(x,y,w,h);
  }
  $('freeze').hidden=!streaming();
  $('count').textContent=draft.opts.walls.length+' / 12';
  if(streaming())renderId=requestAnimationFrame(show);
 }
 const point=ev=>{const r=cv.getBoundingClientRect();return {x:(ev.clientX-r.left)*W/r.width,y:(ev.clientY-r.top)*H/r.height}};
 cv.onpointerdown=ev=>{
  if(!ev.isPrimary)return;
  ev.preventDefault();cv.setPointerCapture(ev.pointerId);draft.start=point(ev);note('');
 };
 cv.onpointermove=ev=>{
  if(!draft.start||!ev.isPrimary)return;
  const {x,y}=draft.start,p=point(ev);
  draft.box={x:Math.min(x,p.x),y:Math.min(y,p.y),w:Math.abs(x-p.x),h:Math.abs(y-p.y)};show();
 };
 cv.onpointercancel=()=>{draft.start=draft.box=null;show()};
 cv.onpointerup=ev=>{
  if(!draft.start||!ev.isPrimary)return;
  const {walls}=draft.opts,b=draft.box;
  if(!b||b.w+b.h<22){
   const {x,y}=draft.start;
   const n=walls.findIndex(w=>x>=w.x&&x<=w.x+w.w&&y>=w.y&&y<=w.y+w.h);
   if(n>=0)walls.splice(n,1);else note('Drag across an object to draw cover.');
  }else if(walls.length>=12)note('Remove a box to add another.');
  else{
   const next=cleanOptions({...draft.opts,walls:[...walls,b]});
   if(next.walls.length>walls.length)draft.opts=next;
   else note('Try a different box. Leave space for both teams and a path through the middle.');
  }
  draft.box=draft.start=null;show();
 };
 $('undo').onclick=()=>{draft.opts.walls.pop();note('');show()};
 $('clear').onclick=()=>{draft.opts.walls=[];note('');show()};
 $('freeze').onclick=()=>{freeze();show()};
 $('photo').onclick=()=>$('source').click();
 $('source').onchange=async ev=>{
  const file=ev.target.files[0];if(!file)return;
  const url=URL.createObjectURL(file),img=new Image();
  try{
   img.src=url;await img.decode();if(token!==session)return;
   const image=raster(img);if(!image)throw Error();
   release(source);source=image;note('');show();
  }catch{note('Choose a photo your browser can open.')}
  finally{URL.revokeObjectURL(url);ev.target.value=''}
 };
 $('camera').onclick=async()=>{
  if(streaming())return;
  const btn=$('camera');btn.disabled=true;note('');
  const v=document.createElement('video');v.muted=true;v.playsInline=true;
  v.setAttribute('playsinline','');v.autoplay=true;
  try{
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:24,max:30}},audio:false});
   v.srcObject=stream;
   if(token!==session){release(v);return}
   v.className='cameraFeed';document.body.append(v);
   await v.play();if(token!==session){release(v);return}
   source=v;show();
  }catch{
   release(v);note('Camera unavailable. Allow camera access, pick a photo, or draw on the blank mat.');
  }finally{btn.disabled=false}
 };
 show();
}

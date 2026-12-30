// The browser owns native fullscreen. "fit" uses the whole visible viewport on
// devices that only let video go fullscreen, and in a Home Screen web app.
import {icon} from './icons.js';

const root=document.documentElement;
const panel=document.getElementById('panel'),tip=document.getElementById('screenTip');
const installed=!!navigator.standalone||matchMedia('(display-mode: standalone)').matches;
const native=()=>document.fullscreenElement||document.webkitFullscreenElement;
const expanded=()=>root.dataset.screen!=='window';
const installHelp='For a borderless iPhone game, open Safari’s Share menu, tap Add to Home Screen and turn on Open as Web App.';
let pending=false,firstTap=null,tipTimer,exiting=false,session=0;
let hiddenExit=false;
export function screenControls(){
 const on=expanded();
 for(const b of document.querySelectorAll('[data-act=full]')){
  const corner=b.id==='screenCorner';
  const label=on?'Exit fullscreen':'Fullscreen';
  b.title=corner&&on?'Double-tap to exit fullscreen':label;
  b.setAttribute('aria-label',b.title);
  b.setAttribute('aria-pressed',String(on));
  b.innerHTML=icon(on?'shrink':'full')+(b.classList.contains('solid')?label:'');
 }
 const note=document.getElementById('screenNote');
 if(note)note.textContent=root.dataset.screen==='fit'&&!installed?installHelp:
  on?'Double-tap the top-right corner to exit fullscreen.':'Fill the screen with your game.';
}
function inform(text){
 clearTimeout(tipTimer);tip.textContent=text;tip.hidden=false;
 tipTimer=setTimeout(()=>tip.hidden=true,5600);
}
function mode(value){
 if(value===root.dataset.screen)return;
 firstTap=null;tip.hidden=true;
 root.dataset.screen=value;
 screenControls();
 window.dispatchEvent(new Event('pocketscreen'));
}
function fit(){
 mode('fit');
 if(!installed&&!panel.open){
  const phone=/iPhone|iPod/.test(navigator.userAgent);
  inform(phone?'Using available screen space. '+installHelp:'Using the full browser area. This browser is keeping its own controls visible.');
 }
}
function exit(){
 session++;pending=false;firstTap=null;
 if(!native()){mode('window');return}
 if(exiting)return;
 exiting=true;
 const failed=()=>{
  exiting=false;
  if(!native())mode('window');
  else if(!document.hidden)inform('Use the browser’s fullscreen control to exit.');
 };
 try{
  const result=(document.exitFullscreen||document.webkitExitFullscreen).call(document);
  if(result?.then)result.then(changed,failed);
 }catch{failed()}
}
function changed(){
 exiting=false;pending=false;
 if(!native()){mode('window');return}
 if(document.hidden||hiddenExit){exit();return}
 // Re-stack an already-open pause dialog above the fullscreen root.
 if(root.dataset.screen!=='native'&&panel.open){
  const scroll=panel.scrollTop,focus=document.activeElement;
  panel.close();panel.showModal();panel.scrollTop=scroll;
  if(panel.contains(focus))focus.focus({preventScroll:true});
 }
 mode('native');
}
function enter(){
 if(pending||exiting||document.hidden)return;
 hiddenExit=false;
 const request=root.requestFullscreen||root.webkitRequestFullscreen;
 const enabled=root.requestFullscreen?document.fullscreenEnabled:document.webkitFullscreenEnabled;
 if(!request||enabled===false||installed){fit();return}
 const id=++session;
 pending=true;
 const fallback=()=>{
  if(id!==session||!pending)return;
  pending=false;
  if(native())changed();else if(!document.hidden)fit();
 };
 try{
  const result=root.requestFullscreen?request.call(root,{navigationUI:'hide'}):request.call(root);
  if(result?.then)result.then(()=>{if(id===session&&pending)changed()},fallback);
  else setTimeout(fallback,900); // Older WebKit signals success only with an event.
 }catch{fallback()}
}
function cornerTap(e){
 const now=performance.now();
 if(firstTap&&now-firstTap.at<=420&&Math.hypot(e.clientX-firstTap.x,e.clientY-firstTap.y)<50){
  exit();
 }else{
  firstTap={at:now,x:e.clientX,y:e.clientY};
  if(!panel.open)inform('Double-tap the top-right corner to exit fullscreen.');
 }
}
let lastHomeExit=-Infinity;
export function toggleScreen(button,event){
 if(!expanded()){
  if(button.closest('#home')&&performance.now()-lastHomeExit<450)return;
  enter();return;
 }
 if(button.id==='screenCorner'&&(event.detail!==0||event.pointerType)){
  cornerTap(event);return;
 }
 if(button.closest('#home'))lastHomeExit=performance.now();
 exit();
}
// When a modal is up the backdrop receives taps outside it. Keep the match,
// lobby and form state intact if the user double-taps the physical corner.
panel.addEventListener('click',e=>{
 if(expanded()&&e.target===panel&&innerWidth-e.clientX<=66&&e.clientY<=66){
  e.stopImmediatePropagation();cornerTap(e);
 }
},true);
function background(){
 hiddenExit=true;tip.hidden=true;exit();
}
function foreground(){
 if(hiddenExit&&native())exit();
 else if(!native()&&root.dataset.screen==='native')mode('window');
}
for(const name of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(name,changed);
document.addEventListener('visibilitychange',()=>document.hidden?background():foreground());
window.addEventListener('pagehide',background);
window.addEventListener('pageshow',foreground);
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&root.dataset.screen==='fit'&&!panel.open){
  e.preventDefault();e.stopImmediatePropagation();exit();
 }
},true);
root.classList.toggle('installed',installed);
mode(native()?'native':installed?'fit':'window');

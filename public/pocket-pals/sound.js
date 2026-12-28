// Short synthesized toy sounds. Audio starts only on an intentional user gesture.
let ctx, enabled=true;
try{enabled=localStorage.getItem('pocket-sound')!=='off'}catch{}
export function audible(){return enabled}
export function unlock(){
 if(!enabled)return;
 try{
  ctx ||= new (window.AudioContext||window.webkitAudioContext)();
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
 }catch{}
}
export function toggleSound(){
 enabled=!enabled;
 try{localStorage.setItem('pocket-sound',enabled?'on':'off')}catch{}
 if(enabled){unlock();sound('click')}
}
export function sound(key,volume=1) {
 if(!enabled||!ctx||ctx.state!=='running')return;
 const bank={click:[420,710,.085],ko:[250,58,.2],count:[620,440,.11],hit:[102,50,.09],ready:[370,1080,.21],skill:[200,850,.16],0:[630,180,.09],1:[265,70,.12],2:[1020,130,.185],3:[155,45,.16]};
 const [a,b,d]=bank[key]||bank.click,t=ctx.currentTime,
  osc=ctx.createOscillator(),v=ctx.createGain();
 osc.type=key===2||key==='hit'||key===1?'triangle':'sine';
 osc.frequency.setValueAtTime(a,t);osc.frequency.exponentialRampToValueAtTime(b,t+d);
 v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(.083*volume,t+.006);v.gain.exponentialRampToValueAtTime(.0001,t+d);
 osc.connect(v).connect(ctx.destination);osc.start(t);osc.stop(t+d+.01);
}

// Short synthesized effects. Audio starts only on an intentional user gesture.
let ctx, noise, enabled=true;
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
 const bank={click:[800,290,.05],ko:[1140,550,.13],count:[720,560,.088],hit:[125,39,.12],ready:[265,680,.18],skill:[150,620,.13],switch:[350,110,.1],reload:[1260,470,.06],blast:[125,30,.36],0:[195,45,.11],1:[142,35,.24],2:[360,49,.25],3:[141,45,.27]};
 const [a,b,d]=bank[key]||bank.click,t=ctx.currentTime;
 const osc=ctx.createOscillator(),v=ctx.createGain();
 osc.type=typeof key==='number'||key==='hit'?'triangle':'sine';
 osc.frequency.setValueAtTime(a,t);osc.frequency.exponentialRampToValueAtTime(b,t+d);
 v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(.09*volume,t+.003);v.gain.exponentialRampToValueAtTime(.0001,t+d);
 osc.connect(v).connect(ctx.destination);osc.start(t);osc.stop(t+d+.01);
 // Reuse a single noise buffer for mechanical clicks and impact transients.
 if(!noise){
  noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.5),ctx.sampleRate);
  const samples=noise.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
 }
 const burst=ctx.createBufferSource(),eq=ctx.createBiquadFilter(),amp=ctx.createGain();
 burst.buffer=noise;eq.type='lowpass';
 eq.frequency.setValueAtTime(({blast:1300,1:3700,2:9800,3:2100,reload:6900})[key]||4600,t);
 eq.frequency.exponentialRampToValueAtTime(380,t+d);
 amp.gain.setValueAtTime((typeof key==='number'||key==='blast' ? .29 : .082)*volume,t);
 amp.gain.exponentialRampToValueAtTime(.0001,t+d);
 burst.connect(eq).connect(amp).connect(ctx.destination);
 burst.start(t,Math.random()*.11);burst.stop(t+d);
}

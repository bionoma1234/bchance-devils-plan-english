// Original non-musical effects. Buffer reuse and a master compressor keep bursts even.
let ac,bus,hiss,send;
function unlock(){
 if(!window.AudioContext)return;
 if(!ac){ac=new AudioContext();bus=ac.createGain();let glue=ac.createDynamicsCompressor();glue.threshold.value=-13;glue.ratio.value=5;glue.attack.value=.003;glue.release.value=.15;
 bus.connect(glue);glue.connect(ac.destination);
 hiss=ac.createBuffer(1,ac.sampleRate*1.5,ac.sampleRate);let n=hiss.getChannelData(0);for(let i=0;i<n.length;i++)n[i]=2*random()-1;
 let delay=ac.createDelay(.3);delay.delayTime.value=.122;send=ac.createGain();send.gain.value=.115;send.connect(delay);delay.connect(bus);
 } if(ac.state==='suspended')ac.resume().catch(()=>{});volume()
}
function volume(){if(ac)bus.gain.setTargetAtTime(opts.mute?0:Number(opts.vol)*.0055,ac.currentTime,.02)}
function sfx(freq,end,dur,gain,type='sine',wait=0,pan=0){
 if(!ac||opts.mute||!opts.vol)return;
 let time=ac.currentTime+wait,env=ac.createGain(),osc,src;
 if(type==='noise'||type==='bandpass'){osc=ac.createBufferSource();osc.buffer=hiss;src=ac.createBiquadFilter();src.type=type==='noise'?'lowpass':'bandpass';src.Q.value=.8;osc.connect(src)}
 else{osc=src=ac.createOscillator();osc.type=type}
 src.frequency.setValueAtTime(freq,time);src.frequency.exponentialRampToValueAtTime(max(18,end),time+dur);
 env.gain.setValueAtTime(.0001,time);env.gain.exponentialRampToValueAtTime(gain,time+.0025);env.gain.exponentialRampToValueAtTime(.0001,time+dur);src.connect(env);
 let output=env;
 if(pan&&ac.createStereoPanner){output=ac.createStereoPanner();output.pan.value=clamp(pan,-1,1);env.connect(output)}
 output.connect(bus);if(gain>.14)output.connect(send);
 if(osc.buffer)osc.start(time,random()*.21);else osc.start(time);osc.stop(time+dur+.02)
}
function clack(s=1,v=.25){
 sfx(6500*s,480,.072,v,'bandpass');sfx(820*s,270*s,.041,v*.48,'triangle');sfx(2500*s,1370*s,.05,v*.31,'noise',.033)
}
function boom(g){
 let k=[.92,1.6,.66,1.1,1.76,.57,.72,1.15,2,.53][g.id]*rnd(.941,1.062);
 if(g.id===3){sfx(480,72,.25,.37,'triangle');sfx(2200,340,.191,.28,'bandpass');clack(1.8,.124);return}
 if(g.id===8){sfx(930,109,.123,.098,'sawtooth');sfx(4200,690,.14,.26,'bandpass');sfx(125,32,.15,.31);return}
 sfx(223*k,26,.24/k,.93,'sine');sfx(9800,140,.15/k,.8,'noise');sfx(750*k,87,.413/k,.61,'bandpass',.014);
 sfx(3100*k,700,.058,.207,'bandpass',.039);
 if(g.pellets===1)sfx(3710,2800,.085,.039,'sine',rnd(.25,.41),rnd(.3,.86))
}
function toll(){
 for(let [f,a] of [[148,.34],[294,.12],[353,.06],[616,.04],[943,.036]])sfx(f,f*.985,2.3,a);
 sfx(2100,190,.151,.3,'noise')
}
function whoosh(){sfx(200,1700,.28,.36,'bandpass');sfx(280,50,.27,.18,'sine')}
function hitSnd(crit){sfx(crit?1750:750,380,.099,.16,'triangle');sfx(3350,450,.094,.21,'bandpass')}
function crack(type){
 if(type==='keg'){sfx(182,22,.63,1.2);sfx(2500,98,1.1,1.2,'noise')}
 else {sfx(type==='box'?1350:4900,200,.16,.154,'bandpass');sfx(type==='box'?240:820,89,.096,.12,'triangle')}
}

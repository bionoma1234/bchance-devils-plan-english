// Shared by JakBox and Devil's Plan. Keep the seat proof private to this tab.
window.connectRoom = function ({state,code,nick,token,net,home,receive,flash}) {
  const id=state.id||state.session;
  const key='room:'+code+':'+id;
  const resume=sessionStorage.getItem(key)||crypto.randomUUID();
  sessionStorage.setItem(key,resume);
  const url=new URL('/api/rooms/'+code+'/socket',location.href);
  url.protocol=location.protocol==='https:'?'wss:':'ws:';
  url.search=new URLSearchParams({name:nick,sessionId:id,hostToken:token,resume});
  const listeners=new AbortController();
  const listen=(target,type,fn)=>target?.addEventListener(type,fn,{signal:listeners.signal});
  let socket,timer,heartbeat,routeTimer,ackTimer,moveTimer;
  let stopped=false,away=false,attempts=0,seen=0,opened=0;
  let sequence=0,pending=0,lastRouteCheck=0;
  // Give an already slow link more time. On a responsive link do not
  // wait the full three seconds to abandon a silent socket after a handoff.
  let rtt=250,sentAt=0,pingAt=0,blurAt=0,lastWake=0;
  const replyWindow=()=>Math.round(Math.min(3000,Math.max(1000,350+4*rtt)));
  function sample(start){
    const ms=Date.now()-start;
    if(!document.hidden && start && ms>=0 && ms<=3000)
      rtt=Math.max(ms,rtt*0.65+ms*0.35);
  }
  const status=(label,live=false)=>{
    net.textContent=label;
    net.classList.toggle('connected',live);
  };
  net.setAttribute('role','status');
  function disconnect(){
    clearTimeout(timer);
    clearTimeout(ackTimer);
    clearTimeout(routeTimer);
    clearTimeout(moveTimer);moveTimer=0;
    clearInterval(heartbeat);
    pending=0;pingAt=sentAt=0;
    const old=socket;
    socket=state.socket=null;
    if(old && old.readyState<2)old.close();
  }
  function retry(){
    disconnect();
    if(stopped||away)return;
    if(!navigator.onLine)status('Offline · waiting for network');
    else status('Reconnecting…');
    if(document.hidden)return;
    const delay=attempts===0&&state.data ? 100 : Math.min(12000,500*2**Math.min(attempts,5));
    attempts++;
    timer=setTimeout(connect,delay+Math.random()*250);
  }
  function connect(){
    if(stopped||away)return;
    disconnect();
    if(!navigator.onLine){
      status('Offline · waiting for network');
      if(!document.hidden)timer=setTimeout(connect,5000);
      return;
    }
    status(state.data?'Reconnecting…':'Connecting…');
    opened=Date.now();
    const ws=socket=new WebSocket(url.href);
    timer=setTimeout(retry,10000);
    ws.onmessage=event=>{
      if(ws!==socket)return;
      seen=Date.now();
      try{
        const data=JSON.parse(event.data);
        if(data.type==='pong'){sample(pingAt);pingAt=0;return;}
        if(data.type==='error'){clearTimeout(moveTimer);moveTimer=0;flash(data.message);return;}
        if(data.type!=='state')return;
        // Ignore queued pre-suspension frames until a matching reply comes back.
        if(pending && data.syncId!==pending)return;
        if(pending)sample(sentAt);
        pending=sentAt=0;
        clearTimeout(moveTimer);moveTimer=0;
        clearTimeout(ackTimer);
        if(!state.socket){
          clearTimeout(timer);
          state.socket=ws;
          attempts=0;
          document.getElementById('error')?.classList.add('hidden');
          let lastPing=seen;
          heartbeat=setInterval(()=>{
            if(ws!==socket||document.hidden||pending)return;
            const now=Date.now();
            if(ws.readyState!==WebSocket.OPEN)return retry();
            if(now-seen>17000)return connect();
            if(now-lastPing>=12000){
              pingAt=lastPing=now;
              ws.send('{"type":"ping"}');
            }
          },2000);
        }
        status(data.isHost?'● Live · Host':data.players.some(p=>p.host)?'● Live':'Live · Host reconnecting…',true);
        receive(data);
      }catch(e){console.error('Invalid room update',e);}
    };
    ws.onclose=e=>{
      if(ws!==socket)return;
      if([4001,4002].includes(e.code)||e.reason==='Room expired'){
        stop();
        status(e.code===4001?'Active in another tab':e.reason);
        return;
      }
      retry();
    };
  }

  // A radio handoff can leave WebSocket.OPEN on a dead route. Check both
  // directions before accepting new moves. Replace only an unresponsive socket.
  function sync(){
    if(stopped || away || document.hidden || pending)return;
    if(!state.socket || socket.readyState!==WebSocket.OPEN){
      if(socket && socket.readyState<2 && Date.now()-opened<3000)return;
      return connect();
    }
    pending=++sequence;
    status('Syncing…');
    sentAt=Date.now();
    ackTimer=setTimeout(connect,replyWindow());
    try{socket.send(JSON.stringify({type:'sync',syncId:pending}));}
    catch{connect();return;}
    return pending;
  }

  function stop(){
    stopped=true;
    listeners.abort();
    disconnect();
  }

  // Never queue a tap for a later turn. Wait for the first personalized snapshot.
  function send(msg){
    if(state.socket?.readyState!==WebSocket.OPEN || (pending && msg.type!=='leave')){
      flash('Reconnecting. Wait for Live and try again.');
      return false;
    }
    const m=state.data?.match;
    if(m && ['game_action','next_round'].includes(msg.type))
      msg.stage=[m.id,m.round,m.phase,m.deadline].join(':');
    // A missing update after a move warrants an early check even on phones
    // with no connection-change events. The move itself is never replayed.
    if(['game_action','next_round','start_match','ready'].includes(msg.type) && !moveTimer)
      moveTimer=setTimeout(()=>{moveTimer=0;sync();},Math.max(1200,replyWindow()));
    state.socket.send(JSON.stringify(msg));
    return true;
  }

  const draftKey=key+':draft';
  const props=['picks','pickedCard','pickedChip','pair','amount','angle','layer','selected','drawing'];
  const input=()=>document.querySelector('#entry,#guess,#fake-entry');
  function stage(m){
    if(!m || ['waiting','result','complete'].includes(m.phase) || m.mySubmitted || m.myAnswer!=null || m.myChoice!=null)return '';
    return [m.id,m.round,m.phase,m.taskNumber,m.moveIndex,m.deadline].join(':');
  }
  function save(){
    const tag=stage(state.data?.match);
    if(!tag)return;
    const draft={tag,value:input()?.value};
    for(const k of props)if(k in state)draft[k]=state[k];
    try{sessionStorage.setItem(draftKey,JSON.stringify(draft));}catch{/* storage quota */}
  }
  function restore(m){
    const tag=stage(m);
    let draft;
    try{draft=JSON.parse(sessionStorage.getItem(draftKey));}catch{}
    if(!tag || draft?.tag!==tag){
      sessionStorage.removeItem(draftKey);
      return;
    }
    for(const k of props)if(k in draft)state[k]=draft[k];
    return ()=>{if(input() && draft.value!=null)input().value=draft.value;};
  }
  for(const event of ['input','change','click','pointerup','pointercancel'])
    listen(document,event,e=>{
      if(e.target.closest?.('#play,#stage'))save();
    });
  listen(window,'offline',()=>{save();disconnect();status('Offline · waiting for network');});
  listen(window,'online',sync);
  listen(navigator.connection,'change',()=>{
    // NetworkInformation also fires for bandwidth estimates. Coalesce bursts.
    clearTimeout(routeTimer);
    routeTimer=setTimeout(()=>{
      if(Date.now()-lastRouteCheck<4000)return;
      lastRouteCheck=Date.now();
      sync();
    },250);
  });
  listen(window,'pagehide',()=>{away=true;save();disconnect();});
  listen(window,'pageshow',e=>{if(away || e.persisted){away=false;sync();}});
  listen(document,'freeze',()=>{save();disconnect();});
  function wake(){
    if(away || document.hidden)return;
    if(state.socket && Date.now()-lastWake<350)return;
    lastWake=Date.now();
    sync();
  }
  // Control Center / Quick Settings may return focus without hiding the page.
  listen(window,'blur',()=>{blurAt=Date.now();});
  listen(window,'focus',()=>{
    if(blurAt && Date.now()-blurAt>750)wake();
    blurAt=0;
  });
  listen(document,'resume',wake);
  listen(document,'visibilitychange',()=>{
    if(document.hidden){
      lastWake=pingAt=0;
      save();
      // A paused timer may be delivered hours later on unlock.
      if(pending || !state.socket)disconnect();
      return;
    }
    wake();
  });
  listen(document.getElementById('leave-room'),'click',()=>{
    if(!confirm(state.data?.isHost?'Leave and pass host controls to another player?':'Leave this room?'))return;
    if(state.socket)send({type:'leave'});
    stop();
    location.assign(home);
  });
  connect();
  return {send,restore,sync,stop};
};

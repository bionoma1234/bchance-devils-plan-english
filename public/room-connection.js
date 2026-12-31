// Shared by JakBox and Devil's Plan. Keep the seat proof private to this tab.
window.connectRoom = function ({state,code,nick,token,net,home,receive,flash}) {
  const id=state.id||state.session;
  const key='room:'+code+':'+id;
  const resume=sessionStorage.getItem(key)||crypto.randomUUID();
  sessionStorage.setItem(key,resume);
  const url=new URL('/api/rooms/'+code+'/socket',location.href);
  url.protocol=location.protocol==='https:'?'wss:':'ws:';
  url.search=new URLSearchParams({name:nick,sessionId:id,hostToken:token,resume});
  let socket,timer,heartbeat,stopped=false,away=false,attempts=0,seen=0;
  const status=(label,live=false)=>{
    net.textContent=label;
    net.classList.toggle('connected',live);
  };
  net.setAttribute('role','status');
  function disconnect(){
    clearTimeout(timer);
    clearInterval(heartbeat);
    const old=socket;
    socket=state.socket=null;
    if(old && old.readyState<2)old.close();
  }
  function retry(){
    disconnect();
    if(stopped||away)return;
    if(!navigator.onLine){status('Offline · waiting for network');return;}
    status('Reconnecting…');
    const delay=Math.min(12000,500*2**Math.min(attempts++,5));
    timer=setTimeout(connect,delay+Math.random()*250);
  }
  function connect(){
    if(stopped||away)return;
    disconnect();
    if(!navigator.onLine){status('Offline · waiting for network');return;}
    status(state.data?'Reconnecting…':'Connecting…');
    const ws=socket=new WebSocket(url.href);
    timer=setTimeout(retry,10000);
    ws.onmessage=event=>{
      if(ws!==socket)return;
      seen=Date.now();
      try{
        const data=JSON.parse(event.data);
        if(data.type==='pong')return;
        if(data.type==='error'){flash(data.message);return;}
        if(data.type!=='state')return;
        if(!state.socket){
          clearTimeout(timer);
          state.socket=ws;
          attempts=0;
          document.getElementById('error').classList.add('hidden');
          // Chrome can remain in CLOSING without delivering a close event.
          // Check locally without sending extra network traffic.
          let lastPing=Date.now();
          heartbeat=setInterval(()=>{
            if(ws!==socket)return;
            const now=Date.now();
            if(ws.readyState!==WebSocket.OPEN || now-seen>21000)return retry();
            if(now-lastPing>=12000){
              lastPing=now;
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
        stopped=true;
        disconnect();
        status(e.code===4001?'Active in another tab':e.reason);
        return;
      }
      retry();
    };
  }
  // Never queue a tap for a later turn. Wait for the first personalized snapshot.
  function send(msg){
    if(state.socket?.readyState!==WebSocket.OPEN){
      flash('Reconnecting. Wait for Live and try again.');
      return false;
    }
    const m=state.data?.match;
    if(m && ['game_action','next_round'].includes(msg.type))
      msg.stage=[m.id,m.round,m.phase,m.deadline].join(':');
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
    document.addEventListener(event,e=>{
      if(e.target.closest?.('#play,#stage'))save();
    });
  addEventListener('offline',()=>{save();disconnect();status('Offline · waiting for network');});
  addEventListener('online',()=>{if(!socket || socket.readyState>=2)connect();});
  addEventListener('pagehide',()=>{away=true;save();disconnect();});
  addEventListener('pageshow',()=>{if(away){away=false;connect();}});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){save();return;}
    // A phone can wake with an apparently OPEN socket on an obsolete network.
    if(!socket || socket.readyState!==WebSocket.CONNECTING)connect();
  });
  document.getElementById('leave-room').onclick=()=>{
    if(!confirm(state.data?.isHost?'Leave and pass host controls to another player?':'Leave this room?'))return;
    if(state.socket)send({type:'leave'});
    stopped=true;
    disconnect();
    location.assign(home);
  };
  connect();
  return {send,restore};
};

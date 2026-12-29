// Read-only, bounded readiness gate for the two production origins.
// A Cloudflare upload may finish before every HTML asset reaches both edges.
import assert from 'node:assert/strict';

export const SKYVEIL_URL = 'https://riftcourt-arena.brian3-kim.chatgpt.site/';
export const releasePages = [
  {path:'/', marker:'id="skyveil"', stamp:'bchance-build'},
  {path:'/stonewake/', marker:'<title>Stonewake v2.0', stamp:'bchance-build'},
  {path:'/stonewake/releases/', marker:'v1.44 · Grimoire fusions'},
  {path:'/skyveil/', marker:SKYVEIL_URL, stamp:'bchance-build'},
  {path:'/skyveil/cover.webp', image:true},
  {path:'/jakbox/', marker:'jak:faker'},
  {path:'/pocket-pals/', marker:'<title>Pocket Ops', stamp:'pocket-build'},
];

export async function verifyReleasePages(origins, {sha='', deadlineMs=65000, intervalMs=3000, requestMs=12000, fetcher=fetch, now=Date.now, sleep=ms=>new Promise(r=>setTimeout(r,ms)), log=console.log}={}) {
  assert.ok(origins.length, 'At least one release origin required');
  if(sha) assert.match(sha,/^[a-f0-9]{40}$/i,'Expected full Git commit SHA');
  const until=now()+deadlineMs;
  const pending=origins.flatMap(origin=>releasePages.map(page=>({origin:origin.replace(/\/$/,''),...page})));
  const last=new Map();
  while(pending.length){
    const remaining=Math.max(1,until-now());
    const checks=await Promise.all(pending.map(async entry=>{
      const url=entry.origin+entry.path;
      try {
        const response=await fetcher(url,{headers:{'cache-control':'no-cache'},signal:AbortSignal.timeout(Math.min(requestMs,remaining))});
        if(response.status!==200){await response.body?.cancel();return {entry,reason:'HTTP '+response.status,fatal:response.status>=400&&response.status<500&&response.status!==404};}
        if(entry.image){
          const type=response.headers.get('content-type')||'';
          if(!type.toLowerCase().startsWith('image/webp')){await response.body?.cancel();return {entry,reason:'Expected WebP, got '+type};}
          const bytes=new Uint8Array(await response.arrayBuffer());
          if(bytes.length<12||String.fromCharCode(...bytes.slice(0,4))!=='RIFF'||String.fromCharCode(...bytes.slice(8,12))!=='WEBP')return {entry,reason:'Malformed WebP'};
          return {entry};
        }
        const html=await response.text();
        if(!html.includes(entry.marker))return {entry,reason:'Missing page marker'};
        if(sha&&entry.stamp&&!html.includes(`<meta name="${entry.stamp}" content="${sha}">`))return {entry,reason:'Expected commit has not reached this edge'};
        return {entry};
      }catch(err){return {entry,reason:String(err?.message||err)}}
    }));
    pending.length=0;
    for(const {entry,reason,fatal} of checks){
      const key=entry.origin+entry.path;
      if(fatal)throw new Error('Release access check failed: '+key+' '+reason);
      if(reason){pending.push(entry);last.set(key,reason)}
      else {last.delete(key);log('LIVE OK '+key+(sha&&entry.stamp?' @ '+sha.slice(0,8):''));}
    }
    if(!pending.length)return;
    if(now()>=until)throw new Error('Release readiness failed:\n'+[...last].map(([url,reason])=>url+': '+reason).join('\n'));
    log('Waiting for '+pending.length+' release page(s): '+[...last].map(([url,reason])=>url+' '+reason).join('; '));
    await sleep(Math.min(intervalMs,Math.max(0,until-now())));
  }
}

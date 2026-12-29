import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { verifyReleasePages,releasePages,SKYVEIL_URL } from './release-pages.mjs';
const sha='c'.repeat(40),old='d'.repeat(40),origins=['https://worker.example','https://catalog.example'];
const webp=new Uint8Array([82,73,70,70,4,0,0,0,87,69,66,80]);
function fixture(path,version=sha){const p=releasePages.find(x=>x.path===path);return p.image?new Response(webp,{headers:{'content-type':'image/webp'}}):new Response(`${p.marker}<meta name="${p.stamp}" content="${version}">`,{headers:{'content-type':'text/html'}})}
function sim(choose,opts={}){let clock=0;const calls=new Map(), logs=[];return {calls,logs,run:()=>verifyReleasePages(origins,{sha,deadlineMs:10,intervalMs:5,now:()=>clock,sleep:ms=>{clock+=ms},log:l=>logs.push(l),fetcher:async url=>{const n=(calls.get(url)||0)+1;calls.set(url,n);return choose(new URL(url),n)},...opts})}}
{
 const s=sim((u,n)=>u.host==='worker.example'&&u.pathname==='/skyveil/'&&n===1?new Response('',{status:404}):u.host==='catalog.example'&&u.pathname==='/'&&n===1?fixture(u.pathname,old):fixture(u.pathname));await s.run();
 assert.equal(s.calls.get(origins[0]+'/skyveil/'),2);assert.equal(s.calls.get(origins[1]+'/'),2);assert.equal(s.calls.get(origins[0]+'/'),1);assert.equal(s.calls.size,origins.length*releasePages.length);assert.equal(s.logs.filter(l=>l.startsWith('LIVE OK')).length,origins.length*releasePages.length);
}
{
 const s=sim(u=>u.pathname==='/skyveil/'?new Response('',{status:404}):fixture(u.pathname));await assert.rejects(s.run,/Release readiness failed:[\s\S]*worker.example\/skyveil\/: HTTP 404[\s\S]*catalog.example\/skyveil\/: HTTP 404/);assert.equal(s.calls.get(origins[0]+'/skyveil/'),3);
}
{
 const s=sim(u=>fixture(u.pathname,old));await assert.rejects(s.run,/Expected commit has not reached this edge/);
}
{
 const s=sim(u=>u.pathname.endsWith('.webp')?new Response('not an image',{headers:{'content-type':'image/webp'}}):fixture(u.pathname));await assert.rejects(s.run,/Malformed WebP/);
}
{
 const s=sim(u=>u.pathname==='/skyveil/'?new Response('',{status:403}):fixture(u.pathname));await assert.rejects(s.run,/Release access check failed:.*403/);assert.equal(s.calls.get(origins[0]+'/skyveil/'),1);
}
const launcher=readFileSync(new URL('../public/skyveil/index.html',import.meta.url),'utf8');
const catalog=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');assert.match(catalog,/href="\/skyveil\/"/);assert.match(launcher,/id="launch" href="https:\/\/riftcourt-arena\.brian3-kim\.chatgpt\.site\/"/);
const code=launcher.match(/<script>([\s\S]*?)<\/script>/)[1];
for(const [query,expected] of [['',''],['?room=abc234','?room=ABC234'],['?room=%20aBc234%20','?room=ABC234'],['?room=ABC123',''],['?room=https://evil.example',''],['?room=ABC234&owner=true&next=https://evil.example','?room=ABC234'],['?room=ABC2345','']]){
 const link={href:SKYVEIL_URL};let redirect;runInNewContext(code,{document:{getElementById:()=>link},URL,URLSearchParams,location:{search:query,replace:x=>redirect=x}});assert.equal(link.href,SKYVEIL_URL+expected);assert.equal(redirect,link.href);
}
console.log('PASS: bounded release propagation on both origins, stale commit/404/access-denial/asset failures, and seven room-link cases');

assert.equal(launcher,readFileSync(new URL('../public/riftcourt/index.html',import.meta.url),'utf8'));

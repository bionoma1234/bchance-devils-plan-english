// Verify the actual production document, bundle and WebSocket handshake together.
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import { resumeMatch } from './pocket-menu.mjs';
const executablePath=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync);
const browser=await chromium.launch({executablePath,headless:true});
try {
 const url='https://games.bchance.co/pocket-pals/';
 const open=async()=>{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  page.on('pageerror',e=>console.error('Pocket Ops client error',e.message));
  page.on('console',m=>{if(m.type()==='error')console.log('Pocket Ops browser error',m.text().slice(0,240))});
  page.on('response',r=>{if(r.status()>=400)console.log('Pocket Ops HTTP',r.status(),new URL(r.url()).pathname)});
  page.on('websocket',s=>{console.log('Pocket Ops connecting',s.url().split('/').slice(0,6).join('/'));s.on('socketerror',e=>console.log('Pocket Ops socket error',e))});
  page.setDefaultTimeout(12000);
  await page.goto(url);
  assert.match(await page.title(), /^Pocket Ops\b/);
  await page.waitForSelector('[data-act=quick] svg');
  await page.locator('[data-act=rooms]').tap();
  return page;
 };
 const a=await open();
 await a.locator('[data-act=host]').tap();
 await a.waitForSelector('#code, [data-page=error]');
 if(!await a.locator('#code').count())throw Error(await a.locator('dialog').innerText());
 const code=(await a.locator('#code').textContent()).trim();
 assert.match(code,/^[A-HJ-NP-Z2-9]{6}$/);
 const b=await open();
 await b.fill('#roomcode',code);
 await b.locator('[data-act=join]').tap();
 await a.waitForSelector('.team:last-child .seat:not(.open)');
 await a.locator('[data-act=start]').tap();
 await Promise.all([a,b].map(page=>page.waitForFunction(()=>/^1:2/.test(document.getElementById('clock').textContent))));
 // Exercise the live bundle inside a private match. The shared game clock
 // must continue advancing while a participant uses the display settings.
 const clock=await b.locator('#clock').textContent();
 await a.locator('#pause').tap();
 const full=a.locator('#panel [data-act=full]');
 await full.tap();
 await a.waitForFunction(()=>['native','fit'].includes(document.documentElement.dataset.screen));
 await full.tap();
 await a.waitForFunction(()=>document.documentElement.dataset.screen==='window');
 await resumeMatch(a);
 await Promise.all([a,b].map(page=>page.waitForFunction(before=>
  document.getElementById('clock').textContent!==before && !document.getElementById('battle').hidden,clock)));
 console.log('PASS LIVE: Pocket Ops private game in two mobile Chrome contexts with fullscreen and exit during play');
}finally{await browser.close()}

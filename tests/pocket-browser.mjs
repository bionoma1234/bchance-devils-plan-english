// Exercise the new game's static client before deployment. The Linux CI runner
// includes Chrome, while contributors without a browser can still run unit tests.
import { existsSync, createReadStream } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import assert from 'node:assert/strict';
const executablePath = process.env.CHROME_PATH || ['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync);
if (!process.env.CHROME_PATH && !process.env.GITHUB_ACTIONS) {
  console.log('Set CHROME_PATH to include browser checks outside CI.');
  process.exit(0);
}
if(!executablePath)throw Error('Chrome missing for browser tests.');
const {chromium}=await import('playwright-core');
const server=createServer((req,res)=>{
  const name=req.url.split('?')[0].replace(/^\/pocket-pals\//,'')||'index.html';
  const url=new URL('../public/pocket-pals/'+name,import.meta.url);
  if(!/^[a-z0-9-]+\.[a-z0-9]+$/i.test(name)||!existsSync(url)){
    res.writeHead(404);res.end();return;
  }
  res.writeHead(200,{'content-type':({js:'text/javascript',html:'text/html',css:'text/css',svg:'image/svg+xml',webp:'image/webp',woff:'font/woff'})[name.split('.')[1]]||'application/octet-stream'});
  createReadStream(url).pipe(res);
});
server.listen(0,'127.0.0.1');await once(server,'listening');
let browser;
try{
 browser=await chromium.launch({executablePath,headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 for(const [width,height] of [[1366,768],[390,844],[844,390],[360,740],[740,360]]) {
  const touch=width<1000;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:touch?2:1,hasTouch:touch,isMobile:touch});
  page.setDefaultTimeout(6500);
  const errors=[];page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  await page.goto('http://127.0.0.1:'+server.address().port+'/pocket-pals/');
  const btn=(key,i)=>page.locator('[data-act="'+key+'"]'+(i==null?'':'[data-i="'+i+'"]')+':visible').last();
  const press=(key,i)=>touch?btn(key,i).tap():btn(key,i).click();
  await page.waitForSelector('[data-act="quick"] svg');
  await page.evaluate(()=>document.fonts.ready);
  for(const key of ['quick','rooms','bots','gear','arenas','help']){
   const box=await btn(key).boundingBox();
   assert.ok(box && box.x>=-1 && box.y>=-1 && box.y+box.height<=height+1 && box.x+box.width<=width+1, key+' out of bounds at '+width+': '+JSON.stringify(box));
  }
  for (const label of ['#mapTitle','#gunTitle','#modeTitle']) {
    assert.ok(await page.locator(label).evaluate(el=>el.scrollWidth<=el.clientWidth+1),label+' clipped at '+width);
  }
  await press('gear');await press('hero',2);await press('kit',2);
  await page.fill('#nick','Pepper');await press('savegear');
  assert.equal(await page.textContent('#gunTitle'),'Rail M7');
  await press('arenas');await press('map',1);await press('mode',1);await press('savemap');
  await press('bots');await press('level',2);await press('practice');
  await page.waitForFunction(()=>document.getElementById('clock').textContent==='1:30');
  if(touch){
    await page.tap('#shoot');await page.tap('#move');
    await page.tap('#gear');await page.waitForSelector('#wheel:visible');
    await page.tap('.gadget[data-index="0"]');await page.waitForSelector('#aimBar:visible');
    await page.tap('#abort');await page.tap('#scope');
    await page.tap('#gear');await page.tap('.gadget[data-index="1"]');
    await page.touchscreen.tap(width*.48,height*.50);
    await page.waitForSelector('#aimBar',{state:'hidden'});
  }else{
    await page.keyboard.down('d');await page.keyboard.down('f');
    await page.waitForFunction(()=>document.getElementById('ammo').textContent!=='4 / 4');
    await page.keyboard.up('d');await page.keyboard.up('f');
    await page.keyboard.press('r');await page.waitForFunction(()=>document.getElementById('ammo').textContent==='Reloading');
    await page.keyboard.press('e');await page.waitForSelector('#wheel:visible');
    await page.keyboard.press('3');await page.waitForSelector('#intel:visible');
    const unit=await page.textContent('#unit');
    await page.keyboard.press('Tab');
    await page.waitForFunction(old=>document.getElementById('unit').textContent!==old,unit);
  }
  await press('pause');await press('resume');await press('pause');await press('home');
  await press('rooms');await press('join');assert.match(await page.textContent('#feedback'),/code/);
  await page.locator('#panel [aria-label=Close]').click();
  await press('arenas');await press('map',3);await press('editmap');
  if(width===1366){
   await page.click('#camera');await page.waitForSelector('#freeze:visible');await page.click('#freeze');
   assert.equal(await page.locator('video').count(),0);
  }
  const editor=page.locator('#editor');await editor.scrollIntoViewIfNeeded();
  const rect=await editor.boundingBox();
  const move=(x,y)=>page.mouse.move(rect.x+rect.width*x,rect.y+rect.height*y);
  await move(.2,.25);await page.mouse.down();await move(.32,.55);await page.mouse.up();
  assert.equal(await page.textContent('#count'),'1 / 12');
  await press('usecapture');assert.equal(await page.textContent('#mapTitle'),'Live Capture');
  assert.deepEqual(errors,[]);
  console.log('PASS: Pocket Ops '+width+'x'+height+' controls, gear, arenas, local match and capture.');
  await page.close();
 }
}finally{await browser?.close();server.close()}

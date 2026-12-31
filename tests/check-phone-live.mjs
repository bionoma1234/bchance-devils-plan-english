// This checks the diagnostic itself in Linux browsers. These test events
// are simulated and do not count as a phone, screen lock or carrier handoff.
import assert from 'node:assert/strict';
import {chromium,webkit,devices} from 'playwright-core';
const engine=process.argv[2];
const safari=engine==='webkit';
const browser=await (safari?webkit.launch():chromium.launch({executablePath:'/usr/bin/google-chrome'}));
const page=await browser.newPage({...devices[safari?'iPhone 13':'Pixel 5'],viewport:{width:safari?375:360,height:720}});
page.setDefaultTimeout(38000);
const errors=[];
page.on('pageerror',e=>errors.push(e.message.replace(/\S*:\/\/\S+/g,'[URL]').slice(0,90)));
page.on('console',m=>{if(m.text().includes('Invalid room update'))errors.push('Bad update')});
await page.addInitScript(()=>{
  const Native=window.WebSocket;
  window.allSockets=[];
  window.routeSamples=0;
  window.WebSocket=class extends Native {
    constructor(...args){
      if(String(args[0]).includes('/api/phone-check/network') && location.search.includes('network=1')){
        // Deterministic provider comparison only. Actual room traffic uses the live service.
        const fake={close(){}};
        const routes=[64500,64500,64500,64501,64501,64501,64500,64500];
        const network=routes[window.routeSamples++];
        setTimeout(()=>fake.onmessage({data:JSON.stringify({network})}),25);
        return fake;
      }
      super(...args);
      if(String(args[0]).includes('/api/phone-check/network')){
        this.addEventListener('message',e=>{if(JSON.parse(e.data).network)window.routeSamples++});
      }else window.allSockets.push(this);
    }
    send(message){if(!this.quiet)super.send(message);}
  };
});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function step(i){
  await page.waitForFunction(i=>document.getElementById('step').textContent.startsWith('STEP '+i)
    ||document.getElementById('step').textContent==='SESSION CLOSED',i);
  assert.equal(await page.locator('#step').innerText(),'STEP '+i+' OF 4');
  assert.equal(await page.locator('#rooms li').count(),11);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  console.log('PHONE CHECK',engine,'production step',i,'simulated lifecycle');
}
async function background(ms,freeze){
  await page.evaluate(freeze=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
    if(freeze)document.dispatchEvent(new Event('freeze'));
  },freeze);
  await sleep(ms);
  await page.evaluate(freeze=>{
    if(freeze)document.dispatchEvent(new Event('resume'));
    Object.defineProperty(document,'hidden',{configurable:true,value:false});
    document.dispatchEvent(new Event('visibilitychange'));
  },freeze);
}
try{
  const response=await page.goto('https://games.bchance.co/phone-check/');
  assert.equal(response.status(),200);
  await page.locator('#run').tap();
  await step(1);
  assert.equal(await page.locator('#run').isEnabled(),false);
  await background(5200,false);
  await page.locator('#run').tap();
  await step(2);
  await background(10300,true);
  await page.locator('#run').tap();
  await step(3);
  const openBefore=await page.evaluate(()=>{
    const live=window.allSockets.filter(s=>s.readyState===1);
    for(const ws of live)ws.quiet=true;
    window.dispatchEvent(new Event('online'));
    return live.length;
  });
  assert.equal(openBefore,22);
  await page.locator('#run').tap();
  await step(4);
  assert.equal(await page.evaluate(()=>window.allSockets.filter(s=>s.quiet&&s.readyState===1).length),0);
  await page.context().setOffline(true);
  await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
  await sleep(750);
  await page.context().setOffline(false);
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.locator('#run').tap();
  await page.locator('#report').waitFor();
  const report=await page.inputValue('#text');
  assert.equal((report.match(/11\/11 synced|11\/11 ·/g)||[]).length,4);
  assert.equal((report.match(/(Synced|Advanced) · \d+ ms/g)||[]).length,44);
  assert.ok(!/hostToken|sessionId|\/socket|privateNotes|[0-9a-f]{8}-[0-9a-f]{4}/i.test(report));
  assert.equal(await page.evaluate(()=>window.allSockets.filter(s=>s.readyState<2).length),0);
  assert.deepEqual(errors,[]);
  assert.ok(await page.evaluate(()=>window.routeSamples>=6),'No real route samples returned');
  console.log('PHONE CHECK silent path latency ms',report.split('Switch to cellular · ').at(-1).split('Return to Wi-Fi · ')[0].match(/\d+ ms/g)?.join(', '));
  console.log('PASS LIVE diagnostic',engine,'44/44 game checks, simulated app switch, freeze, silent path and offline to online. No physical device claim.');
  await page.goto('https://games.bchance.co/phone-check/?network=1');
  await page.locator('#run').tap();
  await page.locator('#step').filter({hasText:'STEP 1 OF 2'}).waitFor();
  await page.locator('#run').tap();
  await page.locator('#step').filter({hasText:'STEP 2 OF 2'}).waitFor();
  await page.locator('#run').tap();
  await page.locator('#report').waitFor();
  const quick=await page.inputValue('#text');
  assert.equal((quick.match(/11\/11 ·/g)||[]).length,2);
  assert.match(quick,/original provider restored/);
  assert.match(quick,/provider changed/);
  assert.ok(!quick.includes('64500')&&!quick.includes('64501'));
  assert.deepEqual(errors,[]);
  console.log('PASS LIVE short check',engine,'22/22 game checks with synthetic network samples, delayed provider change in both directions');
}catch(e){
  console.error('PHONE CHECK failed',engine,errors.slice(0,2),e.message.replace(/\S*:\/\/\S+/g,'[URL]').slice(0,260),
    await page.locator('#signal').textContent({timeout:2000}).catch(()=>'no diagnostic'),
    (await page.locator('#rooms').allTextContents()).join('').slice(0,700));
  process.exitCode=1;
}finally{await browser.close();}

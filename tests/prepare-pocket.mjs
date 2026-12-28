// Roll up the game for a single request on mobile. Restore the source entry
// point when Wrangler exits, including after an interrupted deployment.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const dir='public/pocket-pals/',index=dir+'index.html';
const html=readFileSync(index,'utf8');
const {outputFiles:[app]}=await build({entryPoints:[dir+'app.js'],bundle:true,minify:true,format:'iife',write:false,charset:'utf8',target:['chrome95','safari15.4']});
if(/<\/script/i.test(app.text))throw Error('Invalid inline script');
try{
 writeFileSync(index,html.replace('<script type="module" src="app.js"></script>','').replace('</body>',()=>'<script>'+app.text+'</script></body>'));
 const result=spawnSync('wrangler',['deploy'],{stdio:'inherit',shell:process.platform==='win32'});
 if(result.error)throw result.error;
 process.exitCode=result.status??1;
}finally{writeFileSync(index,html)}

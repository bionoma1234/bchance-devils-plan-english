// Roll up the game for a single request on mobile. Restore the source entry
// point when Wrangler exits, including after an interrupted deployment.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const dir='public/pocket-pals/',index=dir+'index.html';
const html=readFileSync(index,'utf8');
const version=process.env.GITHUB_SHA || '';
const releasePages=['public/index.html','public/stonewake/index.html','public/skyveil/index.html','public/riftcourt/index.html'].map(path=>({path,html:readFileSync(path,'utf8')}));
const page=/^[0-9a-f]{40}$/.test(version)
 ? html.replace('<head>','<head><meta name="pocket-build" content="'+version+'">')
 : html;
const {outputFiles:[app]}=await build({entryPoints:[dir+'app.js'],bundle:true,minify:true,format:'iife',write:false,charset:'utf8',target:['chrome95','safari15.4']});
if(/<\/script/i.test(app.text))throw Error('Invalid inline script');
try{
 if(/^[0-9a-f]{40}$/.test(version))for(const {path,html:source} of releasePages){
  if(!source.includes('<head>'))throw Error('Missing head in '+path);
  writeFileSync(path,source.replace('<head>','<head><meta name="bchance-build" content="'+version+'">'));
 }
 writeFileSync(index,page.replace('<script type="module" src="app.js"></script>','').replace('</body>',()=>'<script>'+app.text+'</script></body>'));
 const result=spawnSync('wrangler',['deploy'],{stdio:'inherit',shell:process.platform==='win32'});
 if(result.error)throw result.error;
 process.exitCode=result.status??1;
}finally{writeFileSync(index,html);for(const {path,html:source} of releasePages)writeFileSync(path,source)}

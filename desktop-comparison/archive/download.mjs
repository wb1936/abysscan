import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const records=[];
async function save(file,url,license){
  const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error(`${response.status}: ${url}`);
  const data=Buffer.from(await response.arrayBuffer());
  const destination=path.join(root,file);
  fs.mkdirSync(path.dirname(destination),{recursive:true});
  fs.writeFileSync(destination,data,{flag:'wx'});
  records.push({file,url,license,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')});
  return data.toString('utf8');
}
await save('vendor/winbox.js','https://raw.githubusercontent.com/nextapps-de/winbox/0.2.82/dist/winbox.bundle.min.js','Apache-2.0');
await save('licenses/winbox.txt','https://raw.githubusercontent.com/nextapps-de/winbox/0.2.82/LICENSE','Apache-2.0');
await save('vendor/jspanel.js','https://raw.githubusercontent.com/Flyer53/jsPanel4/master/dist/jspanel.min.js','MIT');
await save('vendor/jspanel.css','https://raw.githubusercontent.com/Flyer53/jsPanel4/master/dist/jspanel.css','MIT');
await save('licenses/jspanel.txt','https://raw.githubusercontent.com/Flyer53/jsPanel4/master/LICENSE','MIT');
for(const [id,url,licenseUrl] of [
  ['98','https://jdan.github.io/98.css/98.css','https://raw.githubusercontent.com/jdan/98.css/main/LICENSE'],
  ['xp','https://botoxparty.github.io/XP.css/XP.css','https://raw.githubusercontent.com/botoxparty/XP.css/main/LICENSE'],
  ['7','https://khang-nd.github.io/7.css/7.css','https://raw.githubusercontent.com/khang-nd/7.css/main/LICENSE']
]){
  const css=await save(`vendor/${id}/theme.css`,url,'MIT');
  await save(`licenses/${id}.txt`,licenseUrl,'MIT');
  const assets=new Set([...css.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g)].map(m=>m[1]).filter(s=>!s.startsWith('data:')));
  for(const asset of assets){
    const remote=new URL(asset,url);
    if(remote.origin!==new URL(url).origin||asset.includes('..')||asset.startsWith('/'))throw Error('Unexpected stylesheet asset');
    await save(`vendor/${id}/${asset}`,remote.href,'Third-party font/artwork: inspect upstream notices; evaluation only');
  }
}
const mac=await save('previews/mac/index.html','https://raw.githubusercontent.com/StarKnightt/macos-web/main/index.html','MIT code; external media retain their own licenses');
await save('licenses/mac.txt','https://raw.githubusercontent.com/StarKnightt/macos-web/main/LICENSE','MIT');
await save('licenses/mac-README.md','https://raw.githubusercontent.com/StarKnightt/macos-web/main/README.md','MIT / asset credits');
for(const [file,remote] of [['index.html','index.html'],['scripts/main.js','scripts/main.js'],['style/main.css','style/main.css'],['data/data.json','data/data.json']]){
  await save('previews/vanilla/'+file,'https://raw.githubusercontent.com/Yashaswirai/vanilla-desktop-os/main/'+remote,'MIT declared in README; asset rights not independently verified');
}
await save('licenses/vanilla-README.md','https://raw.githubusercontent.com/Yashaswirai/vanilla-desktop-os/main/README.md','README declares MIT; no standalone LICENSE');
await save('previews/vanilla/tailwind.js','https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.1.18/dist/index.global.js','MIT');
await save('licenses/tailwind.txt','https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.1.18/LICENSE','MIT');
// Keep the downloaded original unchanged. This preview adapter replaces only its remote compiler URL.
const original=fs.readFileSync(path.join(root,'previews/vanilla/index.html'),'utf8');
fs.writeFileSync(path.join(root,'previews/vanilla/local.html'),original.replace('https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4','./tailwind.js'),{flag:'wx'});
// Fetch only repository-owned images referenced by this small example, not arbitrary application URLs.
const assetList=await(await fetch('https://api.github.com/repos/Yashaswirai/vanilla-desktop-os/git/trees/main?recursive=1',{signal:AbortSignal.timeout(30000)})).json();
if(!Array.isArray(assetList.tree)||assetList.truncated)throw Error('Incomplete vanilla asset listing');
for(const entry of assetList.tree.filter(e=>e.type==='blob'&&e.path.startsWith('assets/')&&/\.(png|webp|jpg|svg)$/i.test(e.path))){
  if(entry.size>3000000)continue;
  await save('previews/vanilla/'+entry.path,'https://raw.githubusercontent.com/Yashaswirai/vanilla-desktop-os/main/'+entry.path,'Asset license unverified; private evaluation only');
}
fs.writeFileSync(path.join(root,'downloads.json'),JSON.stringify({note:'Kimi is external-reference only: no reusable license verified. No external media downloaded for macOS. Runtime network is restricted by the gallery server.',files:records},null,2),{flag:'wx'});
console.log(JSON.stringify({downloaded:records.length,bytes:records.reduce((s,f)=>s+f.bytes,0)}));

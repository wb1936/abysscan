import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
// Private-evaluation mirror of https://macos27.kimi.page/ (public static assets only; Kimi analytics/watermark SDKs skipped).
const base='https://macos27.kimi.page/';
const root=path.dirname(fileURLToPath(import.meta.url));
const directory=path.join(root,'sources/kimi-macos27');
if(fs.existsSync(directory))throw Error('Kimi macOS 27 preview already exists; refusing overwrite');
fs.mkdirSync(directory,{recursive:true});
const files=[];
const fetchedOn=new Date().toISOString();
async function save(relative,url,headers){const r=await fetch(url,{headers,signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error(r.status+' '+url);const data=Buffer.from(await r.arrayBuffer());const full=path.join(directory,relative);fs.mkdirSync(path.dirname(full),{recursive:true});fs.writeFileSync(full,data,{flag:'wx'});files.push({file:relative,url,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex'),fetched:fetchedOn,contentType:r.headers.get('content-type')});return data.toString('utf8')}
const html=await save('original.html',base);
const js=html.match(/src="\.\/(assets\/[^"]+\.js)"/)[1];
const css=html.match(/href="\.\/(assets\/[^"]+\.css)"/)[1];
for(const file of [js,css])await save(file,new URL(file,base).href);
// Runtime-referenced public files found in the bundle (wallpapers, Photos, Music covers/tracks, podcast cover).
const names=['wallpaper-tahoe-day','wallpaper-glass-light','wallpaper-glass-dark','wallpaper-aurora','wallpaper-bigsur','cover-1','cover-2','cover-3','cover-4','photo-1','photo-2','photo-3','photo-4','photo-5','photo-6','photo-7','photo-8','podcast-cover'].map(n=>n+'.jpg').concat(['track-1','track-2','track-3','track-4'].map(n=>n+'.mp3'));
for(let offset=0;offset<names.length;offset+=4)await Promise.all(names.slice(offset,offset+4).map(n=>save(n,new URL(n,base).href)));
// Inter variable font (Google Fonts, SIL OFL): downloaded so the offline mirror keeps the same typography.
const fontUrl=html.match(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/)[1].replaceAll('&amp;','&');
let fontCss=await save('fonts/inter-google.css',fontUrl,{'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'});
const fontFiles=[...new Set([...fontCss.matchAll(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/g)].map(m=>m[1]))];
for(const [i,url] of fontFiles.entries()){const name='fonts/inter-'+i+'.woff2';await save(name,url);fontCss=fontCss.replaceAll(url,'./inter-'+i+'.woff2')}
fs.writeFileSync(path.join(directory,'fonts/inter.css'),fontCss,{flag:'wx'});
const policy=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; media-src 'self' blob:; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">`;
// The original bundle stays byte-identical. Only the HTML shell is adapted: CSP added, remote font replaced, Kimi SDK removed.
const local=html.replace('<head>','<head>'+policy)
  .replace(/<link rel="preconnect"[^>]*>\s*/g,'')
  .replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/,'<link href="./fonts/inter.css" rel="stylesheet"/>')
  .replace(/<script src="https:\/\/www\.kimi\.com\/sdk-seed\.js"[^>]*><\/script>/,'');
fs.writeFileSync(path.join(directory,'local.html'),local,{flag:'wx'});
fs.writeFileSync(path.join(directory,'provenance.json'),JSON.stringify({project:'macos27.kimi.page (Kimi-generated "macOS 27" web simulation)',site:base,fetched:fetchedOn,license:'No license verified. No LICENSE file or license text is served. Treat all code and artwork as all-rights-reserved. Private local evaluation only; not for redistribution. Inter font is SIL OFL 1.1 (Google Fonts). Apple names/Liquid Glass design language belong to Apple.',skipped:['https://www.kimi.com/sdk-seed.js','https://statics.kimi.ai/sdk/publish.DaygGu2u.min.js','https://lf3-data.volccdn.com/obj/data-static/log-sdk/collect/5.0/collect-rangers-v5.2.14.js','https://gator.volces.com/*'],adaptations:'local.html only: CSP (self-only), local Inter font CSS, Kimi SDK script and preconnect hints removed. Bundle, CSS and media are byte-identical to the live site.',files},null,2),{flag:'wx'});
console.log(JSON.stringify({files:files.length,bytes:files.reduce((s,f)=>s+f.bytes,0)}));

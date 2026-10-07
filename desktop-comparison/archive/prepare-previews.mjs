import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const csp=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'none'; media-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">`;
const shim=`<script>for(const name of ['localStorage','sessionStorage']){const data=new Map();Object.defineProperty(window,name,{configurable:true,value:{getItem:key=>data.get(String(key))??null,setItem:(key,value)=>data.set(String(key),String(value)),removeItem:key=>data.delete(String(key)),clear:()=>data.clear(),key:index=>[...data.keys()][index]??null,get length(){return data.size}}})}</script>`;
const root=new URL('./',import.meta.url);
const mac=fs.readFileSync(new URL('previews/mac/index.html',root),'utf8').replace(/<head>/i,'<head>'+csp+shim);
fs.writeFileSync(new URL('previews/mac/local.html',root),mac,{flag:'wx'});
const vanillaPath=fileURLToPath(new URL('previews/vanilla/local.html',root));
const vanilla=fs.readFileSync(vanillaPath,'utf8');
// The original vendor index remains preserved separately; only the already-authored adapter is updated.
fs.writeFileSync(new URL('previews/vanilla/sandboxed.html',root),vanilla.replace(/<head>/i,'<head>'+csp+shim),{flag:'wx'});

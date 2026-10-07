// Writes local.html next to each mirrored Kimi page and records it in provenance.json.
// original.html and every other mirrored file stay byte-identical; local.html is the only derived file.
// Changes: removes the kimi.com analytics seed script, adds a restrictive CSP and memory-only storage
// (sandbox="allow-scripts" iframes have an opaque origin, where localStorage throws).
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; frame-src 'none'; media-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">`;
const storage = `<script>for(const name of ['localStorage','sessionStorage']){const m=new Map();Object.defineProperty(window,name,{configurable:true,value:{getItem:k=>m.get(String(k))??null,setItem:(k,v)=>m.set(String(k),String(v)),removeItem:k=>m.delete(String(k)),clear:()=>m.clear(),key:i=>[...m.keys()][i]??null,get length(){return m.size}}})}</script>`;
for (const slug of ['kimi-windows11', 'kimi-win11']) {
  const directory = path.join(root, 'previews', slug);
  const provenancePath = path.join(directory, 'provenance.json');
  const provenance = JSON.parse(fs.readFileSync(provenancePath, 'utf8'));
  if (provenance.adapterFiles) throw Error(slug + ' already adapted');
  const original = fs.readFileSync(path.join(directory, 'original.html'), 'utf8');
  const local = original
    .replace(/<script src="https:\/\/www\.kimi\.com\/sdk-seed\.js"[^>]*><\/script>/, '')
    .replace(/<head>/, '<head>' + policy + storage);
  if (local.includes('kimi.com')) throw Error('analytics script still present in ' + slug);
  const data = Buffer.from(local, 'utf8');
  fs.writeFileSync(path.join(directory, 'local.html'), data, { flag: 'wx' });
  provenance.adapterFiles = [{
    file: 'local.html',
    derivedFrom: 'original.html',
    bytes: data.length,
    sha256: createHash('sha256').update(data).digest('hex'),
    changes: ['removed https://www.kimi.com/sdk-seed.js', 'added restrictive CSP meta (frame-src none, connect-src none)', 'added memory-only localStorage/sessionStorage shim'],
  }];
  provenance.adaptations = 'Mirrored files are original bytes. Only local.html is derived (see adapterFiles).';
  fs.writeFileSync(provenancePath, JSON.stringify(provenance, null, 2));
  console.log(slug, 'local.html', data.length);
}

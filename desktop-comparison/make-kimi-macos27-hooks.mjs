import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
// Derives a hook-exposing copy of the Kimi macOS 27 bundle for private evaluation. The original bundle stays byte-identical.
// The store/function names are minified identifiers of build index-Bfk0NWYJ.js and must be re-mapped if the site is re-mirrored.
const directory=path.join(path.dirname(fileURLToPath(import.meta.url)),'sources/kimi-macos27');
const bundle='assets/index-Bfk0NWYJ.js', hooked='assets/index-Bfk0NWYJ.hooks.js';
const expected=JSON.parse(fs.readFileSync(path.join(directory,'provenance.json'),'utf8'));
const original=fs.readFileSync(path.join(directory,bundle));
if(createHash('sha256').update(original).digest('hex')!==expected.files.find(f=>f.file===bundle).sha256)throw Error('Bundle differs from provenance; identifiers may not match');
const hook='\n;window.__macos27={wins:Ee,sys:we,phase:_o,apps:Pt,notify:Ve,ui:ze,fs:je,open:Le,app:Ut,registry:_1,installed:qu,clipboard:ln,wallpapers:B0,sounds:O};\n';
fs.writeFileSync(path.join(directory,hooked),Buffer.concat([original,Buffer.from(hook)]));
fs.writeFileSync(path.join(directory,'hooks.html'),fs.readFileSync(path.join(directory,'local.html'),'utf8').replace('./'+bundle,'./'+hooked));
const sha=file=>createHash('sha256').update(fs.readFileSync(path.join(directory,file))).digest('hex');
expected.derivedFiles=[hooked,'hooks.html','local.html','fonts/inter.css','serve.mjs'].map(file=>({file,bytes:fs.statSync(path.join(directory,file)).size,sha256:sha(file),note:file===hooked?'original bundle + one appended statement exposing window.__macos27':'adapted/authored locally; not original Kimi bytes'}));
fs.writeFileSync(path.join(directory,'provenance.json'),JSON.stringify(expected,null,2));
console.log('derived',expected.derivedFiles.length);

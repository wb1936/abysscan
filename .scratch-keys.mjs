import fs from 'node:fs';
const t = fs.readFileSync('desktop-comparison/previews/macos-final/assets/macos-final.js', 'utf8');
const start = t.indexOf('const OF=Object.freeze');
const body = t.slice(start, start + 60000);
for (const k of process.argv.slice(2)) console.log(k, body.match(new RegExp(`[{,]${k}:(\\w+)`))?.[1] ?? 'MISSING');

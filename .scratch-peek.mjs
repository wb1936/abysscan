import fs from 'node:fs';
const [, , file, key, before = '0', after = '2000', nth = '0'] = process.argv;
const text = fs.readFileSync(file, 'utf8');
let index = -1;
for (let n = 0; n <= Number(nth); n += 1) index = text.indexOf(key, index + 1);
if (index < 0) console.log('NOT FOUND');
else console.log(`@${index}\n${text.slice(Math.max(0, index - Number(before)), index + Number(after))}`);

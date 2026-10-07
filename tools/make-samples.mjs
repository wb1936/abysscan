// Builds samples/bundle.zip. With --bomb <dir> (dir must be inside the OS temp directory),
// also writes a nested zip bomb that exceeds the SPEC section 5.3 caps.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const samples = join(root, 'samples');
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

function zip(entries) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const { name, data, method } of entries) {
    const nameBytes = Buffer.from(name);
    const packed = method === 8 ? deflateRawSync(data, { level: 9 }) : data;
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    parts.push(local, nameBytes, packed);

    const header = Buffer.alloc(46);
    header.writeUInt32LE(0x02014b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(20, 6);
    header.writeUInt16LE(method, 10);
    header.writeUInt16LE(DOS_DATE, 14);
    header.writeUInt32LE(crc, 16);
    header.writeUInt32LE(packed.length, 20);
    header.writeUInt32LE(data.length, 24);
    header.writeUInt16LE(nameBytes.length, 28);
    header.writeUInt32LE(offset, 42);
    central.push(header, nameBytes);

    offset += local.length + nameBytes.length + packed.length;
  }

  const centralBytes = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBytes.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, centralBytes, end]);
}

function nestedBomb() {
  let archive = zip([
    { name: 'zeros.bin', data: Buffer.alloc(60 * 1024 * 1024), method: 8 },
    ...Array.from({ length: 50 }, (_, index) => ({ name: `pad-${index}.txt`, data: Buffer.from('x'), method: 8 })),
  ]);
  for (let depth = 1; depth <= 4; depth++) {
    archive = zip([{ name: `level-${depth}.zip`, data: archive, method: 0 }]);
  }
  return archive;
}

const bundle = zip([
  { name: 'clean-chart.py', data: readFileSync(join(samples, 'clean-chart.py')), method: 8 },
  { name: 'obfuscated-hello.ps1', data: readFileSync(join(samples, 'obfuscated-hello.ps1')), method: 0 },
]);
writeFileSync(join(samples, 'bundle.zip'), bundle);
console.log(`wrote samples/bundle.zip (${bundle.length} bytes)`);

const bombFlag = process.argv.indexOf('--bomb');
if (bombFlag !== -1) {
  const dir = resolve(process.argv[bombFlag + 1] ?? '');
  if (!dir.startsWith(resolve(tmpdir()) + sep)) throw new Error('--bomb must point inside the OS temp directory');
  mkdirSync(dir, { recursive: true });
  const bomb = nestedBomb();
  writeFileSync(join(dir, 'bomb.zip'), bomb);
  console.log(`wrote ${join(dir, 'bomb.zip')} (${bomb.length} bytes)`);
}

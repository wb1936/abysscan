// Code-drawn pixel art used until the RetroDiffusion fish and clam sprites exist (design §5–6 fallbacks).
// One canvas pixel is one art pixel; CSS scales the canvas by whole multiples of --u with nearest-neighbour edges.

export const FISH_W = 24;
export const FISH_H = 12;

// Body shapes, nose to the right: o outline, b body, s belly, f fin, e eye, . empty.
const SHAPES = [
  [ // slim
    '........................',
    '........................',
    '..f.......oooooooo......',
    '.ff.....oobbbbbbbboo....',
    'fff...oobbbbbbbbbbbbo...',
    'ffooobbbbbbbbbbbbbbebo..',
    'ffooobssssssssssssssso..',
    'fff...oosssssssssssso...',
    '.ff.....oossssssssoo....',
    '..f.......oooooooo......',
    '........................',
    '........................',
  ],
  [ // round
    '........................',
    '.........ooooooo........',
    '......ooobbbbbbboo......',
    '..f..obbbbbbbbbbbbo.....',
    '.ff.obbbbbbbbbbbbbbo....',
    'ffooobbbbbbbbbbbbbebo...',
    'ffooobbssssssssssbbbo...',
    '.ff.obssssssssssssso....',
    '..f..osssssssssssso.....',
    '......oooosssssooo......',
    '.........ooooooo........',
    '........................',
  ],
  [ // long
    '........................',
    '........................',
    '........................',
    '.f....ooooooooooooo.....',
    'ff..oobbbbbbbbbbbbboo...',
    'fffoobbbbbbbbbbbbbbbbeo.',
    'fffoobssssssssssssssoo..',
    'ff..ooosssssssssssooo...',
    '.f....ooooooooooooo.....',
    '........................',
    '........................',
    '........................',
  ],
];

const PALETTES = [
  { o: '#17445e', b: '#7fc0d4', s: '#d6f4f2', f: '#9fd6e0', e: '#06182a' },
  { o: '#5b2f1c', b: '#f08a63', s: '#fbe3cf', f: '#f4d06a', e: '#06182a' },
  { o: '#1d3f2b', b: '#6fcf8a', s: '#e1f7d8', f: '#b8f0a0', e: '#06182a' },
  { o: '#3b2760', b: '#a98be0', s: '#ece0ff', f: '#d2bfff', e: '#06182a' },
  { o: '#5a4a12', b: '#f4d06a', s: '#fff3c4', f: '#f08a63', e: '#06182a' },
  { o: '#2c2c3c', b: '#8e9cb4', s: '#dfe6f2', f: '#b5c1d6', e: '#06182a' },
];

// Stable hash of the species name only (never of file content).
const hashName = name => [...String(name)].reduce((total, character) => (total * 31 + character.charCodeAt(0)) >>> 0, 7);

function paint(canvas, rows, palette, width, height) {
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((key, x) => {
    if (palette[key]) { context.fillStyle = palette[key]; context.fillRect(x, y, 1, 1); }
  }));
  return canvas;
}

export function drawFish(doc, species) {
  const seed = hashName(species);
  return paint(doc.createElement('canvas'), SHAPES[seed % SHAPES.length], PALETTES[Math.floor(seed / 7) % PALETTES.length], FISH_W, FISH_H);
}

// Bite marks: square notches cleared from the fish, one more per bite. `count` of 0 restores nothing (call before painting).
const NOTCHES = [[16, 1, 5, 4], [3, 6, 5, 5], [10, 8, 5, 4], [8, 1, 5, 4], [18, 7, 5, 5], [12, 4, 5, 4]];

export function biteFish(canvas, count) {
  const context = canvas.getContext('2d');
  for (const [x, y, w, h] of NOTCHES.slice(0, count)) context.clearRect(x, y, w, h);
}

export function clearFish(canvas) {
  canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
}

// A grey pixel blob for a creature whose sprite sheet is not drawn yet.
export function drawSilhouette(doc) {
  const rows = [
    '................', '....oooooooo....', '..oobbbbbbbboo..', '.obbbbbbbbbbbbo.', 'obbbwbbbbbbwbbbo', 'obbbbbbbbbbbbbbo',
    'obbbbbooooobbbbo', '.obbbboooobbbbo.', '..obobobobobbo..', '..o.o.o.o.o.o...', '................', '................',
  ];
  return paint(doc.createElement('canvas'), rows, { o: '#030a14', b: '#3c8aa0', w: '#effcf8' }, 16, 12);
}

export const SHELL_W = 56;
export const SHELL_H = 16;

// One half of the giant clam: a ridged dome whose widest edge is the opening. The lid is the bottom half flipped.
export function drawShell(doc, lid) {
  const canvas = doc.createElement('canvas');
  canvas.width = SHELL_W;
  canvas.height = SHELL_H;
  const context = canvas.getContext('2d');
  const centre = (SHELL_W - 1) / 2;
  const inside = (x, row) => ((x - centre) / (SHELL_W / 2)) ** 2 + (row / SHELL_H) ** 2 <= 1;
  for (let row = 0; row < SHELL_H; row += 1) {
    for (let x = 0; x < SHELL_W; x += 1) {
      if (!inside(x, row)) continue;
      const rim = row === 0 || !inside(x - 1, row) || !inside(x + 1, row) || !inside(x, row + 1);
      const ridge = Math.abs(x - centre) % 6 < 1.2;
      context.fillStyle = rim ? '#2a2540' : ridge ? '#e3a981' : '#c47e5a';
      context.fillRect(x, lid ? SHELL_H - 1 - row : row, 1, 1);
    }
  }
  return canvas;
}

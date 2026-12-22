// Run with `node scripts/export-covers.mjs` after adding or replacing a catalog cover.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { materials } from '../src/javascripts/data/catalog.mjs';
import { markerProfile } from '../src/javascripts/components/marker-profile.js';
import { coverSizes } from './cover-sizes.mjs';

const assets = new URL('../src/images/', import.meta.url);
const profiles = {};
for (const { cover } of materials) {
  if (!cover || profiles[cover[0]]) continue;
  const input = fileURLToPath(new URL(cover[0], assets));
  const size = 128;
  const pam = execFileSync('dwebp', [input, '-quiet', '-resize', String(size), String(size), '-pam', '-o', '-']);
  const end = 'ENDHDR\n';
  const pixels = pam.subarray(pam.indexOf(end) + end.length);
  if (pixels.length !== size * size * 4) throw new Error(`Expected RGBA data for ${input}`);
  profiles[cover[0]] = markerProfile(pixels, size, cover[1], cover[2]);

  for (const [width, file] of coverSizes(cover)) {
    if (!file.startsWith('covers/')) continue;
    const output = fileURLToPath(new URL(file, assets));
    mkdirSync(dirname(output), { recursive: true });
    // Keep lossless alpha. Quantization creates visible bands in the contact shadows.
    const data = execFileSync('cwebp', ['-quiet', '-resize', String(width), '0', '-m', '6',
      '-q', width <= 240 ? '76' : '80', input, '-o', '-']);
    writeFileSync(output, data);
  }
}
writeFileSync(new URL('./cover-profiles.json', import.meta.url), JSON.stringify(profiles, null, 2) + '\n');
console.log(`Обложек с контуром: ${Object.keys(profiles).length}`);

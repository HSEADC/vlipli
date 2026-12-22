// Reapply the shared marker after editing the brush. Keep the SVGs
// self-contained so a saved drawing looks the same outside the website.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { markerInk } from '../src/javascripts/components/marker-ink.js';

const folder = new URL('../src/images/markers/', import.meta.url);
for (const name of await readdir(folder)) {
  if (!/^doodle-.*\.svg$/.test(name)) continue;
  const file = new URL(name, folder);
  const source = await readFile(file, 'utf8');
  const filter = /<filter id="felt"[^>]*>[\s\S]*?<\/filter>/;
  if (!filter.test(source)) throw new Error(`Missing felt filter in ${name}`);
  const output = source.replace(filter, markerInk({ drawing: true }));
  if (output !== source) await writeFile(file, output);
}

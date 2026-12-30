// Side by side: Figma | app | difference. Usage: node compare.mjs <out dir> <screen> [...]
import fs from 'node:fs';
import { PNG } from 'pngjs';
const root = new URL('../../mobile/', import.meta.url).pathname;
const [out, ...names] = process.argv.slice(2);
for (const name of names) {
  const parts = [
    `${root}test/pixel_perfect/reference/${name}.png`,
    `${root}build/pixel_perfect/capture/${name}.png`,
    `${root}build/pixel_perfect/diff/${name}.png`,
  ].map((file) => PNG.sync.read(fs.readFileSync(file)));
  const { width, height } = parts[0];
  const sheet = new PNG({ width: width * parts.length, height });
  parts.forEach((part, i) => PNG.bitblt(part, sheet, 0, 0, Math.min(width, part.width), Math.min(height, part.height), i * width, 0));
  fs.writeFileSync(`${out}/${name}-cmp.png`, PNG.sync.write(sheet));
}

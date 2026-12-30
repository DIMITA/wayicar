// Where the differences are. Usage: node bands.mjs <screen> : share of the screen per 20 px band.
import fs from 'node:fs';
import { PNG } from 'pngjs';
const root = new URL('../../mobile/build/pixel_perfect/diff/', import.meta.url).pathname;
const { width, height, data } = PNG.sync.read(fs.readFileSync(`${root}${process.argv[2]}.png`));
const band = 40;
for (let top = 0; top < height; top += band) {
  let count = 0, left = width, right = 0;
  for (let y = top; y < Math.min(top + band, height); y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i] > 200 && data[i + 1] < 60 && data[i + 2] < 60) { count++; left = Math.min(left, x); right = Math.max(right, x); }
    }
  if (count > 150) console.log(`y ${top / 2}-${(top + band) / 2}  x ${left / 2}-${right / 2}  ${((count / width / height) * 100).toFixed(3)} %`);
}

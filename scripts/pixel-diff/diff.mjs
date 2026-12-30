// Compares the Flutter captures with the Figma exports (see mobile/test/pixel_perfect/README.md).
// Usage: node diff.mjs [name-prefix ...]   exits 1 when a screen is above the limit.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const LIMIT_PERCENT = 1;
const THRESHOLD = 0.1;
const mobile = join(dirname(fileURLToPath(import.meta.url)), '../../mobile');
const references = join(mobile, 'test/pixel_perfect/reference');
const captures = join(mobile, 'build/pixel_perfect/capture');
const diffs = join(mobile, 'build/pixel_perfect/diff');
mkdirSync(diffs, { recursive: true });

const wanted = process.argv.slice(2);
const read = (path) => PNG.sync.read(readFileSync(path));
let failed = false;

for (const file of readdirSync(references).filter((name) => name.endsWith('.png')).sort()) {
  if (wanted.length && !wanted.some((prefix) => file.startsWith(prefix))) continue;
  const name = file.replace('.png', '');
  if (!existsSync(join(captures, file))) {
    console.log(`${name.padEnd(34)} no capture`);
    failed = true;
    continue;
  }
  const reference = read(join(references, file));
  const capture = read(join(captures, file));
  const { width, height } = reference;
  if (capture.width !== width || capture.height !== height) {
    console.log(`${name.padEnd(34)} size ${capture.width}x${capture.height}, expected ${width}x${height}`);
    failed = true;
    continue;
  }
  const count = (options) => pixelmatch(reference.data, capture.data, null, width, height, { threshold: THRESHOLD, ...options });
  const output = new PNG({ width, height });
  const different = pixelmatch(reference.data, capture.data, output.data, width, height, { threshold: THRESHOLD });
  writeFileSync(join(diffs, file), PNG.sync.write(output));
  const percent = (n) => ((n / (width * height)) * 100).toFixed(2);
  const over = (different / (width * height)) * 100 >= LIMIT_PERCENT;
  failed ||= over;
  console.log(`${name.padEnd(34)} ${percent(different)} %  (antialiasing included: ${percent(count({ includeAA: true }))} %)${over ? '  ABOVE LIMIT' : ''}`);
}
process.exit(failed ? 1 : 0);

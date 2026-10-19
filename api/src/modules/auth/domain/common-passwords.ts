import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeForComparison } from './password-policy';

const LIST_PATH = join(__dirname, 'common-passwords.txt');

export function loadCommonPasswords(path = LIST_PATH): ReadonlySet<string> {
  const entries = readFileSync(path, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map(normalizeForComparison);
  return new Set(entries);
}

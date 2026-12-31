import { readFileSync, writeFileSync } from 'node:fs';

/** Routes réservées aux administrateurs, lues dans le contrat : le support ne voit pas ces boutons. */
const root = new URL('..', import.meta.url);
const { paths } = JSON.parse(readFileSync(new URL('test/openapi.json', root), 'utf8'));
const adminOnly = Object.entries(paths)
  .filter(([path]) => path.startsWith('/admin'))
  .flatMap(([path, methods]) =>
    Object.entries(methods)
      .filter(([, { 'x-roles': roles }]) => roles && !roles.includes('SUPPORT'))
      .map(([method]) => `${method.toUpperCase()} ${path}`),
  )
  .sort();
writeFileSync(new URL('src/config/admin-only.json', root), `${JSON.stringify(adminOnly, null, 2)}\n`);

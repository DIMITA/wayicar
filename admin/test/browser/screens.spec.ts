import { expect, test } from '@playwright/test';
import { LABELS } from '../../src/config/labels';
import { menuFor, SECTIONS } from '../../src/config/sections';
import { type Column } from '../../src/config/types';
import { get, routePath, type Row, rowsOf, targetOf, toQuery } from '../../src/lib/data';
import { backOffice, control, type Fixtures, signIn } from './support';

let fixtures: Fixtures;
test.beforeAll(async () => {
  test.setTimeout(120_000);
  fixtures = await backOffice();
  await control('/fixtures/booking', { stage: 'confirmed' }).catch(() => undefined);
});

/** Une colonne dont le champ n'existe pas afficherait « — » pour toujours, sans erreur. */
const unknownColumns = (columns: Column[], row: Row | undefined) =>
  row ? columns.flatMap(({ key }) => [key].flat()).filter((path) => !path.startsWith('$') && !known(row, path)) : [];
const known = (row: Row, path: string) => {
  const parts = path.split('.');
  const last = parts.pop()!;
  const parent = parts.length ? get(row, parts.join('.')) : row;
  return parent === null || parent === undefined ? parent === null : typeof parent === 'object' && last in parent;
};

/** Un code sans libellé s'afficherait en anglais. */
function unlabelled(columns: Column[], rows: Row[]): string[] {
  const coded = columns.filter(({ format }) => ['status', 'code', 'codes'].includes(format ?? ''));
  return coded.flatMap(({ key, labels }) =>
    rows
      .flatMap((row) => [get(row, String(key)) ?? []].flat())
      .filter((code) => typeof code === 'string' && !(code in LABELS) && !(code in (labels ?? {})))
      .map(String),
  );
}

for (const role of ['admin', 'support'] as const) {
  test(`${role} : chaque écran s’ouvre sans erreur`, async ({ page }) => {
    test.setTimeout(240_000);
    const problems: string[] = [];
    const codes = new Set<string>();
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`${page.url()} ${message.text().slice(0, 300)}`);
    });
    page.on('pageerror', (error) => problems.push(`${page.url()} ${error.message}`));
    await signIn(page, fixtures[role]);

    const visit = async (path: string) => {
      await page.goto(path);
      await expect(page.locator('#contenu h1')).toBeVisible();
      await expect(page.locator('#contenu .loading')).toHaveCount(0);
      for (const text of await page.locator('.notice.danger').allTextContents()) problems.push(`${path} ${text}`);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      if (wide) problems.push(`${path} déborde en largeur`);
    };
    for (const { entries } of menuFor(role === 'admin')) for (const { href } of entries) await visit(href);

    const read = async (path: string) => {
      const response = await page.request.get(`/api/backend${path}`);
      return response.ok() ? response.json() : null;
    };
    for (const section of SECTIONS) {
      const { list, detail, slug } = section;
      const all = list.filters?.find(({ name }) => name === 'status')?.type === 'multi' ? { status: list.filters.find(({ name }) => name === 'status')!.options!.map(({ value }) => value) } : list.query;
      const data = await read(`${targetOf(list.route)}${toQuery(all ?? {})}`);
      unlabelled(list.columns, rowsOf(data)).forEach((code) => codes.add(code));
      const [first] = rowsOf(data);
      if (!first) continue;
      if (role === 'admin') for (const column of unknownColumns(list.columns, first)) problems.push(`${slug} : colonne ${column}`);
      if (!detail || !list.detailId) continue;
      const id = String(get(first, list.detailId));
      await visit(`/${slug}/${encodeURIComponent(id)}`);
      if (role !== 'admin') continue;
      const params = Object.fromEntries([...detail.route.matchAll(/\{(\w+)\}/g)].map(([, name]) => [name!, id]));
      const row = { ...params, ...(await read(routePath(detail.route, params))) } as Row;
      for (const block of detail.blocks) {
        const source = block.route ? await read(routePath(block.route, row, 'params' in block ? block.params : undefined)) : row;
        const target = block.of ? get(source, block.of) : source;
        const rows = block.kind === 'fields' ? [(target ?? {}) as Row] : rowsOf(target);
        unlabelled(block.kind === 'fields' ? block.items : block.columns, rows).forEach((code) => codes.add(code));
        const sample = block.kind === 'fields' ? (target as Row) : rowsOf(target)[0];
        for (const column of unknownColumns(block.kind === 'fields' ? block.items : block.columns, sample ?? undefined)) {
          problems.push(`${slug} > ${block.title} : ${column}`);
        }
      }
    }
    expect([...codes], 'codes sans libellé').toEqual([]);
    expect(problems).toEqual([]);
  });
}

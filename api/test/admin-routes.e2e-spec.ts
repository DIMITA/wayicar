import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { bearer } from './support/accounts';
import { backOffice } from './support/back-office';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';

/** Paramètres obligatoires des lectures ; toutes les autres répondent sans filtre. */
const QUERY: Record<string, string> = {
  '/admin/search': 'q=awa',
  '/admin/analytics': 'from=2026-01-01&to=2026-01-31',
  '/admin/compliance/report': 'from=2026-01-01&to=2026-01-31',
  '/admin/audit/export': 'reason=Contrôle interne',
};

describe('Lectures de l’administration (MFC-13)', () => {
  let ctx: TestContext;
  let fixtures: Awaited<ReturnType<typeof backOffice>>;

  beforeAll(async () => {
    ctx = await createTestApp();
    await resetDatabase(ctx.dataSource);
    fixtures = await backOffice(ctx);
  });
  afterAll(() => ctx.app.close());

  const reads = () => {
    const { paths } = SwaggerModule.createDocument(ctx.app, new DocumentBuilder().build());
    return Object.keys(paths).filter(
      (path) => path.startsWith('/admin') && paths[path].get && !path.includes('{'),
    );
  };

  it('chaque liste, tableau et export répond sans filtre facultatif', async () => {
    const routes = reads();
    expect(routes.length).toBeGreaterThan(40);
    const refused: string[] = [];
    for (const path of routes) {
      const { status } = await ctx
        .http()
        .get(encodeURI(QUERY[path] ? `${path}?${QUERY[path]}` : path))
        .set(bearer(fixtures.admin.accessToken));
      if (status !== 200) refused.push(`${path} ${status}`);
    }
    expect(refused).toEqual([]);
  });

  it('aucune n’est ouverte à un utilisateur', async () => {
    const open: string[] = [];
    for (const path of reads()) {
      const { status } = await ctx.http().get(path).set(bearer(fixtures.renter.accessToken));
      if (status !== 403) open.push(`${path} ${status}`);
    }
    expect(open).toEqual([]);
  });
});

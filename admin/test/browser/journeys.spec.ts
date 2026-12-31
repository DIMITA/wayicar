import { expect, test } from '@playwright/test';
import { backOffice, fillLogin, type Fixtures, perform, signIn, totp } from './support';

let fixtures: Fixtures;
test.beforeAll(async () => {
  test.setTimeout(120_000);
  fixtures = await backOffice();
});

test('connexion : refus, espace réservé à l’équipe, retour à la page demandée, déconnexion', async ({ page, context }) => {
  await page.goto('/litiges?priority=HIGH');
  await expect(page).toHaveURL(/connexion\?retour=/);
  await fillLogin(page, { ...fixtures.admin, password: 'mauvais mot de passe' });
  await expect(page.locator('form [role=alert]')).toBeVisible();
  await fillLogin(page, fixtures.renter);
  await expect(page.locator('form [role=alert]')).toContainText('réservé à l’équipe');

  await page.goto('/connexion?retour=%2Flitiges');
  await page.getByLabel('Téléphone ou e-mail').fill(fixtures.admin.phone);
  await page.getByLabel('Mot de passe').fill(fixtures.admin.password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('heading', { name: 'Litiges' })).toBeVisible();
  expect(await page.evaluate(() => document.cookie)).toBe('');

  // Le jeton d'accès a expiré : la session se renouvelle sans que la personne le voie.
  await context.clearCookies({ name: 'wayicar_admin_access' });
  await page.goto('/');
  await expect(page.locator('.tile').first()).toBeVisible();

  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByRole('button', { name: 'Se connecter' })).toBeVisible();
  await page.goto('/utilisateurs');
  await expect(page).toHaveURL(/connexion/);
});

test('une écriture venue d’un autre site est refusée', async ({ page }) => {
  await signIn(page, fixtures.admin);
  const refused = await page.request.post('/api/backend/admin/alerts', {
    headers: { origin: 'https://pirate.test' },
    data: { title: 'Fausse alerte', severity: 'INFO' },
  });
  expect(refused.status()).toBe(403);
});

test('valider une identité, puis publier une annonce après ses documents', async ({ page }) => {
  await signIn(page, fixtures.admin);
  await page.goto(`/verifications/${fixtures.kycFileId}`);
  await expect(page.locator('.thumb').first()).toBeVisible();
  await page.getByRole('button', { name: 'Valider' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByRole('dialog').getByText('Ce champ est obligatoire.')).toBeVisible();
  await page.getByLabel('Commentaire interne').fill('Pièces conformes');
  await page.getByRole('dialog').getByRole('button', { name: 'Valider' }).click();
  await expect(page.locator('.title-line .badge')).toHaveText('Vérifié');

  await page.goto(`/vehicules/${fixtures.pendingVehicleId}`);
  const documents = page.locator('section', { has: page.getByRole('heading', { name: 'Documents' }) });
  await expect(documents.getByRole('row')).not.toHaveCount(0);
  for (let left = await documents.getByRole('button', { name: 'Accepter' }).count(); left > 0; left -= 1) {
    await documents.getByRole('button', { name: 'Accepter' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Accepter' }).click();
    await expect(documents.getByRole('button', { name: 'Accepter' })).toHaveCount(left - 1);
  }
  await perform(page, 'Publier');
  await expect(page.locator('.title-line .badge')).toHaveText('Publié');
});

test('instruire un litige jusqu’à la proposition, avec une note interne', async ({ page }) => {
  await signIn(page, fixtures.support);
  await page.goto(`/litiges/${fixtures.disputeId}`);
  await perform(page, 'Prendre en charge');
  await expect(page.locator('.title-line .badge')).toHaveText('En instruction');
  await perform(page, 'Écrire', async () => {
    await page.getByLabel('Message').fill('Photos comparées au départ.');
    await page.getByLabel('Note interne, invisible des parties').check();
  });
  await expect(page.getByRole('cell', { name: 'Photos comparées au départ.' })).toBeVisible();
  await perform(page, 'Proposer une décision', async () => {
    await page.getByLabel('Décision', { exact: true }).selectOption('PARTIAL_RETENTION');
    await page.getByLabel('Montant pour le propriétaire').fill('30000');
    await page.getByLabel('Explication').fill('Rayure visible au retour, absente au départ.');
  });
  await expect(page.locator('.title-line .badge')).toHaveText('Décision à valider');
});

test('suspendre puis réactiver un compte ; le support n’a pas ces boutons', async ({ page, browser }) => {
  await signIn(page, fixtures.admin);
  await page.goto('/utilisateurs');
  await page.getByLabel('Recherche', { exact: true }).fill(fixtures.driver.phone);
  await page.getByRole('button', { name: 'Filtrer' }).click();
  await page.getByRole('row').nth(1).getByRole('link').first().click();
  await perform(page, 'Suspendre', () => page.getByLabel('Motif').fill('Contrôle en cours'));
  await expect(page.locator('.title-line .badge')).toHaveText('Suspendu');
  await perform(page, 'Réactiver', () => page.getByLabel('Motif').fill('Contrôle terminé'));
  await expect(page.locator('.title-line .badge')).toHaveText('Actif');

  const other = await browser.newContext();
  const support = await other.newPage();
  await signIn(support, fixtures.support);
  await support.goto(`/utilisateurs/${fixtures.driver.id}`);
  await expect(support.getByRole('heading', { name: 'Activité' })).toBeVisible();
  await expect(support.getByRole('button', { name: 'Suspendre' })).toHaveCount(0);
  await other.close();
});

test('changer un réglage, lire son historique, y revenir', async ({ page }) => {
  await signIn(page, fixtures.admin);
  await page.goto('/reglages');
  await page.getByLabel('Chercher un réglage').fill('catalog.cities');
  const row = page.getByRole('row', { name: /Villes proposées/ });
  await row.getByRole('button').click();
  await page.getByRole('dialog').getByLabel('Valeur').fill('Cotonou\nPorto-Novo');
  await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
  await expect(row).toContainText('Cotonou, Porto-Novo');
  await row.getByRole('button').click();
  await expect(page.getByRole('dialog').getByRole('cell', { name: 'Cotonou, Porto-Novo' })).toBeVisible();
  await page.getByRole('button', { name: 'Revenir à la valeur de départ' }).click();
  await expect(row).toContainText('Abomey-Calavi');
});

test('exporter un rapport et en programmer un', async ({ page }) => {
  await signIn(page, fixtures.admin);
  await page.goto('/rapports');
  await page.getByRole('row', { name: /^Réservations/ }).getByRole('button', { name: 'Exporter' }).click();
  await page.getByLabel('Format').selectOption('CSV');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('dialog').getByRole('button', { name: 'Télécharger' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.csv$/);
  await perform(page, 'Programmer un envoi', async () => {
    await page.getByLabel('Rapport').selectOption('PAYMENTS');
    await page.getByLabel('Format').selectOption('PDF');
    await page.getByLabel('Fréquence').selectOption('WEEKLY');
  });
  await expect(page.getByRole('cell', { name: 'Chaque semaine' })).toBeVisible();
});

test('double authentification : activée, demandée à la connexion, puis coupée', async ({ page }) => {
  await signIn(page, fixtures.support);
  await page.goto('/securite');
  await page.getByRole('button', { name: 'Commencer' }).click();
  await expect(page.getByAltText('Code à scanner')).toBeVisible();
  const secret = await page.locator('code').first().innerText();
  await page.getByLabel('Code à 6 chiffres').fill(totp(secret));
  await page.getByRole('button', { name: 'Activer' }).click();
  await expect(page.getByText('Notez ces codes de secours')).toBeVisible();
  const recovery = await page.locator('.notice code').first().innerText();

  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await fillLogin(page, fixtures.support);
  await page.getByLabel('Code de votre application').fill(recovery);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
  await page.goto('/securite');
  await page.getByLabel('Code à 6 chiffres').fill(totp(secret, Date.now() + 30_000));
  await page.getByRole('button', { name: 'Couper' }).click();
  await expect(page.getByText('Elle n’est pas active.')).toBeVisible();
});

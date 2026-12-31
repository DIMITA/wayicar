import { describe, expect, it } from 'vitest';
import { demandGrid, lastDays } from '@/lib/analytics';
import { amountsText, amountsValue, catalogText, catalogValue, settingText } from '@/lib/settings';
import { menuFor } from '@/config/sections';
import { meets, routePath, rowsOf, toQuery } from '@/lib/data';
import { initialValues, toBody, validate } from '@/lib/form';
import { formatDay, formatIndicator, formatMoney } from '@/lib/format';
import { isForwardable, isSameOrigin, safeDisposition } from '@/lib/proxy-policy';

describe('relais vers l’API', () => {
  it('laisse passer l’administration et les fichiers utiles, rien d’autre', () => {
    expect(isForwardable('POST', ['admin', 'users', '1', 'suspend'])).toBe(true);
    expect(isForwardable('GET', ['me'])).toBe(true);
    expect(isForwardable('GET', ['files', 'vehicle-photos', 'a.jpg'])).toBe(true);
    expect(isForwardable('POST', ['disputes', 'a', 'messages'])).toBe(true);
    expect(isForwardable('POST', ['me', 'mfa', 'confirm'])).toBe(true);
    expect(isForwardable('PATCH', ['me'])).toBe(false);
    expect(isForwardable('POST', ['auth', 'login'])).toBe(false);
    expect(isForwardable('GET', ['admin'])).toBe(false);
    expect(isForwardable('GET', ['admin', '..', 'auth', 'refresh'])).toBe(false);
    expect(isForwardable('GET', ['files', '..', 'me'])).toBe(false);
  });

  it('refuse une écriture venue d’un autre site', () => {
    const headers = (origin?: string) => new Headers({ host: 'admin.wayicar.test', ...(origin && { origin }) });
    expect(isSameOrigin(headers('https://admin.wayicar.test'))).toBe(true);
    expect(isSameOrigin(headers('https://pirate.test'))).toBe(false);
    expect(isSameOrigin(headers('null'))).toBe(false);
    expect(isSameOrigin(headers())).toBe(false);
  });

  it('n’affiche jamais un fichier qui peut exécuter du code', () => {
    expect(safeDisposition('image/jpeg', null)).toBeNull();
    expect(safeDisposition('text/html', null)).toBe('attachment');
    expect(safeDisposition('image/svg+xml', 'inline')).toBe('attachment');
    expect(safeDisposition('text/csv; charset=utf-8', 'attachment; filename="a.csv"')).toBe('attachment; filename="a.csv"');
  });
});

describe('données', () => {
  it('construit l’adresse depuis la ligne, un champ ou une valeur fixe', () => {
    expect(routePath('/users/{id}/suspend', { id: 'a/b' })).toBe('/admin/users/a%2Fb/suspend');
    expect(routePath('/r/{type}/{id}', { id: '1' }, { type: '=owner' })).toBe('/admin/r/owner/1');
    expect(routePath('/s/{id}/roles/{role}', { id: '1' }, {}, { $role: 'ADMIN' })).toBe('/admin/s/1/roles/ADMIN');
    expect(routePath('/d/{id}/e/{e}', { id: 'e1', $parent: { id: 'd1' } }, { id: '$parent.id', e: 'id' })).toBe('/admin/d/d1/e/e1');
    expect(routePath('~/contracts/{id}', { id: '1' })).toBe('/contracts/1');
    expect(() => routePath('/users/{id}', {})).toThrow('absent');
  });

  it('lit les listes, les conditions et les filtres', () => {
    expect(rowsOf({ items: [{ id: 1 }] })).toHaveLength(1);
    expect(rowsOf([{ id: 1 }])).toHaveLength(1);
    expect(rowsOf(null)).toEqual([]);
    expect(meets({ a: { s: 'X' } }, [{ key: 'a.s', in: ['X'] }])).toBe(true);
    expect(meets({}, [{ key: 'liftedAt', in: [null] }])).toBe(true);
    expect(meets({ s: 'DELETED' }, [{ key: 's', notIn: ['DELETED'] }])).toBe(false);
    expect(toQuery({ status: ['A', 'B'], q: '', page: '2' })).toBe('?status=A&status=B&page=2');
    expect(toQuery({})).toBe('');
  });
});

describe('formulaires', () => {
  const fields = [
    { name: 'amount', label: 'Montant', type: 'money' as const, required: true, min: 1 },
    { name: 'segment.roles', label: 'Rôles', type: 'multi' as const },
    { name: 'final', label: 'Définitif', type: 'flag' as const },
    { name: '$role', label: 'Rôle', type: 'select' as const },
  ];

  it('n’envoie que ce qui est rempli, dans la bonne forme', () => {
    expect(toBody(fields, { amount: '0500', 'segment.roles': ['OWNER'], final: false, $role: 'ADMIN' })).toEqual({ amount: 500, segment: { roles: ['OWNER'] } });
    expect(toBody([{ name: 'enabled', label: 'Actif', type: 'flag', required: true }], { enabled: false })).toEqual({ enabled: false });
  });

  it('explique ce qui manque', () => {
    expect(validate(fields, { amount: '' })).toEqual({ amount: 'Ce champ est obligatoire.' });
    expect(validate(fields, { amount: '0' })).toEqual({ amount: 'Minimum : 1.' });
    expect(validate(fields, { amount: '1.5' })).toEqual({ amount: 'Saisissez un nombre entier.' });
    expect(validate([{ name: 'r', label: 'Motif', type: 'area', required: true, min: 5 }], { r: ' ab ' })).toEqual({ r: '5 caractères au minimum.' });
  });

  it('reprend les valeurs de la ligne', () => {
    expect(initialValues([{ name: 't', label: 'Seuil', type: 'integer', from: 'a.b' }], { a: { b: 0 } })).toEqual({ t: '0' });
  });
});

describe('affichage', () => {
  it('montants et dates en français', () => {
    expect(formatMoney(35_000)).toBe('35\u00a0000\u00a0FCFA');
    expect(formatIndicator(12.5, '%')).toBe('12,5\u00a0%');
    expect(formatIndicator(3, '')).toBe('3');
    expect(formatDay('2026-01-05')).toBe('5 janv. 2026');
  });

  it('le support ne voit pas les écrans réservés à l’administration', () => {
    const titles = (admin: boolean) => menuFor(admin).flatMap(({ entries }) => entries.map(({ title }) => title));
    expect(titles(true)).toEqual(expect.arrayContaining(['Réglages', 'Journal d’audit', 'Équipe']));
    expect(titles(false)).not.toContain('Équipe');
    expect(titles(false)).toContain('Litiges');
  });
});

describe('réglages', () => {
  it('un catalogue se modifie en texte sans rien perdre', () => {
    const value = { Toyota: ['Corolla', 'Land Cruiser'], Kia: ['Rio'] };
    expect(catalogValue(catalogText(value))).toEqual(value);
    expect(catalogValue(' Fiat ')).toEqual({ Fiat: [] });
  });

  it('un montant par pays se modifie en texte', () => {
    const value = { BJ: 500_000, SN: 800_000 };
    expect(amountsValue(amountsText(value))).toEqual(value);
    expect(amountsValue('bj : 1 000')).toEqual({ BJ: 1000 });
    expect(settingText({ kind: 'countryAmounts', unit: 'FCFA' }, { BJ: 1000 })).toBe('BJ : 1\u00a0000\u00a0FCFA');
    expect(settingText({ kind: 'date' }, '2027-02-01')).toBe('01/02/2027');
    expect(settingText({ kind: 'date' }, '')).toBe('Aucune');
  });

  it('affiche une valeur avec son unité', () => {
    expect(settingText({ kind: 'integer', unit: '%' }, 25)).toBe('25\u00a0%');
    expect(settingText({ kind: 'boolean' }, false)).toBe('Non');
  });
});

describe('analyses', () => {
  it('range les demandes par jour, du lundi au dimanche', () => {
    const grid = demandGrid([{ weekday: 7, hour: 23, requests: 2 }, { weekday: 1, hour: 8, requests: 1 }, { weekday: 1, hour: 9, requests: 4 }]);
    expect(grid[0]).toMatchObject({ day: 'Lundi' });
    expect(grid[0]!.slots[4]).toBe(5);
    expect(grid[6]!.slots[11]).toBe(2);
  });

  it('période par défaut', () => {
    expect(lastDays(30, new Date('2026-01-30T10:00:00Z'))).toEqual({ from: '2026-01-01', to: '2026-01-30' });
  });
});

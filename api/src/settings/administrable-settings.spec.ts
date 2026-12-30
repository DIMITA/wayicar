import { settingValueError } from './administrable-settings';

describe('réglages administrables', () => {
  it.each([
    ['payments.commissionPercent', 0],
    ['payments.commissionPercent', 10],
    ['payments.commissionPercent', 100],
    ['payments.payoutDelayHours', 48],
  ] as const)('%s accepte %p', (key, value) => {
    expect(settingValueError(key, value)).toBeNull();
  });

  it.each([
    ['payments.commissionPercent', -1],
    ['payments.commissionPercent', 101],
    ['payments.commissionPercent', 12.5],
    ['payments.commissionPercent', '10'],
    ['payments.commissionPercent', null],
    ['payments.payoutDelayHours', -1],
    ['payments.payoutDelayHours', 721],
  ] as const)('%s refuse %p', (key, value) => {
    expect(settingValueError(key, value)).toMatch(/nombre entier entre 0 et/);
  });
});

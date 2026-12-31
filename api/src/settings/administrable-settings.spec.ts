import { settingValueError } from './administrable-settings';

describe('réglages administrables', () => {
  it.each([
    ['payments.commissionPercent', 0],
    ['payments.commissionPercent', 10],
    ['payments.commissionPercent', 100],
    ['payments.payoutDelayHours', 48],
    ['payments.minPayoutAmount', 5_000],
    ['payments.payoutIntervalHours', 168],
    ['bookings.paymentDeadlineMinutes', 30],
    ['vehicles.minDepositAmount', 20_000],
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
    ['bookings.paymentDeadlineMinutes', 0],
    ['vehicles.minDepositAmount', 0],
  ] as const)('%s refuse %p', (key, value) => {
    expect(settingValueError(key, value)).toMatch(/nombre entier entre \d+ et/);
  });

  it.each([
    ['reviews.founderLaunchDate', ''],
    ['reviews.founderLaunchDate', '2027-02-01'],
    ['risk.unusualAmountByCountry', {}],
    ['risk.unusualAmountByCountry', { SN: 800_000 }],
  ] as const)('%s accepte %p', (key, value) => {
    expect(settingValueError(key, value)).toBeNull();
  });

  it.each([
    ['reviews.founderLaunchDate', '2027-02-30'],
    ['reviews.founderLaunchDate', '01/02/2027'],
    ['risk.unusualAmountByCountry', { US: 800_000 }],
    ['risk.unusualAmountByCountry', { BJ: null }],
    ['risk.unusualAmountByCountry', []],
  ] as const)('%s refuse %p', (key, value) => {
    expect(settingValueError(key, value)).not.toBeNull();
  });
});

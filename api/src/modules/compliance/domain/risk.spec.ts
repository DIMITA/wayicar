import { assessRisk, RiskFacts, RiskLevel, RiskRules, RiskSignal } from './risk';

const RULES: RiskRules = {
  unusualAmount: 500_000,
  dailyAmount: 1_000_000,
  failedPaymentsPerDay: 5,
  newAccountDays: 7,
  sharedIpAccounts: 3,
  sharedDeviceAccounts: 3,
  fastWithdrawalHours: 24,
  alertScore: 40,
  blockScore: 80,
};
const CALM: RiskFacts = {
  amount: 50_000,
  amountToday: 0,
  failedPaymentsToday: 0,
  accountAgeDays: 90,
  accountsOnIp: 1,
  accountsOnDevice: 1,
  hoursSinceTopUp: null,
  sanctioned: false,
};

const assess = (facts: Partial<RiskFacts>) => assessRisk({ ...CALM, ...facts }, RULES);

describe('Score de risque (MFC-06H §4, §5)', () => {
  it('ne signale rien sur une opération ordinaire', () => {
    expect(assess({})).toEqual({ score: 0, level: RiskLevel.None, signals: [] });
  });

  it.each([
    [{ amount: 500_001 }, RiskSignal.UnusualAmount],
    [{ amount: 60_000, amountToday: 950_000 }, RiskSignal.DailyAmount],
    [{ failedPaymentsToday: 5 }, RiskSignal.RepeatedFailures],
    [{ accountsOnIp: 3 }, RiskSignal.SharedIp],
    [{ accountsOnDevice: 3 }, RiskSignal.SharedDevice],
    [{ hoursSinceTopUp: 2 }, RiskSignal.FastWithdrawal],
    [{ sanctioned: true }, RiskSignal.Sanctioned],
  ])('reconnaît %j', (facts, signal) => {
    expect(assess(facts).signals).toContain(signal);
  });

  it('reste juste sous les seuils', () => {
    const facts = {
      amount: 500_000,
      amountToday: 500_000,
      failedPaymentsToday: 4,
      accountsOnIp: 2,
    };
    expect(assess(facts).signals).toEqual([]);
  });

  it('un compte neuf n’est un signal que s’il en accompagne un autre', () => {
    expect(assess({ accountAgeDays: 1 }).score).toBe(0);
    expect(assess({ accountAgeDays: 1, amount: 600_000 }).signals).toEqual([
      RiskSignal.UnusualAmount,
      RiskSignal.NewAccount,
    ]);
  });

  it('plusieurs signaux passent de la surveillance au blocage', () => {
    expect(assess({ amount: 600_000 }).level).toBe(RiskLevel.None);
    expect(assess({ amount: 600_000, accountAgeDays: 1 }).level).toBe(RiskLevel.Alert);
    expect(assess({ amount: 1_100_000, accountAgeDays: 1, failedPaymentsToday: 6 }).level).toBe(
      RiskLevel.Critical,
    );
  });

  it('une personne sanctionnée est toujours bloquée, le score ne dépasse pas 100', () => {
    const result = assess({ sanctioned: true, amount: 2_000_000, failedPaymentsToday: 9 });
    expect(result).toMatchObject({ level: RiskLevel.Critical, score: 100 });
  });
});

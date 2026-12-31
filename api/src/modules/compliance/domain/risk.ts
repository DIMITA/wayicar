export enum RiskSignal {
  UnusualAmount = 'UNUSUAL_AMOUNT',
  DailyAmount = 'DAILY_AMOUNT',
  RepeatedFailures = 'REPEATED_FAILURES',
  SharedIp = 'SHARED_IP',
  SharedDevice = 'SHARED_DEVICE',
  /** Argent rechargé puis retiré aussitôt, sans location. */
  FastWithdrawal = 'FAST_WITHDRAWAL',
  NewAccount = 'NEW_ACCOUNT',
  Sanctioned = 'SANCTIONED',
}

export enum RiskLevel {
  None = 'NONE',
  Alert = 'ALERT',
  /** L'opération attend une décision humaine (MFC-06H §6). */
  Critical = 'CRITICAL',
}

export interface RiskFacts {
  amount: number;
  /** Déjà payé, rechargé ou retiré sur 24 heures. */
  amountToday: number;
  failedPaymentsToday: number;
  accountAgeDays: number;
  /** Comptes connectés récemment depuis la même adresse ou le même appareil, celui-ci compris. */
  accountsOnIp: number;
  accountsOnDevice: number;
  /** Retrait seulement ; null sans rechargement récent. */
  hoursSinceTopUp: number | null;
  sanctioned: boolean;
}

/** Seuils modifiables par l'administration (MFC-06H §6). */
export interface RiskRules {
  unusualAmount: number;
  dailyAmount: number;
  failedPaymentsPerDay: number;
  newAccountDays: number;
  sharedIpAccounts: number;
  sharedDeviceAccounts: number;
  fastWithdrawalHours: number;
  alertScore: number;
  blockScore: number;
}

export interface RiskAssessment {
  score: number;
  level: RiskLevel;
  signals: RiskSignal[];
}

const MAX_SCORE = 100;
const POINTS: Record<RiskSignal, number> = {
  [RiskSignal.UnusualAmount]: 30,
  [RiskSignal.DailyAmount]: 30,
  [RiskSignal.RepeatedFailures]: 30,
  [RiskSignal.SharedIp]: 15,
  [RiskSignal.SharedDevice]: 30,
  [RiskSignal.FastWithdrawal]: 40,
  [RiskSignal.NewAccount]: 20,
  [RiskSignal.Sanctioned]: MAX_SCORE,
};

export function assessRisk(facts: RiskFacts, rules: RiskRules): RiskAssessment {
  const { hoursSinceTopUp } = facts;
  const checks: [RiskSignal, boolean][] = [
    [RiskSignal.UnusualAmount, facts.amount > rules.unusualAmount],
    [RiskSignal.DailyAmount, facts.amountToday + facts.amount > rules.dailyAmount],
    [RiskSignal.RepeatedFailures, facts.failedPaymentsToday >= rules.failedPaymentsPerDay],
    [RiskSignal.SharedIp, facts.accountsOnIp >= rules.sharedIpAccounts],
    [RiskSignal.SharedDevice, facts.accountsOnDevice >= rules.sharedDeviceAccounts],
    [
      RiskSignal.FastWithdrawal,
      hoursSinceTopUp !== null && hoursSinceTopUp < rules.fastWithdrawalHours,
    ],
    [RiskSignal.Sanctioned, facts.sanctioned],
  ];
  const signals = checks.filter(([, raised]) => raised).map(([signal]) => signal);
  if (signals.length && facts.accountAgeDays < rules.newAccountDays) {
    signals.push(RiskSignal.NewAccount);
  }
  const score = Math.min(
    MAX_SCORE,
    signals.reduce((sum, signal) => sum + POINTS[signal], 0),
  );
  return { score, level: levelOf(score, signals, rules), signals };
}

function levelOf(score: number, signals: RiskSignal[], rules: RiskRules): RiskLevel {
  if (signals.includes(RiskSignal.Sanctioned) || score >= rules.blockScore) {
    return RiskLevel.Critical;
  }
  return score >= rules.alertScore ? RiskLevel.Alert : RiskLevel.None;
}

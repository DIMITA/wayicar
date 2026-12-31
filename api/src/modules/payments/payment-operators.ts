import { SettingsService } from '../../settings/settings.service';
import { BANK_OPERATOR, CARD_OPERATOR } from './domain/payer';

/** Moyens acceptés pour payer ou recharger. */
export const chargeOperators = (settings: SettingsService): string[] => [
  ...settings.get('payments.mobileMoneyOperators'),
  ...(settings.get('features.cardPayments') ? [CARD_OPERATOR] : []),
];

/** Moyens acceptés pour recevoir de l'argent. */
export const recipientOperators = (settings: SettingsService): string[] => [
  ...settings.get('payments.mobileMoneyOperators'),
  ...(settings.get('features.bankPayouts') ? [BANK_OPERATOR] : []),
];

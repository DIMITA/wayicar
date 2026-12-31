export type SettingKind = 'integer' | 'boolean' | 'list' | 'catalog' | 'refundTiers';
export interface Setting {
  key: string;
  category: string;
  kind: SettingKind;
  label: string;
  critical: boolean;
  unit?: string;
  min?: number;
  max?: number;
  value: unknown;
  defaultValue: unknown;
}
export type Tier = { minHoursBeforeStart: number; refundPercent: number };

export const CATEGORIES: Record<string, string> = {
  features: 'Fonctions ouvertes', payments: 'Paiements', bookings: 'Réservations', auth: 'Comptes et connexion', kyc: 'Vérification d’identité', vehicles: 'Véhicules', catalog: 'Catalogue',
  contracts: 'Contrats', inspections: 'États des lieux', disputes: 'Litiges', reviews: 'Avis', notifications: 'Notifications', recommendations: 'Recommandations', wallet: 'Wallet', messaging: 'Messagerie',
  referrals: 'Parrainage et coupons', risk: 'Risque et conformité', staff: 'Équipe', retention: 'Conservation des données', assistant: 'Assistant', companies: 'Entreprises',
};

const lines = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean);

/** Un catalogue s'écrit « Toyota : Corolla, Yaris », un groupe par ligne. */
export const catalogText = (value: Record<string, string[]>) =>
  Object.entries(value).map(([group, items]) => `${group} : ${items.join(', ')}`).join('\n');

export function catalogValue(text: string): Record<string, string[]> {
  return Object.fromEntries(
    lines(text).map((line) => {
      const separator = line.indexOf(':');
      const group = separator < 0 ? line : line.slice(0, separator);
      const items = separator < 0 ? [] : line.slice(separator + 1).split(',').map((item) => item.trim()).filter(Boolean);
      return [group.trim(), items];
    }),
  );
}

export const listValue = lines;

export function settingText({ kind, unit }: Pick<Setting, 'kind' | 'unit'>, value: unknown): string {
  switch (kind) {
    case 'boolean':
      return value ? 'Oui' : 'Non';
    case 'list':
      return (value as string[]).join(', ');
    case 'catalog':
      return catalogText(value as Record<string, string[]>);
    case 'refundTiers':
      return Object.entries(value as Record<string, Tier[]>)
        .map(([policy, tiers]) => `${policy} : ${tiers.map((tier) => `${tier.refundPercent} % jusqu’à ${tier.minHoursBeforeStart} h avant`).join(', ')}`)
        .join('\n');
    default:
      return `${Number(value).toLocaleString('fr-FR').replace(/\s/g, '\u00a0')}${unit ? `\u00a0${unit}` : ''}`;
  }
}

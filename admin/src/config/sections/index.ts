import { isAdminOnly } from '../access';
import { type Section } from '../types';
import { complianceAlerts, holds, messageReports, operations, payouts, receipts, refundRequests, reviewCases, reviews, transfers, wallets } from './money';
import { companies, companyInvoices, coupons, kyc, referrals, staff, users } from './people';
import { bookings, contracts, contractTemplates, disputes, inspections, trackers, vehicles } from './rentals';
import { alertRules, alerts, approvals, audit, campaigns, notifications, purges, templates } from './system';

export const SECTIONS: Section[] = [
  alerts, alertRules,
  users, kyc, companies, referrals, coupons,
  vehicles, trackers,
  bookings, contracts, contractTemplates, inspections, disputes,
  operations, refundRequests, payouts, transfers, wallets, receipts, companyInvoices,
  complianceAlerts, reviews, reviewCases, messageReports, holds,
  notifications, templates, campaigns,
  staff, approvals, audit, purges,
];

export const sectionOf = (slug: string) => SECTIONS.find((section) => section.slug === slug);

export interface Entry {
  href: string;
  title: string;
  group: string;
  adminOnly?: boolean;
}

/** Écrans qui ont leur propre mise en page. */
const PAGES: Entry[] = [
  { href: '/', title: 'Tableau de bord', group: 'Pilotage' },
  { href: '/analyses', title: 'Analyses', group: 'Pilotage', adminOnly: isAdminOnly('GET', '/analytics') },
  { href: '/rapports', title: 'Rapports', group: 'Pilotage', adminOnly: isAdminOnly('GET', '/reports') },
  { href: '/reglages', title: 'Réglages', group: 'Système', adminOnly: isAdminOnly('GET', '/settings') },
];
const GROUPS = ['Pilotage', 'Comptes', 'Annonces', 'Locations', 'Argent', 'Confiance', 'Communication', 'Système'];

export function menuFor(isAdmin: boolean): { group: string; entries: Entry[] }[] {
  const entries = [
    ...PAGES,
    ...SECTIONS.map(({ slug, title, group, list }) => ({
      href: `/${slug}`,
      title,
      group,
      adminOnly: isAdminOnly('GET', list.route),
    })),
  ].filter((entry) => isAdmin || !entry.adminOnly);
  return GROUPS.map((group) => ({
    group,
    entries: entries.filter((entry) => entry.group === group),
  })).filter(({ entries: visible }) => visible.length > 0);
}

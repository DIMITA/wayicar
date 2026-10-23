import { NotificationRuleError } from './notification-rule-error';
import {
  approve,
  assertCampaignContent,
  cancel,
  CampaignStatus as S,
  complete,
  fingerprintOf,
  placeholdersOf,
  resume,
  start,
  submit,
  suspend,
} from './campaign';

const codeOf = (action: () => unknown) => {
  try {
    action();
  } catch (error) {
    if (error instanceof NotificationRuleError) return error.code;
    throw error;
  }
  return null;
};

describe('Cycle de vie d’une campagne (MFC-09E §6, §8)', () => {
  it('bloque un segment vide (CMP-001)', () => {
    expect(codeOf(() => submit(S.Draft, 0, 100))).toBe('CAMPAIGN_SEGMENT_EMPTY');
  });

  it('planifie directement sous le seuil de validation, sinon demande une validation (RM-03)', () => {
    expect(submit(S.Draft, 100, 100)).toBe(S.Scheduled);
    expect(submit(S.Draft, 101, 100)).toBe(S.PendingApproval);
  });

  it('ne soumet qu’un brouillon', () => {
    expect(codeOf(() => submit(S.Scheduled, 10, 100))).toBe('CAMPAIGN_STATUS_INVALID');
  });

  it('refuse que l’auteur valide sa propre campagne', () => {
    expect(codeOf(() => approve({ status: S.PendingApproval, authorId: 'a' }, 'a'))).toBe(
      'CAMPAIGN_SELF_APPROVAL',
    );
    expect(approve({ status: S.PendingApproval, authorId: 'a' }, 'b')).toBe(S.Scheduled);
  });

  it('démarre, suspend, reprend puis termine', () => {
    expect(start(S.Scheduled)).toBe(S.Running);
    expect(suspend(S.Running)).toBe(S.Suspended);
    expect(resume({ status: S.Suspended, startedAt: new Date() })).toBe(S.Running);
    expect(resume({ status: S.Suspended, startedAt: null })).toBe(S.Scheduled);
    expect(complete(S.Running)).toBe(S.Completed);
  });

  it('annule tant que la diffusion n’est pas terminée (RM-07)', () => {
    for (const status of [S.Draft, S.PendingApproval, S.Scheduled, S.Suspended, S.Running]) {
      expect(cancel(status)).toBe(S.Cancelled);
    }
    expect(codeOf(() => cancel(S.Completed))).toBe('CAMPAIGN_STATUS_INVALID');
    expect(codeOf(() => cancel(S.Cancelled))).toBe('CAMPAIGN_STATUS_INVALID');
  });

  it('ne suspend pas un brouillon', () => {
    expect(codeOf(() => suspend(S.Draft))).toBe('CAMPAIGN_STATUS_INVALID');
  });
});

describe('Contenu d’une campagne (CMP-002)', () => {
  it('accepte le prénom comme seule variable', () => {
    expect(() =>
      assertCampaignContent(
        'Maintenance prévue',
        'Bonjour {firstName}, l’application sera coupée.',
      ),
    ).not.toThrow();
  });

  it('refuse une variable inconnue ou une accolade orpheline', () => {
    expect(codeOf(() => assertCampaignContent('Titre', 'Bonjour {prenom}, à bientôt.'))).toBe(
      'CAMPAIGN_TEMPLATE_INCOMPLETE',
    );
    expect(codeOf(() => assertCampaignContent('Titre', 'Bonjour {firstName, à bientôt.'))).toBe(
      'CAMPAIGN_TEMPLATE_INCOMPLETE',
    );
  });

  it('refuse un titre ou un texte vide', () => {
    expect(codeOf(() => assertCampaignContent('  ', 'Un texte assez long.'))).toBe(
      'CAMPAIGN_TEMPLATE_INCOMPLETE',
    );
    expect(codeOf(() => assertCampaignContent('Titre', ' '))).toBe('CAMPAIGN_TEMPLATE_INCOMPLETE');
  });

  it('liste les variables d’un texte', () => {
    expect(placeholdersOf('{firstName} a payé {amount} pour {reference}')).toEqual([
      'firstName',
      'amount',
      'reference',
    ]);
  });
});

describe('Détection des doublons (CMP-006)', () => {
  it('donne la même empreinte au même message pour le même segment', () => {
    const a = fingerprintOf('ADMINISTRATIVE', 'Titre', 'Texte', {
      roles: ['OWNER'],
      cities: ['Cotonou'],
    });
    const b = fingerprintOf('ADMINISTRATIVE', ' titre ', 'Texte', {
      cities: ['Cotonou'],
      roles: ['OWNER'],
    });
    const c = fingerprintOf('ADMINISTRATIVE', 'Titre', 'Texte', { roles: ['DRIVER'] });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
});

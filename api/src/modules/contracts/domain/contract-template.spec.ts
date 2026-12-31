import {
  assertTemplateEditable,
  nextTemplateStatus,
  placeholdersOf,
  renderSections,
  TemplateAction,
  TemplateStatus,
  TemplateType,
  validateTemplate,
  variablesFor,
} from './contract-template';
import { CONTRACT_LANGUAGES } from './contract-wording';
import { DEFAULT_TEMPLATES } from './default-templates';
import { ruleCode } from './rule-code.spec-helper';

const T = TemplateStatus;

const ruleDetails = (action: () => unknown): unknown => {
  try {
    action();
  } catch (error) {
    return (error as { details: unknown }).details;
  }
  return null;
};

describe('Modèles de contrat (MFC-07F)', () => {
  describe('cycle de vie (MFC-07F §7)', () => {
    it.each([
      [T.Draft, TemplateAction.Submit, T.InReview],
      [T.InReview, TemplateAction.Reject, T.Draft],
      [T.InReview, TemplateAction.Publish, T.Published],
      [T.Published, TemplateAction.Archive, T.Archived],
      [T.Published, TemplateAction.Retire, T.Retired],
    ])('%s --%s--> %s', (from, action, to) => {
      expect(nextTemplateStatus(from, action)).toBe(to);
    });

    it.each([
      [T.Draft, TemplateAction.Publish],
      [T.Published, TemplateAction.Submit],
      [T.Archived, TemplateAction.Publish],
      [T.Retired, TemplateAction.Publish],
    ])('%s refuse %s', (from, action) => {
      expect(ruleCode(() => nextTemplateStatus(from, action))).toBe(
        'CONTRACT_TEMPLATE_TRANSITION_FORBIDDEN',
      );
    });

    it('seul un brouillon se modifie : un modèle publié est immuable (MFC-07F §6)', () => {
      expect(ruleCode(() => assertTemplateEditable(T.Draft))).toBeNull();
      for (const status of [T.InReview, T.Published, T.Archived, T.Retired]) {
        expect(ruleCode(() => assertTemplateEditable(status))).toBe('CONTRACT_TEMPLATE_LOCKED');
      }
    });
  });

  describe('variables dynamiques', () => {
    it('repère les variables {{…}}, espaces tolérés', () => {
      expect(placeholdersOf('Entre {{renter.fullName}} et {{ owner.fullName }}.')).toEqual([
        'renter.fullName',
        'owner.fullName',
      ]);
    });

    it('les variables d’avenant ne sont proposées qu’aux avenants', () => {
      expect(variablesFor(TemplateType.Rental)).not.toContain('amendment.changes');
      expect(variablesFor(TemplateType.Amendment)).toContain('amendment.changes');
      expect(variablesFor(TemplateType.Amendment)).toContain('renter.fullName');
    });

    it('vérifie les variables obligatoires avant publication (MFC-07F §6)', () => {
      const details = ruleDetails(() =>
        validateTemplate(TemplateType.Rental, [
          { title: 'Parties', body: 'Entre {{renter.fullName}} et {{owner.fullName}}.' },
        ]),
      );
      expect(details).toMatchObject({ unknownVariables: [] });
      expect((details as { missingVariables: string[] }).missingVariables).toEqual(
        expect.arrayContaining(['vehicle.plateNumber', 'price.total', 'contract.number']),
      );
    });

    it('refuse une variable inconnue ou hors de son type', () => {
      const sections = [
        ...DEFAULT_TEMPLATES.fr[TemplateType.Rental].sections,
        { title: 'Extra', body: '{{renter.salaire}} {{amendment.changes}}' },
      ];
      expect(ruleDetails(() => validateTemplate(TemplateType.Rental, sections))).toEqual({
        unknownVariables: ['renter.salaire', 'amendment.changes'],
        missingVariables: [],
      });
    });

    it('remplace chaque variable par sa valeur', () => {
      expect(
        renderSections(
          [{ title: 'Contrat {{contract.number}}', body: 'Loué à {{ renter.fullName }}.' }],
          {
            'contract.number': 'CT-1',
            'renter.fullName': 'Awa Koné',
          },
        ),
      ).toEqual([{ title: 'Contrat CT-1', body: 'Loué à Awa Koné.' }]);
    });

    it('refuse de produire un document avec une variable sans valeur', () => {
      expect(ruleCode(() => renderSections([{ title: 'T', body: '{{inconnue}}' }], {}))).toBe(
        'CONTRACT_TEMPLATE_INVALID',
      );
    });
  });

  describe('modèles par défaut', () => {
    it.each(CONTRACT_LANGUAGES)('les modèles « %s » sont valides', (language) => {
      for (const type of Object.values(TemplateType)) {
        const { sections } = DEFAULT_TEMPLATES[language][type];
        expect(ruleCode(() => validateTemplate(type, sections))).toBeNull();
      }
    });

    it('est clairement marqué « à faire valider par un juriste »', () => {
      for (const template of Object.values(DEFAULT_TEMPLATES).flatMap((set) =>
        Object.values(set),
      )) {
        expect(template.title).toMatch(/à faire valider par un juriste|to be approved by a lawyer/);
      }
    });
  });
});

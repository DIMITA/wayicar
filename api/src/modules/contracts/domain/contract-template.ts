import { ContractRuleError } from './contract-rule-error';

/** MFC-07F §4. Contrat professionnel, conditions particulières et annexes : non couverts au MVP. */
export enum TemplateType {
  Rental = 'RENTAL',
  Amendment = 'AMENDMENT',
}

export enum TemplateStatus {
  Draft = 'DRAFT',
  InReview = 'IN_REVIEW',
  Published = 'PUBLISHED',
  /** Ancienne version publiée : conservée pour les contrats historiques. */
  Archived = 'ARCHIVED',
  Retired = 'RETIRED',
}

export enum TemplateAction {
  Submit = 'SUBMIT',
  Reject = 'REJECT',
  Publish = 'PUBLISH',
  /** Une nouvelle version publiée remplace la précédente. */
  Archive = 'ARCHIVE',
  Retire = 'RETIRE',
}

export interface TemplateSection {
  title: string;
  body: string;
}

const COMMON_VARIABLES: Record<string, string> = {
  'contract.number': 'Numéro du contrat',
  'document.number': 'Numéro du document (contrat ou avenant)',
  'contract.version': 'Version du document',
  'contract.generatedAt': 'Date de génération',
  'booking.reference': 'Numéro de réservation',
  'booking.options': 'Options choisies et leur prix',
  'renter.fullName': 'Nom du locataire (pièce vérifiée)',
  'renter.city': 'Ville du locataire',
  'renter.identityDocument': 'Pièce d’identité du locataire (numéro masqué)',
  'renter.drivingLicence': 'Permis du locataire (numéro masqué, catégories, validité)',
  'owner.fullName': 'Nom du propriétaire (pièce vérifiée)',
  'owner.city': 'Ville du propriétaire',
  'owner.identityDocument': 'Pièce d’identité du propriétaire (numéro masqué)',
  'owner.rules': 'Règles particulières du propriétaire',
  'vehicle.description': 'Marque, modèle, année, couleur',
  'vehicle.plateNumber': 'Immatriculation',
  'vehicle.location': 'Lieu de remise et de restitution',
  'period.start': 'Début de location (heure locale)',
  'period.end': 'Fin de location (heure locale)',
  'period.days': 'Durée',
  'price.rental': 'Montant de la location',
  'price.options': 'Montant des options',
  'price.serviceFee': 'Frais de service',
  'price.subtotal': 'Location et options',
  'price.deposit': 'Caution',
  'price.total': 'Total payé par le locataire',
  'price.extraKm': 'Kilométrage inclus et prix du kilomètre supplémentaire',
  'cancellation.policy': 'Politique d’annulation',
  'cancellation.rules': 'Paliers de remboursement',
  'terms.version': 'Version des conditions générales',
};

const AMENDMENT_VARIABLES: Record<string, string> = {
  'amendment.number': 'Numéro d’ordre de l’avenant',
  'amendment.reason': 'Motif de l’avenant',
  'amendment.changes': 'Comparaison avec les conditions en vigueur',
  'amendment.note': 'Décision administrative (avenant manuel)',
};

const REQUIRED: Record<TemplateType, string[]> = {
  [TemplateType.Rental]: [
    'contract.number',
    'renter.fullName',
    'owner.fullName',
    'vehicle.description',
    'vehicle.plateNumber',
    'period.start',
    'period.end',
    'price.total',
    'price.deposit',
    'cancellation.rules',
  ],
  [TemplateType.Amendment]: [
    'contract.number',
    'document.number',
    'amendment.number',
    'amendment.changes',
    'period.start',
    'period.end',
    'price.total',
  ],
};

export function variableCatalog(type: TemplateType): Record<string, string> {
  return type === TemplateType.Amendment
    ? { ...COMMON_VARIABLES, ...AMENDMENT_VARIABLES }
    : { ...COMMON_VARIABLES };
}

export const variablesFor = (type: TemplateType) => Object.keys(variableCatalog(type));

export const requiredVariables = (type: TemplateType) => [...REQUIRED[type]];

const PLACEHOLDER = /\{\{\s*([\w.]+)\s*\}\}/g;

export function placeholdersOf(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER)].map((match) => match[1]);
}

/** MFC-07F §6 : variables connues et obligatoires présentes, vérifiées avant publication. */
export function validateTemplate(type: TemplateType, sections: TemplateSection[]): void {
  const used = new Set(
    sections.flatMap((s) => [...placeholdersOf(s.title), ...placeholdersOf(s.body)]),
  );
  const known = new Set(variablesFor(type));
  const unknownVariables = [...used].filter((name) => !known.has(name));
  const missingVariables = REQUIRED[type].filter((name) => !used.has(name));
  if (unknownVariables.length || missingVariables.length || !sections.length) {
    throw new ContractRuleError('CONTRACT_TEMPLATE_INVALID', {
      unknownVariables,
      missingVariables,
    });
  }
}

export function renderSections(
  sections: TemplateSection[],
  variables: Record<string, string>,
): TemplateSection[] {
  const fill = (text: string) =>
    text.replace(PLACEHOLDER, (_, name: string) => {
      const value = variables[name];
      if (value === undefined) {
        throw new ContractRuleError('CONTRACT_TEMPLATE_INVALID', {
          unknownVariables: [name],
          missingVariables: [],
        });
      }
      return value;
    });
  return sections.map((section) => ({ title: fill(section.title), body: fill(section.body) }));
}

const T = TemplateStatus;
const TRANSITIONS: Record<TemplateAction, { from: TemplateStatus; to: TemplateStatus }> = {
  [TemplateAction.Submit]: { from: T.Draft, to: T.InReview },
  [TemplateAction.Reject]: { from: T.InReview, to: T.Draft },
  [TemplateAction.Publish]: { from: T.InReview, to: T.Published },
  [TemplateAction.Archive]: { from: T.Published, to: T.Archived },
  [TemplateAction.Retire]: { from: T.Published, to: T.Retired },
};

export function nextTemplateStatus(from: TemplateStatus, action: TemplateAction): TemplateStatus {
  const transition = TRANSITIONS[action];
  if (transition.from !== from) {
    throw new ContractRuleError('CONTRACT_TEMPLATE_TRANSITION_FORBIDDEN', { from, action });
  }
  return transition.to;
}

/** Toute modification d'un modèle soumis ou publié passe par une nouvelle version (MFC-07F §6). */
export function assertTemplateEditable(status: TemplateStatus): void {
  if (status !== T.Draft) throw new ContractRuleError('CONTRACT_TEMPLATE_LOCKED', { status });
}

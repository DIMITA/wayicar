import { TemplateSection, TemplateType } from './contract-template';

const WARNING: TemplateSection = {
  title: 'Avertissement',
  body: 'Ce document est généré à partir du modèle par défaut de la plateforme Wayicar. Son contenu juridique n’a pas encore été validé par un juriste ; il sera remplacé par un modèle validé avant la mise en production.',
};

const SIGNATURE: TemplateSection = {
  title: 'Signature électronique',
  body: 'Chaque partie signe électroniquement ce document dans l’application Wayicar après authentification par un code à usage unique. La date, l’heure et l’empreinte du document signé sont conservées dans un dossier de preuve.',
};

/**
 * Modèles utilisés tant que l'administration n'en a publié aucun (MFC-07F). Ils ne font que
 * reprendre les données de la réservation et les règles déjà appliquées par la plateforme :
 * aucune clause juridique engageante n'y est inventée. À remplacer par un modèle validé (D-037).
 */
export const DEFAULT_TEMPLATES: Record<
  TemplateType,
  { title: string; sections: TemplateSection[] }
> = {
  [TemplateType.Rental]: {
    title: 'Contrat de location de véhicule (modèle par défaut, à faire valider par un juriste)',
    sections: [
      WARNING,
      {
        title: 'Objet et références',
        body: 'Contrat {{contract.number}}, version {{contract.version}}, généré le {{contract.generatedAt}}, relatif à la réservation {{booking.reference}} conclue sur la plateforme Wayicar.',
      },
      {
        title: 'Les parties',
        body: 'Le propriétaire : {{owner.fullName}}, {{owner.identityDocument}}, ville : {{owner.city}}.\nLe locataire : {{renter.fullName}}, {{renter.identityDocument}}, {{renter.drivingLicence}}, ville : {{renter.city}}.\nL’identité des deux parties a été vérifiée par Wayicar.',
      },
      {
        title: 'Le véhicule',
        body: '{{vehicle.description}}, immatriculé {{vehicle.plateNumber}}.\nLieu de remise et de restitution : {{vehicle.location}}.',
      },
      {
        title: 'Période de location',
        body: 'Du {{period.start}} au {{period.end}} ({{period.days}}), heure locale.',
      },
      {
        title: 'Prix et caution',
        body: 'Location : {{price.rental}}\nOptions : {{booking.options}}\nFrais de service : {{price.serviceFee}}\nCaution : {{price.deposit}}\nTotal payé via Wayicar : {{price.total}}\nKilométrage : {{price.extraKm}}.\nLa caution est restituée après la restitution du véhicule, sauf retenue décidée à l’issue d’un litige.',
      },
      {
        title: 'Annulation',
        body: 'Politique {{cancellation.policy}} : {{cancellation.rules}} La caution est restituée en cas d’annulation.',
      },
      {
        title: 'Remise et restitution',
        body: 'La remise et la restitution du véhicule donnent lieu à un état des lieux contradictoire (kilométrage, carburant, réserves) validé par les deux parties dans l’application ; il est rattaché au présent contrat.',
      },
      { title: 'Règles particulières du propriétaire', body: '{{owner.rules}}' },
      {
        title: 'Conditions générales',
        body: 'Les conditions générales d’utilisation de Wayicar (version {{terms.version}}), acceptées par les deux parties, s’appliquent au présent contrat.',
      },
      SIGNATURE,
    ],
  },
  [TemplateType.Amendment]: {
    title: 'Avenant au contrat de location (modèle par défaut, à faire valider par un juriste)',
    sections: [
      WARNING,
      {
        title: 'Objet',
        body: 'Avenant n° {{amendment.number}} ({{document.number}}, version {{contract.version}}) au contrat {{contract.number}}, réservation {{booking.reference}}, généré le {{contract.generatedAt}}.\nMotif : {{amendment.reason}}.',
      },
      {
        title: 'Les parties',
        body: '{{owner.fullName}}, propriétaire, et {{renter.fullName}}, locataire.',
      },
      { title: 'Modifications', body: '{{amendment.changes}}' },
      {
        title: 'Conditions après avenant',
        body: 'Période : du {{period.start}} au {{period.end}} ({{period.days}}), heure locale.\nOptions : {{booking.options}}\nTotal payé via Wayicar : {{price.total}}, caution comprise ({{price.deposit}}).',
      },
      { title: 'Décision administrative', body: '{{amendment.note}}' },
      {
        title: 'Autres conditions',
        body: 'Les autres conditions du contrat {{contract.number}} restent inchangées.',
      },
      SIGNATURE,
    ],
  },
};

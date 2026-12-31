import { TemplateSection, TemplateType } from './contract-template';
import type { ContractLanguage } from './contract-wording';

const WARNING: TemplateSection = {
  title: 'Avertissement',
  body: 'Ce document est généré à partir du modèle par défaut de la plateforme Wayicar. Son contenu juridique n’a pas encore été validé par un juriste ; il sera remplacé par un modèle validé avant la mise en production.',
};

const SIGNATURE: TemplateSection = {
  title: 'Signature électronique',
  body: 'Chaque partie signe électroniquement ce document dans l’application Wayicar après authentification par un code à usage unique. La date, l’heure et l’empreinte du document signé sont conservées dans un dossier de preuve.',
};

type Templates = Record<TemplateType, { title: string; sections: TemplateSection[] }>;

const FRENCH: Templates = {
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

const ENGLISH_WARNING: TemplateSection = {
  title: 'Notice',
  body: 'This document is generated from the default template of the Wayicar platform. Its legal content has not yet been approved by a lawyer; it will be replaced by an approved template before launch.',
};

const ENGLISH_SIGNATURE: TemplateSection = {
  title: 'Electronic signature',
  body: 'Each party signs this document electronically in the Wayicar app after authentication with a one-time code. The date, the time and the fingerprint of the signed document are kept in an evidence file.',
};

const ENGLISH: Templates = {
  [TemplateType.Rental]: {
    title: 'Vehicle rental agreement (default template, to be approved by a lawyer)',
    sections: [
      ENGLISH_WARNING,
      {
        title: 'Purpose and references',
        body: 'Agreement {{contract.number}}, version {{contract.version}}, generated on {{contract.generatedAt}}, for booking {{booking.reference}} made on the Wayicar platform.',
      },
      {
        title: 'The parties',
        body: 'The owner: {{owner.fullName}}, {{owner.identityDocument}}, city: {{owner.city}}.\nThe renter: {{renter.fullName}}, {{renter.identityDocument}}, {{renter.drivingLicence}}, city: {{renter.city}}.\nWayicar has verified the identity of both parties.',
      },
      {
        title: 'The vehicle',
        body: '{{vehicle.description}}, registration {{vehicle.plateNumber}}.\nPlace of handover and return: {{vehicle.location}}.',
      },
      {
        title: 'Rental period',
        body: 'From {{period.start}} to {{period.end}} ({{period.days}}), local time.',
      },
      {
        title: 'Price and deposit',
        body: 'Rental: {{price.rental}}\nOptions: {{booking.options}}\nService fee: {{price.serviceFee}}\nDeposit: {{price.deposit}}\nTotal paid through Wayicar: {{price.total}}\nMileage: {{price.extraKm}}.\nThe deposit is given back after the vehicle is returned, except for any amount withheld by a dispute decision.',
      },
      {
        title: 'Cancellation',
        body: '{{cancellation.policy}} policy: {{cancellation.rules}} The deposit is given back if the booking is cancelled.',
      },
      {
        title: 'Handover and return',
        body: 'At handover and at return, both parties complete and approve a joint condition report in the app (mileage, fuel, remarks); it is attached to this agreement.',
      },
      { title: 'Owner’s specific rules', body: '{{owner.rules}}' },
      {
        title: 'Terms and conditions',
        body: 'The Wayicar terms of use (version {{terms.version}}), accepted by both parties, apply to this agreement.',
      },
      ENGLISH_SIGNATURE,
    ],
  },
  [TemplateType.Amendment]: {
    title: 'Amendment to the rental agreement (default template, to be approved by a lawyer)',
    sections: [
      ENGLISH_WARNING,
      {
        title: 'Purpose',
        body: 'Amendment no. {{amendment.number}} ({{document.number}}, version {{contract.version}}) to agreement {{contract.number}}, booking {{booking.reference}}, generated on {{contract.generatedAt}}.\nReason: {{amendment.reason}}.',
      },
      {
        title: 'The parties',
        body: '{{owner.fullName}}, owner, and {{renter.fullName}}, renter.',
      },
      { title: 'Changes', body: '{{amendment.changes}}' },
      {
        title: 'Terms after the amendment',
        body: 'Period: from {{period.start}} to {{period.end}} ({{period.days}}), local time.\nOptions: {{booking.options}}\nTotal paid through Wayicar: {{price.total}}, including the deposit ({{price.deposit}}).',
      },
      { title: 'Administrative decision', body: '{{amendment.note}}' },
      {
        title: 'Other terms',
        body: 'The other terms of agreement {{contract.number}} remain unchanged.',
      },
      ENGLISH_SIGNATURE,
    ],
  },
};

/**
 * Modèles utilisés tant que l'administration n'en a publié aucun (MFC-07F). Ils ne font que
 * reprendre les données de la réservation et les règles déjà appliquées par la plateforme :
 * aucune clause juridique engageante n'y est inventée. À remplacer par un modèle validé (D-037).
 */
export const DEFAULT_TEMPLATES: Record<ContractLanguage, Templates> = { fr: FRENCH, en: ENGLISH };

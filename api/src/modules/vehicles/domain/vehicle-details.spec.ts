import {
  changedFields,
  containsContactDetails,
  Energy,
  isValidVin,
  missingFields,
  normalizePlate,
  normalizeVin,
  technicalIssues,
  timezoneOf,
  Transmission,
  VehicleDetails,
} from './vehicle-details';

const complete: VehicleDetails = {
  brand: 'Toyota',
  model: 'Corolla',
  version: null,
  year: 2019,
  plateNumber: 'AB1234RB',
  vin: null,
  mileageKm: 85_000,
  energy: Energy.Petrol,
  transmission: Transmission.Automatic,
  seats: 5,
  doors: 4,
  color: 'Gris',
  category: 'SEDAN',
  powerHp: null,
  trunkLitres: null,
  evRangeKm: null,
  evPlugType: null,
  evChargingKw: null,
  description: 'Berline confortable, climatisée, idéale pour la ville et les trajets.',
  countryCode: 'BJ',
  city: 'Cotonou',
  locationLabel: 'Fidjrossè',
  address: 'Rue 12.345, maison bleue',
  latitude: 6.35,
  longitude: 2.38,
  dailyPrice: 35_000,
  depositAmount: 50_000,
  handoverStartTime: null,
  handoverEndTime: null,
  minRentalDays: 1,
  maxRentalDays: null,
  includedKmPerDay: null,
  extraKmPrice: null,
};

const policy = { vinRequired: false, descriptionMinLength: 30 };

describe('normalizePlate', () => {
  it('ignore la casse, les espaces et les tirets', () => {
    expect(normalizePlate(' ab-1234 rb ')).toBe('AB1234RB');
  });
});

describe('VIN (MFC-03A §8)', () => {
  it('accepte un VIN de 17 caractères', () => {
    expect(isValidVin(normalizeVin('jtdbr32e720123456'))).toBe(true);
  });

  it('refuse les lettres I, O et Q, interdites dans un VIN', () => {
    expect(isValidVin('JTDBR32E72012345O')).toBe(false);
  });

  it('refuse une longueur différente de 17', () => {
    expect(isValidVin('JTDBR32E7201234')).toBe(false);
  });
});

describe('missingFields (MFC-03A §6 : champs obligatoires avant soumission)', () => {
  it('ne signale rien pour une fiche complète', () => {
    expect(missingFields(complete, policy)).toEqual([]);
  });

  it('liste les champs absents', () => {
    expect(
      missingFields({ ...complete, color: null, dailyPrice: null, latitude: null }, policy),
    ).toEqual(['color', 'location', 'dailyPrice']);
  });

  it('exige une caution (décision du 30/12/2026)', () => {
    expect(missingFields({ ...complete, depositAmount: 0 }, policy)).toEqual(['depositAmount']);
  });

  it('exige une description assez longue', () => {
    expect(missingFields({ ...complete, description: 'Belle voiture' }, policy)).toEqual([
      'description',
    ]);
  });

  it('exige le VIN quand la politique le demande', () => {
    expect(missingFields(complete, { ...policy, vinRequired: true })).toEqual(['vin']);
  });
});

describe('technicalIssues (MFC-03F §8 : incohérences et valeurs hors limites)', () => {
  const now = new Date('2026-10-20T12:00:00Z');

  it('ne signale rien pour une fiche cohérente', () => {
    expect(technicalIssues(complete, now)).toEqual([]);
  });

  it('refuse une année de mise en circulation dans le futur', () => {
    expect(technicalIssues({ ...complete, year: 2028 }, now)).toEqual(['YEAR_IN_FUTURE']);
  });

  it('refuse les caractéristiques électriques sur un véhicule thermique', () => {
    expect(technicalIssues({ ...complete, evRangeKm: 300 }, now)).toEqual(['EV_FIELDS_ON_THERMAL']);
  });

  it('les accepte sur un véhicule électrique ou hybride', () => {
    expect(technicalIssues({ ...complete, energy: Energy.Electric, evRangeKm: 300 }, now)).toEqual(
      [],
    );
    expect(technicalIssues({ ...complete, energy: Energy.Hybrid, evRangeKm: 50 }, now)).toEqual([]);
  });

  it('refuse des horaires de remise inversés', () => {
    expect(
      technicalIssues({ ...complete, handoverStartTime: '18:00', handoverEndTime: '08:00' }, now),
    ).toEqual(['HANDOVER_HOURS_INVALID']);
  });

  it('refuse une durée maximale inférieure à la durée minimale', () => {
    expect(technicalIssues({ ...complete, minRentalDays: 5, maxRentalDays: 3 }, now)).toEqual([
      'RENTAL_DURATION_INVALID',
    ]);
  });

  it('exige le prix du kilomètre supplémentaire quand le kilométrage est limité', () => {
    expect(technicalIssues({ ...complete, includedKmPerDay: 200 }, now)).toEqual([
      'EXTRA_KM_PRICE_REQUIRED',
    ]);
  });
});

describe('changedFields (historisation et modifications critiques, MFC-03A §6)', () => {
  it('liste les champs modifiés avec leur ancienne et nouvelle valeur', () => {
    expect(changedFields(complete, { ...complete, color: 'Noir', mileageKm: 86_000 })).toEqual({
      color: { from: 'Gris', to: 'Noir' },
      mileageKm: { from: 85_000, to: 86_000 },
    });
  });

  it('ignore une valeur identique', () => {
    expect(changedFields(complete, { ...complete })).toEqual({});
  });
});

describe('timezoneOf', () => {
  it('donne le fuseau du pays du véhicule', () => {
    expect(timezoneOf('BJ')).toBe('Africa/Porto-Novo');
    expect(timezoneOf('SN')).toBe('Africa/Dakar');
  });

  it('retombe sur UTC pour un pays inconnu', () => {
    expect(timezoneOf(null)).toBe('UTC');
  });

  it('ou sur le fuseau par défaut fourni', () => {
    expect(timezoneOf(null, 'Africa/Porto-Novo')).toBe('Africa/Porto-Novo');
    expect(timezoneOf('XX', 'Africa/Porto-Novo')).toBe('Africa/Porto-Novo');
    expect(timezoneOf('SN', 'Africa/Porto-Novo')).toBe('Africa/Dakar');
  });
});

describe('containsContactDetails (contenu interdit signalé au modérateur, MFC-03G §4)', () => {
  it('repère un numéro de téléphone, un e-mail ou un lien', () => {
    expect(containsContactDetails('Appelez-moi au 01 97 00 00 00')).toBe(true);
    expect(containsContactDetails('Écrivez à awa@exemple.com')).toBe(true);
    expect(containsContactDetails('Voir https://exemple.com')).toBe(true);
  });

  it('ignore une description ordinaire', () => {
    expect(containsContactDetails('Berline 2019, 85 000 km, climatisée.')).toBe(false);
    expect(containsContactDetails(null)).toBe(false);
  });
});

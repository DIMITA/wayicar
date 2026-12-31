import { deliveryFare, DeliveryOffer, validateDeliveryOffer } from './vehicle-delivery';

const OFFER: DeliveryOffer = { radiusKm: 15, baseFee: 2_000, feePerKm: 300 };
const VEHICLE = { latitude: 6.35, longitude: 2.38 };
const GRID = 0.001;
const fare = (latitude: number, longitude = 2.38, offer: DeliveryOffer | null = OFFER) =>
  deliveryFare(offer, VEHICLE, { latitude, longitude }, GRID);

describe('Livraison du véhicule (WF-35)', () => {
  it('compte un forfait puis chaque kilomètre entamé', () => {
    expect(fare(6.35)).toEqual({ distanceKm: 0, fee: 2_000 });
    // 0,045 degré de latitude = 5,004 km
    expect(fare(6.395)).toEqual({ distanceKm: 6, fee: 3_800 });
  });

  it('refuse un lieu hors de la zone', () => {
    expect(() => fare(6.6)).toThrow(expect.objectContaining({ code: 'DELIVERY_OUT_OF_ZONE' }));
  });

  it('refuse un véhicule sans livraison', () => {
    expect(() => fare(6.35, 2.38, null)).toThrow(
      expect.objectContaining({ code: 'DELIVERY_NOT_OFFERED' }),
    );
  });

  it('mesure depuis la position publique : les frais ne révèlent pas l’adresse exacte', () => {
    const exact = { latitude: 6.35038, longitude: 2.38041 };
    const place = { latitude: 6.395, longitude: 2.38 };
    expect(deliveryFare(OFFER, exact, place, GRID)).toEqual(fare(6.395));
  });

  it('borne le rayon et les frais du propriétaire', () => {
    const bounds = { maxRadiusKm: 50, maxFee: 50_000 };
    expect(() => validateDeliveryOffer(OFFER, bounds)).not.toThrow();
    for (const wrong of [
      { ...OFFER, radiusKm: 51 },
      { ...OFFER, baseFee: 50_001 },
      { ...OFFER, feePerKm: 4_000 },
    ]) {
      expect(() => validateDeliveryOffer(wrong, bounds)).toThrow(
        expect.objectContaining({ code: 'DELIVERY_OFFER_OUT_OF_RANGE' }),
      );
    }
  });
});

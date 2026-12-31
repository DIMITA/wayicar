import { addDays } from './owner-stats';
import { formatXof } from '../../../common/money/xof';

export enum AdviceType {
  LowerPrice = 'LOWER_PRICE',
  RaisePrice = 'RAISE_PRICE',
  FillIdlePeriod = 'FILL_IDLE_PERIOD',
  OfferWeeklyDiscount = 'OFFER_WEEKLY_DISCOUNT',
  AddPhotos = 'ADD_PHOTOS',
  AnswerRequests = 'ANSWER_REQUESTS',
}

/** Changement proposé : jamais appliqué sans l'accord du propriétaire (MFC-12O §5). */
export type AdviceAction =
  | { kind: 'DAILY_PRICE'; dailyPrice: number }
  | { kind: 'PROMOTION'; discountPercent: number; startDate: string; endDate: string }
  | { kind: 'WEEKLY_DISCOUNT'; weeklyDiscountPercent: number };

export interface Advice {
  key: string;
  type: AdviceType;
  vehicleId: string | null;
  title: string;
  explanation: string;
  action: AdviceAction | null;
}

export interface AdvicePolicy {
  promotionPercent: number;
  weeklyDiscountPercent: number;
  /** Écart au prix médian à partir duquel un prix est jugé haut ou bas. */
  priceGapPercent: number;
  minPhotos: number;
  /** Jours libres sur les 30 prochains à partir desquels la période est creuse. */
  idleDays: number;
}

export interface VehicleSituation {
  id: string;
  label: string;
  published: boolean;
  dailyPrice: number | null;
  weeklyDiscountPercent: number;
  /** null : trop peu de véhicules comparables. */
  marketMedian: number | null;
  /** Sur les 90 derniers jours. */
  occupancyPercent: number | null;
  freeDaysNext30: number;
  hasPromotion: boolean;
  photoCount: number;
}

export interface OwnerSituation {
  unanswered: number;
  acceptancePercent: number | null;
  responseMinutes: number | null;
}

const LOW_OCCUPANCY = 40;
const HIGH_OCCUPANCY = 60;
/** Une hausse se fait par étapes de 15 % au plus. */
const MAX_RAISE = 1.15;
const UNANSWERED_ALERT = 2;
const PRICE_STEP = 500;
const IDLE_WINDOW_DAYS = 30;

const roundPrice = (price: number) => Math.round(price / PRICE_STEP) * PRICE_STEP;

export function adviceFor(
  vehicles: VehicleSituation[],
  owner: OwnerSituation,
  policy: AdvicePolicy,
  today: string,
): Advice[] {
  const perVehicle = vehicles
    .filter((vehicle) => vehicle.published)
    .flatMap((vehicle) => [
      priceAdvice(vehicle, policy),
      idleAdvice(vehicle, policy, today),
      weeklyAdvice(vehicle, policy),
      photoAdvice(vehicle, policy),
    ]);
  return [answerAdvice(owner), ...perVehicle].filter((advice) => advice !== null);
}

function vehicleAdvice(
  type: AdviceType,
  vehicle: VehicleSituation,
  title: string,
  explanation: string,
  action: AdviceAction | null,
): Advice {
  return { key: `${type}:${vehicle.id}`, type, vehicleId: vehicle.id, title, explanation, action };
}

function priceAdvice(vehicle: VehicleSituation, policy: AdvicePolicy): Advice | null {
  const { dailyPrice, marketMedian, occupancyPercent } = vehicle;
  if (dailyPrice === null || marketMedian === null || occupancyPercent === null) return null;
  const market = `Les véhicules comparables de votre ville se louent autour de ${formatXof(marketMedian)} par jour`;
  const rented = `le vôtre est à ${formatXof(dailyPrice)} et a été loué ${occupancyPercent} % du temps sur 90 jours`;
  if (
    dailyPrice > marketMedian * (1 + policy.priceGapPercent / 100) &&
    occupancyPercent < LOW_OCCUPANCY
  ) {
    return vehicleAdvice(
      AdviceType.LowerPrice,
      vehicle,
      `Rapprochez le prix de ${vehicle.label} du marché`,
      `${market} ; ${rented}.`,
      { kind: 'DAILY_PRICE', dailyPrice: roundPrice(marketMedian) },
    );
  }
  if (
    dailyPrice < marketMedian * (1 - policy.priceGapPercent / 100) &&
    occupancyPercent >= HIGH_OCCUPANCY
  ) {
    return vehicleAdvice(
      AdviceType.RaisePrice,
      vehicle,
      `Augmentez le prix de ${vehicle.label}`,
      `${market} ; ${rented}. La demande supporte un prix plus élevé.`,
      {
        kind: 'DAILY_PRICE',
        dailyPrice: roundPrice(Math.min(marketMedian, dailyPrice * MAX_RAISE)),
      },
    );
  }
  return null;
}

function idleAdvice(vehicle: VehicleSituation, policy: AdvicePolicy, today: string): Advice | null {
  if (vehicle.hasPromotion || vehicle.freeDaysNext30 < policy.idleDays) return null;
  return vehicleAdvice(
    AdviceType.FillIdlePeriod,
    vehicle,
    `Lancez une promotion sur ${vehicle.label}`,
    `${vehicle.freeDaysNext30} des ${IDLE_WINDOW_DAYS} prochains jours sont encore libres.`,
    {
      kind: 'PROMOTION',
      discountPercent: policy.promotionPercent,
      startDate: addDays(today, 1),
      endDate: addDays(today, IDLE_WINDOW_DAYS),
    },
  );
}

function weeklyAdvice(vehicle: VehicleSituation, policy: AdvicePolicy): Advice | null {
  if (vehicle.weeklyDiscountPercent > 0) return null;
  return vehicleAdvice(
    AdviceType.OfferWeeklyDiscount,
    vehicle,
    `Proposez une réduction à la semaine sur ${vehicle.label}`,
    'Une réduction dès 7 jours attire les longues locations et réduit les jours vides.',
    { kind: 'WEEKLY_DISCOUNT', weeklyDiscountPercent: policy.weeklyDiscountPercent },
  );
}

function photoAdvice(vehicle: VehicleSituation, policy: AdvicePolicy): Advice | null {
  if (vehicle.photoCount >= policy.minPhotos) return null;
  return vehicleAdvice(
    AdviceType.AddPhotos,
    vehicle,
    `Ajoutez des photos de ${vehicle.label}`,
    `L’annonce compte ${vehicle.photoCount} photos ; ${policy.minPhotos} photos rassurent les locataires.`,
    null,
  );
}

function answerAdvice(owner: OwnerSituation): Advice | null {
  if (owner.unanswered < UNANSWERED_ALERT) return null;
  return {
    key: AdviceType.AnswerRequests,
    type: AdviceType.AnswerRequests,
    vehicleId: null,
    title: 'Répondez à toutes les demandes',
    explanation: `${owner.unanswered} demandes ont expiré sans réponse sur 90 jours. La réservation instantanée évite ces pertes.`,
    action: null,
  };
}

export interface ForecastInput {
  days: number;
  vehicles: number;
  /** Net des réservations déjà payées sur la période à venir. */
  securedNet: number;
  securedDays: number;
  pastNet: number;
  pastRentedDays: number;
  pastAvailableDays: number;
}

const MIN_RENTED_DAYS_FOR_FORECAST = 5;

/** Acquis + jours libres × occupation passée × net moyen par jour loué. */
export function forecast(input: ForecastInput) {
  const { days, vehicles, securedNet, securedDays, pastNet, pastRentedDays } = input;
  const fleetDays = days * vehicles;
  const pastOccupancy = input.pastAvailableDays ? pastRentedDays / input.pastAvailableDays : 0;
  const extraDays = Math.max(0, fleetDays - securedDays) * Math.min(1, pastOccupancy);
  const netPerDay = pastRentedDays ? pastNet / pastRentedDays : 0;
  return {
    days,
    securedNet,
    securedDays,
    expectedNet: Math.round(securedNet + extraDays * netPerDay),
    expectedOccupancyPercent: fleetDays
      ? Math.min(100, Math.round(((securedDays + extraDays) / fleetDays) * 100))
      : 0,
    reliable: pastRentedDays >= MIN_RENTED_DAYS_FOR_FORECAST,
  };
}

export interface Scenario {
  dailyPrice: number;
  occupancyPercent: number;
}

export interface SimulationInput {
  days: number;
  commissionPercent: number;
  current: Scenario;
  scenario: Scenario;
}

export function simulate(input: SimulationInput) {
  const result = ({ dailyPrice, occupancyPercent }: Scenario) => {
    const rentedDays = Math.round((input.days * occupancyPercent) / 10) / 10;
    const gross = Math.round(rentedDays * dailyPrice);
    const commission = Math.round((gross * input.commissionPercent) / 100);
    return { rentedDays, gross, commission, net: gross - commission };
  };
  const current = result(input.current);
  const scenario = result(input.scenario);
  return {
    days: input.days,
    current,
    scenario,
    difference: scenario.net - current.net,
    /** Occupation à atteindre avec le nouveau prix pour gagner autant qu'aujourd'hui. */
    breakEvenOccupancyPercent: Math.ceil(
      (input.current.dailyPrice * input.current.occupancyPercent) / input.scenario.dailyPrice,
    ),
  };
}

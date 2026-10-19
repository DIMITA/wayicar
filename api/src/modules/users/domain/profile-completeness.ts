export interface ProfileFields {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  emailVerified: boolean;
  phone: string | null;
  birthDate: string | null;
  address: string | null;
  city: string | null;
  photoUrl: string | null;
}

type CompletenessItem =
  | 'firstName'
  | 'lastName'
  | 'emailVerified'
  | 'phone'
  | 'birthDate'
  | 'address'
  | 'city'
  | 'photoUrl';

const COMPLETENESS_ITEMS: CompletenessItem[] = [
  'firstName',
  'lastName',
  'emailVerified',
  'phone',
  'birthDate',
  'address',
  'city',
  'photoUrl',
];

const REQUIRED_FOR_FIRST_BOOKING: CompletenessItem[] = [
  'firstName',
  'lastName',
  'emailVerified',
  'phone',
  'birthDate',
  'address',
  'city',
];

export function profileCompleteness(profile: ProfileFields): number {
  const filled = COMPLETENESS_ITEMS.filter((item) => isFilled(profile, item)).length;
  return Math.round((filled / COMPLETENESS_ITEMS.length) * 100);
}

export function isReadyForFirstBooking(profile: ProfileFields): {
  ready: boolean;
  missing: CompletenessItem[];
} {
  const missing = REQUIRED_FOR_FIRST_BOOKING.filter((item) => !isFilled(profile, item));
  return { ready: missing.length === 0, missing };
}

function isFilled(profile: ProfileFields, item: CompletenessItem): boolean {
  if (item === 'emailVerified') return profile.emailVerified && !!profile.email;
  const value = profile[item];
  return typeof value === 'string' && value.trim().length > 0;
}

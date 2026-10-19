import { isReadyForFirstBooking, profileCompleteness } from './profile-completeness';

const complete = {
  firstName: 'Awa',
  lastName: 'Koné',
  email: 'awa@exemple.com',
  emailVerified: true,
  phone: '+2290197123456',
  birthDate: '1990-04-12',
  address: 'Rue 12, Cadjèhoun',
  city: 'Cotonou',
  photoUrl: '/uploads/a.jpg',
};

describe('profileCompleteness', () => {
  it('vaut 100 pour un profil complet', () => {
    expect(profileCompleteness(complete)).toBe(100);
  });

  it('baisse quand un champ manque', () => {
    expect(profileCompleteness({ ...complete, photoUrl: null })).toBeLessThan(100);
  });

  it("ne compte pas l'e-mail tant qu'il n'est pas vérifié", () => {
    expect(profileCompleteness({ ...complete, emailVerified: false })).toBeLessThan(100);
  });

  it('renvoie un entier entre 0 et 100', () => {
    const empty = {
      firstName: null,
      lastName: null,
      email: null,
      emailVerified: false,
      phone: null,
      birthDate: null,
      address: null,
      city: null,
      photoUrl: null,
    };
    expect(profileCompleteness(empty)).toBe(0);
    expect(Number.isInteger(profileCompleteness({ ...complete, city: null }))).toBe(true);
  });
});

describe('isReadyForFirstBooking', () => {
  it('exige les champs obligatoires et un e-mail vérifié', () => {
    expect(isReadyForFirstBooking(complete)).toEqual({
      ready: true,
      missing: [],
    });
  });

  it('liste les champs obligatoires manquants', () => {
    const result = isReadyForFirstBooking({
      ...complete,
      birthDate: null,
      emailVerified: false,
    });
    expect(result.ready).toBe(false);
    expect(result.missing).toEqual(expect.arrayContaining(['birthDate', 'emailVerified']));
  });

  it("n'exige pas la photo", () => {
    expect(isReadyForFirstBooking({ ...complete, photoUrl: null }).ready).toBe(true);
  });
});

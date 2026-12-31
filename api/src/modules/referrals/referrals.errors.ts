import { conflict, notFound } from '../../common/errors/domain-error';

export const referralCodeUnknown = () =>
  notFound('REFERRAL_CODE_UNKNOWN', 'Ce code de parrainage n’existe pas. Vérifiez-le.');
export const referralSelf = () =>
  conflict('REFERRAL_SELF', 'Vous ne pouvez pas utiliser votre propre code.');
export const referralAlreadyUsed = () =>
  conflict('REFERRAL_ALREADY_USED', 'Un code de parrainage est déjà enregistré sur votre compte.');
export const referralTooLate = () =>
  conflict(
    'REFERRAL_TOO_LATE',
    'Un code de parrainage s’ajoute peu après l’inscription, avant la première location.',
  );
export const referralNotInReview = () =>
  conflict('REFERRAL_NOT_IN_REVIEW', 'Ce parrainage n’attend pas de décision.');
export const referralNotFound = () =>
  notFound('REFERRAL_NOT_FOUND', 'Ce parrainage est introuvable.');
export const couponUnknown = () =>
  notFound('COUPON_UNKNOWN', 'Ce coupon n’existe pas ou n’est plus valable.');
export const couponAlreadyUsed = () =>
  conflict('COUPON_ALREADY_USED', 'Vous avez déjà utilisé ce coupon.');
export const couponExhausted = () =>
  conflict('COUPON_EXHAUSTED', 'Ce coupon a atteint son nombre d’utilisations.');
export const couponNewUsersOnly = () =>
  conflict('COUPON_NEW_USERS_ONLY', 'Ce coupon est réservé à une première location.');
export const couponCodeTaken = () =>
  conflict('COUPON_CODE_TAKEN', 'Ce code de coupon existe déjà.');
export const couponNotFound = () => notFound('COUPON_NOT_FOUND', 'Ce coupon est introuvable.');
export const couponNotPending = () =>
  conflict('COUPON_NOT_PENDING', 'Ce coupon n’attend pas de validation.');
export const couponSamePerson = () =>
  conflict('COUPON_SAME_PERSON', 'Un autre administrateur doit valider ce coupon.');

const IBAN = /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/;

/** Clé de contrôle ISO 7064 (mod 97) : une faute de frappe est refusée avant tout virement. */
function hasValidKey(iban: string): boolean {
  const digits = [...(iban.slice(4) + iban.slice(0, 4))].map((char) => parseInt(char, 36)).join('');
  let rest = 0;
  for (const digit of digits) rest = (rest * 10 + Number(digit)) % 97;
  return rest === 1;
}

/** IBAN sans espaces, en majuscules ; null s'il est mal formé. Compte UEMOA ou étranger. */
export function normalizeIban(raw: string): string | null {
  const iban = raw.replace(/[\s-]/g, '').toUpperCase();
  return IBAN.test(iban) && hasValidKey(iban) ? iban : null;
}

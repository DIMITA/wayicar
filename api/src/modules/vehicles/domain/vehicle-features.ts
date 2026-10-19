import { VehicleRuleError } from './vehicle-rule-error';

/** Catalogue configurable : catégorie → codes (MFC-03F §4 et §11). */
export type Catalog = Record<string, string[]>;

export enum OptionUnit {
  PerDay = 'PER_DAY',
  PerRental = 'PER_RENTAL',
}

/** Option proposée au locataire ; prix 0 = gratuite. Montant en XOF entier. */
export interface VehicleOption {
  code: string;
  price: number;
  unit: OptionUnit;
}

export function unknownCodes(codes: string[], catalog: Catalog): string[] {
  const known = new Set(Object.values(catalog).flat());
  return codes.filter((code) => !known.has(code));
}

export function validateOptions(options: VehicleOption[], catalog: Catalog): VehicleOption[] {
  const unknown = unknownCodes(
    options.map((option) => option.code),
    catalog,
  );
  if (unknown.length) throw new VehicleRuleError('OPTION_UNKNOWN', { codes: unknown });
  const codes = options.map((option) => option.code);
  if (new Set(codes).size !== codes.length) throw new VehicleRuleError('OPTION_DUPLICATE');
  return options;
}

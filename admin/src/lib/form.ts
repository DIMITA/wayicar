import { type Field } from '@/config/types';
import { get, type Row } from './data';

export type FormValues = Record<string, unknown>;

const isBlank = (value: unknown) =>
  value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length);

/** Date et heure locales, au format attendu par le champ du navigateur. */
function localMoment(value: unknown): string {
  const date = new Date(String(value));
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function initialValues(fields: Field[], row: Row): FormValues {
  return Object.fromEntries(
    fields.map((field) => {
      const value = (field.from ? get(row, field.from) : undefined) ?? field.initial;
      if (field.type === 'moment' && value) return [field.name, localMoment(value)];
      if (value !== undefined && value !== null) {
        const typed = field.type === 'integer' || field.type === 'money' ? String(value) : value;
        return [field.name, typed];
      }
      if (field.type === 'flag') return [field.name, false];
      if (['multi', 'words', 'sections'].includes(field.type)) return [field.name, []];
      return [field.name, field.type === 'switches' ? {} : ''];
    }),
  );
}

function problemOf(field: Field, value: unknown): string | null {
  if (isBlank(value)) return field.required ? 'Ce champ est obligatoire.' : null;
  if (field.type === 'integer' || field.type === 'money') {
    const number = Number(value);
    if (!Number.isInteger(number)) return 'Saisissez un nombre entier.';
    if (field.min !== undefined && number < field.min) return `Minimum : ${field.min}.`;
    if (field.max !== undefined && number > field.max) return `Maximum : ${field.max}.`;
  }
  if ((field.type === 'text' || field.type === 'area') && typeof value === 'string') {
    if (field.min && value.trim().length < field.min) return `${field.min} caractères au minimum.`;
    if (field.max && value.trim().length > field.max) return `${field.max} caractères au maximum.`;
  }
  return null;
}

export function validate(fields: Field[], values: FormValues): Record<string, string> {
  const problems: Record<string, string> = {};
  for (const field of fields) {
    const problem = problemOf(field, values[field.name]);
    if (problem) problems[field.name] = problem;
  }
  return problems;
}

function outgoing(field: Field, value: unknown): unknown {
  if (field.type === 'integer' || field.type === 'money') return Number(value);
  if (field.type === 'moment') return new Date(String(value)).toISOString();
  return typeof value === 'string' ? value.trim() : value;
}

/** Corps de la requête : un champ vide n'est pas envoyé, `segment.roles` devient un objet. */
export function toBody(fields: Field[], values: FormValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const field of fields) {
    const value = values[field.name];
    if (field.name.startsWith('$')) continue;
    if (isBlank(value) || (field.type === 'flag' && value === false && !field.required)) continue;
    const path = field.name.split('.');
    const last = path.pop()!;
    const target = path.reduce<Record<string, unknown>>(
      (parent, key) => (parent[key] ??= {}) as Record<string, unknown>,
      body,
    );
    target[last] = outgoing(field, value);
  }
  return body;
}

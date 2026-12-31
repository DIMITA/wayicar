import { type Action, type Column, type Field, type Filter, type Format, type Option } from './types';

export const col = (key: Column['key'], label: string, format: Format = 'text', labels?: Column['labels']): Column => ({
  key,
  label,
  format,
  ...(labels && { labels }),
});

export const codes = (text: string): Option[] => text.split(' ').map((value) => ({ value }));

type Extra = Partial<Field>;
export const reason = (min = 5, max = 1000, name = 'reason', label = 'Motif', extra: Extra = {}): Field => ({
  name, label, type: 'area', required: true, min, max, ...extra,
});
export const text = (name: string, label: string, extra: Extra = {}): Field => ({ name, label, type: 'text', ...extra });
export const area = (name: string, label: string, extra: Extra = {}): Field => ({ name, label, type: 'area', ...extra });
export const integer = (name: string, label: string, extra: Extra = {}): Field => ({ name, label, type: 'integer', ...extra });
export const money = (name: string, label: string, extra: Extra = {}): Field => ({ name, label, type: 'money', ...extra });
export const flag = (name: string, label: string, extra: Extra = {}): Field => ({ name, label, type: 'flag', ...extra });
export const pick = (name: string, label: string, values: string, extra: Extra = {}): Field => ({
  name, label, type: 'select', options: codes(values), ...extra,
});
export const several = (name: string, label: string, values: string, extra: Extra = {}): Field => ({
  name, label, type: 'multi', options: codes(values), ...extra,
});

const send = (method: Action['method']) => (label: string, route: string, extra: Partial<Action> = {}): Action => ({
  label, method, route, ...extra,
});
export const post = send('POST');
export const patch = send('PATCH');
export const put = send('PUT');
export const remove = send('DELETE');
export const file = send('GET');

export const status = (key: string, values: string) => [{ key, in: values.split(' ') }];

export const search = (name: string, label: string, placeholder?: string): Filter => ({ name, label, type: 'text', placeholder });
export const choice = (name: string, label: string, values: string): Filter => ({ name, label, type: 'select', options: codes(values) });
export const choices = (name: string, label: string, values: string): Filter => ({ name, label, type: 'multi', options: codes(values) });
export const PERIOD: Filter[] = [
  { name: 'from', label: 'Du', type: 'day' },
  { name: 'to', label: 'Au', type: 'day' },
];

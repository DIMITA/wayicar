import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import adminOnly from '@/config/admin-only.json' with { type: 'json' };
import { LABELS } from '@/config/labels';
import { SECTIONS } from '@/config/sections';
import { type Action, type Field, type Filter, type Section } from '@/config/types';
import { targetOf } from '@/lib/data';

interface Schema {
  $ref?: string;
  type?: string;
  enum?: string[];
  items?: Schema;
  properties?: Record<string, Schema>;
  allOf?: Schema[];
  required?: string[];
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
}
interface Operation {
  'x-roles'?: string[];
  parameters?: { name: string; in: string; required: boolean; schema: Schema }[];
  requestBody?: { content: Record<string, { schema: Schema }> };
}
const contract = JSON.parse(readFileSync(`${import.meta.dirname}/../openapi.json`, 'utf8')) as {
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, Schema> };
};

const resolve = (schema: Schema = {}): Schema => {
  if (schema.$ref) return resolve(contract.components.schemas[schema.$ref.split('/').pop()!]);
  return schema.allOf ? resolve(schema.allOf[0]) : schema;
};
const operation = (method: string, route: string) =>
  contract.paths[targetOf(route)]?.[method.toLowerCase()];
const isLink = (action: Action) => action.route.startsWith('#');

const actionsOf = (section: Section): Action[] =>
  [
    ...(section.create ?? []),
    ...(section.list.actions ?? []),
    ...(section.detail?.actions ?? []),
    ...(section.detail?.blocks ?? []).flatMap((block) =>
      block.kind === 'table' ? [...(block.actions ?? []), ...(block.create ?? [])] : [],
    ),
  ].filter((action) => !isLink(action));
const readsOf = (section: Section): string[] => [
  section.list.route,
  ...(section.stats ? [section.stats.route] : []),
  ...(section.detail ? [section.detail.route] : []),
  ...(section.detail?.blocks ?? []).flatMap((block) => (block.route ? [block.route] : [])),
];

const values = (schema: Schema): string[] | undefined =>
  schema.enum ?? resolve(schema.items ?? {}).enum;

/** Schéma d'un champ, `segment.roles` compris. */
const propertyOf = (schema: Schema, name: string): Schema | undefined =>
  name
    .split('.')
    .reduce<Schema | undefined>((parent, key) => {
      const property = parent && resolve(parent).properties?.[key];
      return property && resolve(property);
    }, schema);

function fieldProblems(field: Field, schema: Schema | undefined): string[] {
  if (!schema) return ['inconnu du contrat'];
  const problems: string[] = [];
  const allowed = values(schema);
  const refused = allowed && field.options?.filter(({ value }) => !allowed.includes(value));
  if (refused?.length) problems.push(`valeurs refusées : ${refused.map(({ value }) => value)}`);
  if (['text', 'area'].includes(field.type)) {
    if (schema.minLength && (field.min ?? 0) < schema.minLength && field.required) problems.push(`minimum ${schema.minLength}`);
    if (schema.maxLength && (field.max ?? Infinity) > schema.maxLength) problems.push(`maximum ${schema.maxLength}`);
  }
  if (['integer', 'money'].includes(field.type)) {
    if (schema.minimum !== undefined && (field.min ?? -Infinity) < schema.minimum) problems.push(`minimum ${schema.minimum}`);
    if (schema.maximum !== undefined && (field.max ?? Infinity) > schema.maximum) problems.push(`maximum ${schema.maximum}`);
  }
  return problems;
}

describe.each(SECTIONS.map((section) => [section.slug, section] as const))('%s', (_, section) => {
  it('lit des routes qui existent', () => {
    for (const route of readsOf(section)) {
      expect(operation('GET', route), route).toBeDefined();
    }
  });

  it('ouvre la fiche depuis une première colonne qui n’est pas déjà un lien', () => {
    if (!section.detail) return expect(section.list.detailId).toBeUndefined();
    expect(section.list.detailId).toBeDefined();
    expect(['user', 'vehicle', 'booking', 'dispute', 'contract', 'image', 'files', 'file']).not.toContain(section.list.columns[0]!.format);
  });

  it('filtre avec des paramètres du contrat', () => {
    const parameters = operation('GET', section.list.route)!.parameters ?? [];
    const check = (name: string, filter?: Filter) => {
      const parameter = parameters.find((candidate) => candidate.name === name && candidate.in === 'query');
      expect(parameter, `filtre ${name}`).toBeDefined();
      const allowed = values(resolve(parameter!.schema));
      for (const { value } of filter?.options ?? []) if (allowed) expect(allowed).toContain(value);
    };
    section.list.filters?.forEach((filter) => check(filter.name, filter));
    Object.keys(section.list.query ?? {}).forEach((name) => check(name));
  });

  it('envoie les champs attendus', () => {
    for (const action of actionsOf(section)) {
      const name = `${action.method} ${action.route}`;
      const target = operation(action.method, action.route);
      expect(target, name).toBeDefined();
      const fields = (action.fields ?? []).filter((field) => !field.name.startsWith('$'));
      if (action.method === 'GET') {
        const query = (target!.parameters ?? []).filter((parameter) => parameter.in === 'query');
        for (const field of fields) expect(query.map((parameter) => parameter.name), name).toContain(field.name);
        for (const parameter of query) if (parameter.required) expect(fields.map((field) => field.name), name).toContain(parameter.name);
        continue;
      }
      const schema = resolve(target!.requestBody?.content['application/json']?.schema);
      const sent = [...fields.map((field) => field.name), ...Object.keys(action.body ?? {}), ...Object.keys(action.bodyFrom ?? {})];
      for (const field of fields) expect([name, field.name, fieldProblems(field, propertyOf(schema, field.name))]).toEqual([name, field.name, []]);
      for (const key of sent) expect(propertyOf(schema, key), `${name} ${key}`).toBeDefined();
      const optional = action.method === 'PATCH' ? [] : (schema.required ?? []);
      for (const required of optional) {
        expect(sent, `${name} attend ${required}`).toContain(required);
        const field = fields.find((candidate) => candidate.name === required);
        if (field) expect([name, required, field.required]).toEqual([name, required, true]);
      }
    }
  });
});

/** Écritures sans écran : outils de développement, ou écran propre testé à part. */
const ELSEWHERE = [/simulate-/, /^\/admin\/settings/, /^\/admin\/reports/];

describe('couverture du back-office (MFC-13)', () => {
  it('chaque écriture de l’administration a un bouton', () => {
    const offered = new Set(
      SECTIONS.flatMap(actionsOf).map((action) => `${action.method} ${targetOf(action.route)}`),
    );
    const missing = Object.entries(contract.paths)
      .filter(([path]) => path.startsWith('/admin') && !ELSEWHERE.some((pattern) => pattern.test(path)))
      .flatMap(([path, methods]) => Object.keys(methods).map((method) => `${method.toUpperCase()} ${path}`))
      .filter((name) => !name.startsWith('GET') && !offered.has(name));
    expect(missing).toEqual([]);
  });

  it('les droits suivent le contrat de l’API (`pnpm contract`)', () => {
    const expected = Object.entries(contract.paths)
      .filter(([path]) => path.startsWith('/admin'))
      .flatMap(([path, methods]) =>
        Object.entries(methods)
          .filter(([, { 'x-roles': roles }]) => roles && !roles.includes('SUPPORT'))
          .map(([method]) => `${method.toUpperCase()} ${path}`),
      )
      .sort();
    expect(adminOnly).toEqual(expected);
  });

  it('chaque code de l’administration a un libellé français', () => {
    const codes = new Set<string>();
    const visit = (schema: Schema, depth = 0) => {
      const target = resolve(schema);
      target.enum?.forEach((value) => codes.add(String(value)));
      if (depth > 5) return;
      if (target.items) visit(target.items, depth + 1);
      Object.values(target.properties ?? {}).forEach((property) => visit(property, depth + 1));
    };
    for (const [path, methods] of Object.entries(contract.paths)) {
      if (!path.startsWith('/admin')) continue;
      for (const { parameters = [], requestBody } of Object.values(methods)) {
        parameters.forEach((parameter) => visit(parameter.schema));
        if (requestBody) visit(requestBody.content['application/json']?.schema ?? {});
      }
    }
    expect([...codes].filter((code) => !(code in LABELS))).toEqual([]);
  });
});

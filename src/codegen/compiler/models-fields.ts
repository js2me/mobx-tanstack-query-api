import { ts } from 'ts-morph';
import type { AnyObject } from 'yummies/types';

const annotations = {
  format: 'format',
  minimum: 'min',
  multipleOf: 'multipleOf',
  exclusiveMinimum: 'exclusiveMin',
  maximum: 'max',
  minLength: 'minLength',
  maxLength: 'maxLength',
  exclusiveMaximum: 'exclusiveMax',
  maxItems: 'maxItems',
  minItems: 'minItems',
  uniqueItems: 'uniqueItems',
  default: 'default',
  pattern: 'pattern',
  example: 'example',
};

export function fieldComment(schema: AnyObject) {
  const lines = [
    schema.title,
    typeof schema.description === 'string'
      ? schema.description.replace(/\n$/, '')
      : schema.description,
    schema.deprecated && '@deprecated',
  ].filter(Boolean);
  for (const [key, tag] of Object.entries(annotations)) {
    const value =
      key === 'format' && schema.type === 'file' && !schema.in
        ? 'binary'
        : schema[key];
    if (value === undefined) continue;
    const text =
      key === 'example' || key === 'default'
        ? typeof value === 'string'
          ? `"${value}"`
          : JSON.stringify(value)
        : String(value);
    lines.push(`@${tag} ${text}`);
  }

  const comment = lines.join('\n').replaceAll('*/', '*\\/');
  if (!comment) return '';
  return comment.includes('\n')
    ? `/**\n * ${comment.replaceAll('\n', '\n * ')}\n */\n`
    : `/** ${comment} */\n`;
}

export const propertyName = (key: string) =>
  /^[$_a-zA-Z]+$/.test(key) ? key : JSON.stringify(key);

export function compareNames(a: { name: string }, b: { name: string }) {
  return a.name < b.name ? -1 : Number(a.name > b.name);
}

type RuntimeEnum = ts.EnumDeclaration | ts.ObjectLiteralExpression;

export function enumFields(schema: AnyObject, declaration?: RuntimeEnum) {
  if (declaration) {
    const entries = ts.isEnumDeclaration(declaration)
      ? declaration.members
      : declaration.properties;
    return entries.flatMap((entry) => {
      if (
        !(ts.isEnumMember(entry) || ts.isPropertyAssignment(entry)) ||
        !entry.initializer
      )
        return [];
      return [
        { key: entry.name.getText(), value: entry.initializer.getText() },
      ];
    });
  }

  // An endpoint-local declaration may originate from an inline literal union,
  // for which the standalone program emits no runtime object.
  const labels =
    schema['x-enumNames'] ??
    schema['x-enum-varnames'] ??
    schema['x-enumnames'] ??
    schema.xEnumNames;
  const used = new Set<string>();
  return (schema.enum as unknown[]).flatMap((value, index) => {
    if (typeof value !== 'string' && typeof value !== 'number') return [];
    const raw = String(labels?.[index] ?? value);
    const name = /^[A-Z_][A-Z_0-9]*$/.test(raw)
      ? raw
      : raw
          .split(/[^a-z0-9]+/i)
          .map((piece) => piece.slice(0, 1).toUpperCase() + piece.slice(1))
          .join('');
    const base = /^[a-z_]/i.test(name) ? name : `Value${name}`;
    let key = base;
    for (let i = 1; used.has(key); i++) key = base + i;
    used.add(key);
    return [{ key, value: JSON.stringify(value) }];
  });
}

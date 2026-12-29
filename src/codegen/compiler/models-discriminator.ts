import { ts } from 'ts-morph';
import type { AnyObject } from 'yummies/types';
import type { ModelType } from '../types/compiler.js';
import { propertyName } from './models-fields.js';
import { members } from './models-program.js';

interface MappingOptions {
  schema: AnyObject;
  key: string;
  model: ModelType;
  node?: ts.TypeNode;
  formatName(name: string): string;
  createModel(
    name: string,
    schema: AnyObject,
    hint?: string,
    node?: ts.TypeNode,
  ): ModelType;
  resolveType(schema: AnyObject): string;
}

// A named object with a discriminator used to expose its base shape and a
// generic tag mapping as public declarations. Preserve those exports while
// using the compiler's actual component references and scalar projections.
export function withDiscriminator({
  schema,
  key,
  model,
  node,
  formatName,
  createModel,
  resolveType,
}: MappingOptions): ModelType[] {
  const { discriminator, oneOf, anyOf, ...base } = schema;
  const variants = oneOf ?? anyOf;
  if (
    !discriminator?.mapping ||
    !variants?.length ||
    !node ||
    !(ts.isIntersectionTypeNode(node) || ts.isUnionTypeNode(node))
  )
    return [model];
  const { propertyName: tag, mapping } = discriminator;
  const refs = new Set(variants.map((entry: AnyObject) => entry.$ref));
  const mapped = Object.entries<string>(mapping).filter(([, ref]) =>
    refs.has(ref),
  );
  if (
    !mapped.length ||
    new Set(mapped.map(([, ref]) => ref)).size !== refs.size
  )
    return [model];

  const result: ModelType[] = [];
  let helper: string | undefined;
  if (base.type === 'object') {
    const baseName = `Base_${key}`;
    helper = formatName(`${baseName}_${tag}_Mapping`);
    const body =
      base.properties && ts.isIntersectionTypeNode(node)
        ? node.types.findLast((part) => members(part))
        : undefined;
    const content = `{\n${propertyName(tag)}: Key;\n} & Type`;
    const mapper = {
      typeIdentifier: 'type',
      name: helper,
      rawContent: content,
      content,
      description: '',
      genericArgs: [{ name: 'Key' }, { name: 'Type' }],
    };
    result.push(
      createModel(formatName(baseName), base, undefined, body),
      mapper,
    );
  }
  const union = mapped
    .map(([value, $ref]) => {
      const literal = JSON.stringify(value);
      const name = resolveType({ $ref });
      return helper
        ? `${helper}<${literal}, ${name}>`
        : `({\n${propertyName(tag)}: ${literal};\n} & ${name})`;
    })
    .join(' | ');
  const content = helper ? `${result[0].name} & (${union})` : union;
  result.push({ ...model, content, rawContent: content });
  return result;
}

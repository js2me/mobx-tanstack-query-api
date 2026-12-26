import { camelCase } from 'es-toolkit/compat';
import type { ProgramView } from 'swagger-typescript-api';
import { ts } from 'ts-morph';
import type { AnyObject } from 'yummies/types';
import type { ModelType } from '../types/compiler.js';
import type {
  CodegenDataUtils,
  GenerateQueryApiParamsWithInput,
} from '../types/index.js';
import { withDiscriminator } from './models-discriminator.js';
import {
  compareNames,
  enumFields,
  fieldComment,
  propertyName,
} from './models-fields.js';
import { fields, members, modelProgram, pointerKey } from './models-program.js';
import { scalarRenderer } from './models-scalars.js';
import { decodePointer, dereference, mediaSchema } from './routes-common.js';

interface ModelOptions {
  program: ProgramView;
  schema: AnyObject;
  params: GenerateQueryApiParamsWithInput;
  utils: CodegenDataUtils;
}

const nonModels = new Set([
  'parameters',
  'securitySchemes',
  'requestBodies',
  'headers',
  'callbacks',
  'links',
  'examples',
  'pathItems',
]);

const group = (type: string) =>
  type.includes(' | ') || type.includes(' & ') ? `(${type})` : type;

function isComposite(source: AnyObject) {
  return Boolean(source.oneOf || source.anyOf || source.allOf);
}

function isValidationOnly(branch: AnyObject) {
  return (
    !branch.type &&
    !branch.properties &&
    !branch.$ref &&
    branch.required &&
    !branch.enum
  );
}

function nullable(schema: AnyObject, type: string) {
  return (schema.nullable || schema['x-nullable']) &&
    type !== 'null' &&
    !type.endsWith(' | null')
    ? `${type} | null`
    : type;
}

function collectShared(
  { schema, params, utils }: ModelOptions,
  { models, enums }: ReturnType<typeof modelProgram>,
) {
  const components = schema.components ?? {};
  const shared = new Map<string, { name: string; value: AnyObject }>();
  const names = new Set<string>();
  const sections = new Map<string, string>();

  for (const [section, entries] of Object.entries<AnyObject>(components)) {
    if (nonModels.has(section) || !entries || typeof entries !== 'object')
      continue;
    for (const [key, value] of Object.entries<AnyObject>(entries)) {
      const path = `/components/${pointerKey(section)}/${pointerKey(key)}`;
      // The same reusable model may occur under responses and a custom section.
      const name =
        sections.get(key) ??
        models.get(path)?.name ??
        utils.formatModelName(key);
      sections.set(key, name);
      names.add(name);
      shared.set(path, { name, value });
    }
  }

  // A plugin may choose runtime exports for an otherwise inline enum.
  // Such names must be available to both endpoints and nested model fields.
  if (params.compilerPlugins?.some((plugin) => plugin.selectEnumStyle)) {
    for (const [path, model] of models) {
      if (shared.has(path) || !model.enumStyle || !enums.has(model.name))
        continue;
      const value = model.schema as AnyObject;
      if (!value?.enum) continue;
      names.add(model.name);
      shared.set(path, { name: model.name, value });
    }
  }

  return { shared, names };
}

function applyRequired(branch: AnyObject, required: string[]) {
  if (!required.length || !branch.properties || branch.required) return branch;
  return {
    ...branch,
    required: required.filter((key) => Object.hasOwn(branch.properties, key)),
  };
}

function descriptionOf(schema: AnyObject) {
  if (schema.enum?.length === 1 && schema.enum[0] === null) return '';
  const parts = schema.oneOf ?? schema.anyOf ?? schema.allOf ?? [];
  return (
    schema.description ??
    parts.find((part: AnyObject) => part?.description)?.description ??
    ''
  );
}

function groupUnion(text: string) {
  if (!text.includes(' | ')) return text;
  // Separators inside object fields or bounded generic types do not
  // influence the intersection containing this expression.
  const statement = ts.createSourceFile(
    'type.ts',
    `type Expression=${text};`,
    ts.ScriptTarget.Latest,
  ).statements[0];
  return ts.isTypeAliasDeclaration(statement) &&
    ts.isUnionTypeNode(statement.type)
    ? `(${text})`
    : text;
}

// The 3.0 adapter historically exposed unbounded strings with a negated
// list as any. Keep finite unions and all compiler projections intact.
function isLegacyExcludedString(source: AnyObject) {
  return (
    source.type === 'string' &&
    !source.enum &&
    source.const === undefined &&
    !isComposite(source) &&
    source.not?.enum?.length &&
    Object.keys(source.not).length === 1
  );
}

function requiredField(
  source: AnyObject,
  key: string,
  property: AnyObject,
  signature?: ts.PropertySignature,
) {
  if (!Object.hasOwn(source.properties ?? {}, key) && signature)
    return !signature.questionToken;
  return (
    property.required === true ||
    property['x-omitempty'] === false ||
    (Array.isArray(source.required) && source.required.includes(key))
  );
}

function isInterface(source: AnyObject, node?: ts.TypeNode) {
  if (source.not || isComposite(source)) return false;
  return node
    ? members(node)
    : source.properties && !(source.nullable || source['x-nullable']);
}

function dictionaryType(source: AnyObject, value: string) {
  const keys = source.propertyNames?.enum;
  if (
    !Array.isArray(keys) ||
    !keys.length ||
    !keys.every((k) => typeof k === 'string')
  )
    return `Record<string, ${value}>`;
  const keyType = keys.map((k) => JSON.stringify(k)).join(' | ');
  return `Partial<Record<${keyType}, ${value}>>`;
}

function isRuntimeEnum(source: AnyObject) {
  return (
    source.enum?.length &&
    !source.nullable &&
    !source['x-nullable'] &&
    source.enum.every(
      (value: unknown) =>
        typeof value === 'string' || typeof value === 'number',
    )
  );
}

// Inline allOf components can be flattened in the compiler output. Identify
// the authored object by its fields instead of assuming positional alignment.
function objectPart(source: AnyObject, node?: ts.IntersectionTypeNode) {
  if (!source.properties || !node) return;
  const keys = Object.keys(source.properties);
  return node.types.findLast((child) => {
    const indexed = fields(child);
    return indexed.size > 0 && keys.every((key) => indexed.has(key));
  });
}

export function createModels(input: ModelOptions) {
  const { program, schema, params, utils } = input;
  const index = modelProgram(program);
  const { models, pointers, aliases, enums } = index;
  const { shared, names } = collectShared(input, index);
  const options = params.otherCodegenParams;
  const scalar = scalarRenderer(options?.primitiveTypeConstructs);
  const projectsSchemas = params.compilerPlugins?.some(
    (plugin) => plugin.mapSchema,
  );

  const legacyNegation =
    schema.openapi?.startsWith('3.0.') &&
    !params.compilerPlugins?.some(
      (plugin) => plugin.mapSchema || plugin.mapScalar,
    ) &&
    !options?.primitiveTypeConstructs;

  function objectFields(source: AnyObject, node?: ts.TypeNode) {
    const emitted = fields(node);
    const properties: AnyObject = source.properties ?? {};
    const parameters = Object.values<AnyObject>(properties).some(
      (prop) => prop?.in,
    );
    if (parameters) {
      // Endpoint hooks may keep headers explicitly excluded by OpenAPI.
      for (const [key, signature] of emitted) {
        if (properties[camelCase(key)]?.in === 'path')
          emitted.set(camelCase(key), signature);
      }
    }
    const keys =
      members(node) &&
      !parameters &&
      (source.properties || !source.additionalProperties)
        ? [...emitted.keys()]
        : Object.keys(properties);
    const entries = keys.map((key) => {
      const property = properties[key] ?? {};
      const signature = emitted.get(key);
      const isRequired = requiredField(source, key, property, signature);
      const readonly =
        property.readOnly && options?.addReadonly !== false ? 'readonly ' : '';
      const value = render(property, signature?.type);
      const meta = property.$ref
        ? {
            description: descriptionOf(dereference(schema, property)),
            ...property,
          }
        : property;
      const name = propertyName(key);
      const field = `${fieldComment(meta)}${readonly}${name}${isRequired ? '' : '?'}: ${value};`;
      return {
        ...property,
        name,
        field,
        value,
        isRequired,
        isNullable: !!(property.nullable || property['x-nullable']),
      };
    });
    if (options?.sortTypes !== false) entries.sort(compareNames);
    const additional = source.additionalProperties;
    const index = members(node)?.members.find(ts.isIndexSignatureDeclaration);
    const dictionary =
      additional && typeof additional === 'object'
        ? render(additional, index?.type)
        : 'any';
    const body = entries.map((item) => item.field);
    if (
      (!node && additional) ||
      (index && index.type?.kind !== ts.SyntaxKind.NeverKeyword)
    )
      body.push(`[key: string]: ${dictionary};`);
    const content = body.join('\n');
    const type = entries.length
      ? `{\n${content}\n}`
      : additional
        ? dictionaryType(source, dictionary)
        : scalar({ ...source, type: 'object' });
    return { entries, content, type };
  }

  const expanding = new Set<string>();
  function reference(source: AnyObject, node: ts.TypeReferenceNode): string {
    const name = node.typeName.getText();
    if (names.has(name)) return name;
    const helper = aliases.get(name);
    if (!helper || expanding.has(name)) return scalar(source, node.getText());
    expanding.add(name);
    const value = render(source, helper);
    expanding.delete(name);
    return value;
  }

  function compositeType(
    source: AnyObject,
    node: ts.UnionTypeNode | ts.IntersectionTypeNode,
  ): string {
    // The compiler can flatten nested intersections or add exclusive
    // membership checks. Preserve the original SDK's structural alternatives.
    if (!source.discriminator && isComposite(source)) {
      if (ts.isIntersectionTypeNode(node)) return composition(source, node);
      if (source.nullable) {
        const first = node.types[0];
        const inner = ts.isParenthesizedTypeNode(first) ? first.type : first;
        return composition(
          source,
          ts.isIntersectionTypeNode(inner) ? inner : undefined,
        );
      }
    }
    const union = ts.isUnionTypeNode(node);
    const variants = union ? (source.anyOf ?? source.oneOf) : source.allOf;
    return node.types
      .map((item, i) => {
        const text = render(
          source.discriminator ? {} : (variants?.[i] ?? source),
          item,
        );
        return !union && text.includes(' | ') ? group(text) : text;
      })
      .join(union ? ' | ' : ' & ');
  }

  function compiledType(source: AnyObject, node: ts.TypeNode): string {
    if (members(node)) return objectFields(source, node).type;
    if (ts.isParenthesizedTypeNode(node)) return render(source, node.type);
    if (ts.isArrayTypeNode(node))
      return `${group(render(source.items, node.elementType))}[]`;
    if (ts.isTupleTypeNode(node) && source.items && !source.prefixItems) {
      // Request bodies with minItems can be emitted as [T, ...T[]].
      const item = node.elements[0];
      return `${group(render(source.items, item && ts.isOptionalTypeNode(item) ? item.type : item))}[]`;
    }
    if (ts.isUnionTypeNode(node) || ts.isIntersectionTypeNode(node))
      return compositeType(source, node);
    if (ts.isTypeReferenceNode(node)) {
      return reference(source, node);
    }
    if (node.kind === ts.SyntaxKind.NeverKeyword) return 'never';
    if (node.kind === ts.SyntaxKind.UnknownKeyword && !source.type)
      return 'any';
    return scalar(source, node.getText());
  }

  function requiredReference(
    part: string,
    branch: AnyObject,
    required: string[],
  ) {
    if (!required.length || !branch.$ref) return part;
    const target = dereference(schema, branch);
    const keys = required.filter((key: string) =>
      Object.hasOwn(target.properties ?? {}, key),
    );
    return keys.length
      ? `UtilRequiredKeys<${part}, ${keys.map((key: string) => JSON.stringify(key)).join(' | ')}>`
      : part;
  }

  function composition(
    source: AnyObject,
    node?: ts.IntersectionTypeNode,
  ): string {
    const branches: AnyObject[] = source.oneOf ?? source.anyOf ?? source.allOf;
    const intersection = branches === source.allOf;
    const required = Array.isArray(source.required) ? source.required : [];
    const parts: string[] = [];
    for (const branch of branches) {
      if (isValidationOnly(branch)) continue;
      const variant = applyRequired(branch, required);
      const field =
        intersection && !isComposite(variant)
          ? objectPart(variant, node)
          : undefined;
      const part = requiredReference(
        render(variant, field),
        branch,
        intersection ? required : [],
      );
      if (part !== 'any') parts.push(part);
    }
    return joinParts(source, [...new Set(parts)], intersection, node);
  }
  function joinParts(
    source: AnyObject,
    parts: string[],
    intersection: boolean,
    node?: ts.IntersectionTypeNode,
  ) {
    const combined =
      intersection && parts.length > 1
        ? parts.map(groupUnion).join(' & ')
        : parts.join(' | ');
    const choice = nullable(source, combined || 'any');
    if (!source.properties) return choice;
    const object = nullable(
      source,
      objectFields(source, objectPart(source, node)).type,
    );
    return combined ? `${group(choice)} & ${groupUnion(object)}` : object;
  }

  // Parameters composed by the endpoint template and non-schema components
  // have no standalone model. Resolve them against the same component names.
  function inlineType(source: AnyObject): string {
    if (source.enum?.length)
      return source.enum.map((v: unknown) => JSON.stringify(v)).join(' | ');
    if (source.const !== undefined) return JSON.stringify(source.const);
    if (Array.isArray(source.type))
      return source.type
        .map((type: string) => render({ ...source, type }))
        .join(' | ');
    if (source.items || source.type === 'array')
      return `${group(render(source.items))}[]`;
    if (isComposite(source)) return composition(source);
    if (source.not && !source.properties) return 'any';
    if (source.properties || source.additionalProperties)
      return objectFields(source).type;
    return scalar(source);
  }

  function renderReference(source: AnyObject, node?: ts.TypeNode): string {
    // A schema plugin can replace a single use of a shared reference
    // without changing the referenced declaration itself.
    if (node && projectsSchemas) return compiledType(source, node);
    const pointer = source.$ref
      .slice(1)
      .replace(/^\/definitions\//, '/components/schemas/');
    const component = shared.get(pointer);
    if (component) return nullable(source, component.name);
    const target = dereference(schema, source);
    if (target !== source && !target.$ref)
      return render(mediaSchema(target, pointer).schema ?? target, node);
    if (!node)
      return utils.formatModelName(decodePointer(pointer.split('/').at(-1)));
    return compiledType(source, node);
  }

  function render(value: unknown, node?: ts.TypeNode): string {
    if (value === false) return 'never';
    if (node && ts.isLiteralTypeNode(node)) return node.getText();
    const source: AnyObject = value && typeof value === 'object' ? value : {};
    if (
      legacyNegation &&
      isLegacyExcludedString(source) &&
      (!node || node.kind === ts.SyntaxKind.StringKeyword)
    )
      return 'any';
    if (source.$ref?.startsWith('#/')) return renderReference(source, node);
    if (node) return compiledType(source, node);
    const rendered = inlineType(source);
    return isComposite(source) ? rendered : nullable(source, rendered);
  }

  function resolveType(value: unknown, hint?: string) {
    return render(value, hint ? pointers.get(hint) : undefined);
  }

  function createModel(
    name: string,
    value: unknown,
    hint?: string,
    node = hint ? pointers.get(hint) : undefined,
  ): ModelType {
    const source: AnyObject = value && typeof value === 'object' ? value : {};
    const description = descriptionOf(source);
    const declaration = hint ? models.get(hint) : undefined;
    const style =
      declaration?.name === name && node && !enums.has(name)
        ? 'union'
        : (declaration?.name === name && declaration.enumStyle) ||
          params.enumStyle ||
          'enum';
    if (style !== 'union' && isRuntimeEnum(source)) {
      const rawContent = enumFields(source, enums.get(name));
      const typeIdentifier = style === 'const-enum' ? 'const enum' : style;
      const content = rawContent
        .map(({ key, value }) => `${key} = ${value}`)
        .join(',\n');
      return {
        name,
        description,
        typeIdentifier,
        content,
        rawContent,
        $content: rawContent,
      };
    }
    if (isInterface(source, node)) {
      const { entries, content } = objectFields(source, node);
      if (entries.length) {
        const model = {
          name,
          description,
          typeIdentifier: 'interface',
          content,
          rawContent: entries,
          $content: entries,
          allFieldsAreOptional: entries.every((entry) => !entry.isRequired),
        };
        return model;
      }
    }
    const content =
      source.enum && enums.has(name)
        ? nullable(source, inlineType(source))
        : render(value, node);
    return {
      name,
      description,
      typeIdentifier: 'type',
      content,
      rawContent: content,
    };
  }

  const generated = new Map<string, ModelType>();
  for (const [path, { name, value }] of shared) {
    if (generated.has(name)) continue;
    const media = mediaSchema(value, path);
    const model = createModel(
      name,
      media.schema ?? value,
      media.schema ? media.hint : path,
    );
    if (value?.content)
      model.description = media.schema
        ? value.description || model.description
        : '';
    // v13 distinguished named dictionary aliases from nullable object fields.
    if (
      value?.nullable &&
      value.additionalProperties &&
      !Object.keys(value.properties ?? {}).length &&
      model.content.startsWith('Record<') &&
      model.content.endsWith(' | null')
    ) {
      model.rawContent = model.content = model.content.slice(0, -7);
    }
    const declarations = withDiscriminator({
      schema: value ?? {},
      key: decodePointer(path.slice(path.lastIndexOf('/') + 1)),
      model,
      node: pointers.get(path),
      formatName: utils.formatModelName,
      resolveType,
      createModel,
    });
    for (const declaration of declarations)
      generated.set(declaration.name, declaration);
  }
  const modelTypes = Array.from(generated.values());
  if (options?.sortTypes !== false) modelTypes.sort(compareNames);
  return { modelTypes, resolveType, createModel };
}

import { camelCase, upperFirst } from 'es-toolkit/compat';
import type { OperationContract } from 'swagger-typescript-api';
import type { AnyObject } from 'yummies/types';
import type { CodegenDataUtils } from '../types/codegen-data-utils.js';
import type { Hooks, ModelType } from '../types/compiler.js';
import type { GenerateQueryApiParamsWithInput } from '../types/generate-query-api-params.js';

export interface RoutesOptions {
  operations: readonly OperationContract[];
  schema: AnyObject;
  external?: ReadonlyMap<string, string>;
  params: GenerateQueryApiParamsWithInput;
  utils: CodegenDataUtils;
  hooks: Hooks;
  modelTypes: ModelType[];
  resolveType(schema: unknown, hint?: string): string;
  createModel(name: string, schema: unknown, hint?: string): ModelType;
}

const suffixes = {
  requestBody: ['Payload', 'Body', 'Input'],
  requestParams: ['Params'],
  responseBody: ['Data', 'Result', 'Output'],
  responseError: [
    'Error',
    'Fail',
    'Fails',
    'ErrorData',
    'HttpError',
    'BadResponse',
  ],
};

export function modelExtractor({
  modelTypes,
  utils,
  createModel,
  params,
  schema: document,
}: RoutesOptions) {
  const names = new Set(modelTypes.map((model) => model.name));
  const payloads = new Set<string>();
  function availableName(base: string, variants: string[], candidate?: string) {
    if (candidate) {
      const formatted = utils.formatModelName(candidate);
      if (!names.has(formatted)) return formatted;
    }
    for (const suffix of variants) {
      const option = utils.formatModelName(base + suffix);
      if (!names.has(option)) return option;
    }
    for (let index = 1; index <= names.size + 1; index++) {
      const option = utils.formatModelName(base + (variants[0] ?? '') + index);
      if (!names.has(option)) return option;
    }
    throw new Error(`Unable to allocate a unique model name for ${base}.`);
  }
  const options: AnyObject = params.otherCodegenParams?.extractingOptions ?? {};
  return (
    usage: string,
    role: keyof typeof suffixes,
    schema: AnyObject,
    hint?: string,
  ) => {
    const base = upperFirst(camelCase(usage));
    const variants: string[] = options[`${role}Suffix`] ?? suffixes[role];
    const candidate = options[`${role}NameResolver`]?.(base, [...names]);
    const preferred = candidate ?? base + variants[0];
    // Historically the payload was public under this exact component key.
    // Keep that declaration for inline bodies. Parameter and response
    // aliases must never take the name of an existing component.
    const reusePayload =
      role === 'requestBody' &&
      Object.hasOwn(document.components?.schemas ?? {}, preferred) &&
      !payloads.has(preferred);
    const name = reusePayload
      ? utils.formatModelName(preferred)
      : availableName(base, variants, candidate);
    names.add(name);
    const model = createModel(name, schema, hint);
    if (role === 'requestBody') payloads.add(preferred);
    const replace = reusePayload
      ? modelTypes.findIndex((m) => m.name === name)
      : -1;
    if (replace < 0) modelTypes.push(model);
    else modelTypes[replace] = model;
    return {
      $ref: `#/components/schemas/${name}`,
      typeName: name,
      rawTypeData: schema,
      typeData: model,
    };
  };
}

export interface RouteContext extends RoutesOptions {
  operation: OperationContract;
  raw: AnyObject;
  extract: ReturnType<typeof modelExtractor>;
}

export function decodePointer(part: string) {
  return part.replaceAll('~1', '/').replaceAll('~0', '~');
}

export function dereference(schema: AnyObject, value: AnyObject) {
  const seen = new Set<string>();
  let current = value;
  while (
    typeof current?.$ref === 'string' &&
    current.$ref.startsWith('#/') &&
    !seen.has(current.$ref)
  ) {
    seen.add(current.$ref);
    const next = current.$ref
      .slice(2)
      .split('/')
      .reduce((item: AnyObject, part: string) => {
        const key = decodePointer(part);
        return item != null && Object.hasOwn(item, key) ? item[key] : undefined;
      }, schema);
    if (!next) break;
    current = next;
  }
  return current;
}

export function contentKind(types: string[]) {
  if (types.includes('application/vnd.api+json')) return 'JSON_API';
  if (
    types.some((t) => t.startsWith('application/json') || t.endsWith('+json'))
  )
    return 'JSON';
  if (types.includes('application/x-www-form-urlencoded')) return 'URL_ENCODED';
  if (types.includes('multipart/form-data')) return 'FORM_DATA';
  if (types.some((t) => t.startsWith('image/'))) return 'IMAGE';
  if (types.some((t) => t.startsWith('text/'))) return 'TEXT';
  return 'OTHER';
}

// Keep the pointer to the original media schema. STA's published parameter
// and response type expressions use a private Contracts namespace.
export function mediaSchema(value: AnyObject, pointer: string) {
  const media = Object.keys(value?.content ?? {}).find(
    (t) => value.content[t]?.schema != null,
  );
  if (!media) return { schema: value?.schema, hint: `${pointer}/schema` };
  const key = media.replaceAll('~', '~0').replaceAll('/', '~1');
  return {
    schema: value.content[media].schema,
    hint: `${pointer}/content/${key}/schema`,
  };
}

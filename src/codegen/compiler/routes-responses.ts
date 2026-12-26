import type { AnyObject } from 'yummies/types';
import {
  contentKind,
  decodePointer,
  dereference,
  mediaSchema,
  type RouteContext,
} from './routes-common.js';

function binaryMime(type: string) {
  return /^(?:(image|audio|video|model|font)\/|application\/(octet-stream|pdf|zip|gzip|x-(?:zip|gzip|tar|rar|7z|bzip|binary)|msword|vnd\.(?:openxmlformats-|ms-|oasis\.opendocument|rar)))/i.test(
    type,
  );
}

function links(schema: AnyObject, value: AnyObject, status: string | number) {
  return Object.keys(value?.links ?? {}).flatMap((name) => {
    const { operationId, operationRef, parameters } = dereference(
      schema,
      value.links[name],
    );
    if (!operationId && !operationRef) return [];
    return [{ status, name, operationId, operationRef, parameters }];
  });
}

// External response fragments outside components.responses are shared
// declarations in their own right. Preserve their public names in status maps.
function usesNamedResponse(
  ref: string | undefined,
  schema: AnyObject,
  external?: ReadonlyMap<string, string>,
) {
  if (!ref) return false;
  const name = decodePointer(ref.slice(ref.lastIndexOf('/') + 1));
  const source = external?.get(name);
  return (
    ref.startsWith('#/components/schemas/') ||
    Object.hasOwn(schema.components?.schemas ?? {}, name) ||
    (!!source && !source.includes('#/components/responses/'))
  );
}

export function readResponses({
  schema,
  external,
  raw,
  operation,
  params,
  utils,
  resolveType,
}: RouteContext) {
  const config = params.otherCodegenParams;
  const [start, end] = config?.successResponseStatusRange ?? [200, 299];
  const entries = operation.responses.map((response) => {
    const key = response.status;
    const status = Number.isNaN(+key) ? key : +key;
    const original = raw.responses[key] ?? {};
    const value = dereference(schema, original);
    const info = mediaSchema(
      value,
      original.$ref?.slice(1) ?? `${operation.source.pointer}/responses/${key}`,
    );
    const contentTypes = Object.keys(original.content ?? {});
    // The standalone Fetch transport wraps server events in an AsyncIterable.
    // Our endpoint describes the event data without that transport helper.
    const hint = contentTypes.includes('text/event-stream')
      ? undefined
      : info.hint;
    let type =
      info.schema == null
        ? original.$ref
          ? 'any'
          : (config?.defaultResponseType ?? 'void')
        : resolveType(info.schema, hint);
    if (usesNamedResponse(original.$ref, schema, external))
      type = resolveType(original);
    // Preserve the array expression used verbatim in response JSDoc.
    if (
      info.schema?.type === 'array' &&
      type.endsWith('[]') &&
      !type.startsWith('(')
    ) {
      type = `(${type.slice(0, -2)})[]`;
    }
    return {
      schema: original.$ref ? undefined : info.schema,
      hint,
      response: {
        ...original,
        type,
        status,
        contentTypes,
        contentKind: contentKind(contentTypes),
        description: utils.formatDescription(original.description, true),
        links: links(schema, original, status),
        isSuccess:
          (+key >= start && +key <= end) ||
          key.toLowerCase() === '2xx' ||
          (key === 'default' && !!config?.defaultResponseAsSuccess),
      },
    };
  });
  raw.responsesTypes = entries.map((e) => e.response);
  raw.links = entries.flatMap((e) => e.response.links);
  return entries;
}

export function buildResponses(
  context: RouteContext,
  usage: string,
  entries: ReturnType<typeof readResponses>,
) {
  const { params, raw, extract, resolveType } = context;
  const config = params.otherCodegenParams;
  const success = entries.find((e) => e.response.isSuccess);
  const errors = entries.filter(
    (e) => !e.response.isSuccess && e.response.type !== 'any',
  );
  const contentTypes = [
    ...new Set<string>(
      [
        ...raw.produces,
        raw['x-accepts'],
        ...entries.flatMap((e) => e.response.contentTypes),
      ].filter(Boolean),
    ),
  ];
  const produced = raw.produces.length
    ? raw.produces
    : success?.response.contentTypes;
  const isBinary = !!produced?.length && produced.every(binaryMime);
  const fullTypes =
    entries
      .map(({ response }) => {
        const { type, status, description, headers } = response;
        const fields = Object.keys(headers ?? {}).map((key) => {
          const header = headers[key];
          return `${JSON.stringify(key)}: ${resolveType(header.schema ?? header)}`;
        });
        return `{data: ${type}, status: ${status}, statusCode: ${status}, statusText: ${JSON.stringify(description)}, headers: {${fields.join(', ')}}, config: {}}`;
      })
      .join(' | ') || 'any';
  let type = isBinary ? 'Blob' : (success?.response.type ?? 'any');
  let errorType =
    [...new Set(errors.map((e) => e.response.type))].join(' | ') || 'any';
  let errorSchemas: AnyObject[] = errors.map((e) => e.response);
  if (
    success &&
    config?.extractResponseBody !== false &&
    (!success.response.$ref || success.response.type === 'any' || isBinary)
  ) {
    const binaryAlias = isBinary && (!success.schema || success.schema.$ref);
    const value = binaryAlias
      ? { type: 'string', format: 'byte' }
      : (success.schema ?? {});
    const model = extract(
      usage,
      'responseBody',
      value,
      binaryAlias ? undefined : success.hint,
    );
    type = binaryAlias ? 'Blob' : model.typeName;
    Object.assign(success.response, model, { type });
  }
  const oneOf = errors.map((e) => e.schema).filter(Boolean);
  if (oneOf.length && config?.extractResponseError !== false) {
    const description = oneOf
      .map((s) => s.description)
      .filter(Boolean)
      .join('\n');
    const model = extract(usage, 'responseError', { oneOf, description });
    // Each status may have an independent compiler override. Combine the
    // resolved types instead of losing those choices in an anonymous oneOf.
    const types = errors.filter((e) => e.schema).map((e) => e.response.type);
    model.typeData.content = [...new Set(types)].join(' | ');
    model.typeData.rawContent = model.typeData.content;
    errorType = model.typeName;
    errorSchemas = [model];
  }
  return {
    responseBodyInfo: {
      contentTypes,
      responses: raw.responsesTypes,
      links: raw.links,
      success: { isBinary, schema: success?.response, type },
      error: { schemas: errorSchemas, type: errorType },
      full: { types: fullTypes },
    },
    responseBodySchema: success?.response,
    response: { contentTypes, type, errorType, fullTypes },
  };
}

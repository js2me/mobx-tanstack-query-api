import { camelCase } from 'es-toolkit/compat';
import type { AnyObject } from 'yummies/types';
import { pointerKey } from './models-program.js';
import {
  contentKind,
  dereference,
  mediaSchema,
  type RouteContext,
} from './routes-common.js';

// Endpoint declarations retain wire values that the Fetch transport can
// omit (such as empty-string enum members). Consult the compiled parameter
// types when a plugin has requested a custom schema or scalar mapping.
function parameterHint({ params, operation }: RouteContext, name: string) {
  return params.compilerPlugins?.some(
    (plugin) => plugin.mapScalar || plugin.mapSchema,
  )
    ? `${operation.source.pointer}/${name}`
    : undefined;
}

function parameterObject(parameters: AnyObject[]) {
  return {
    type: 'object',
    properties: Object.fromEntries(parameters.map((p) => [p.name, p])),
    required: parameters.filter((p) => p.required === true).map((p) => p.name),
  };
}

function requestBody(
  { raw, schema, operation, params, extract, resolveType }: RouteContext,
  usage: string,
) {
  const source = raw.requestBody;
  const body = dereference(schema, source);
  const contentTypes = [
    ...new Set<string>(
      [
        ...raw.consumes,
        raw['x-contentType'],
        ...Object.keys(source?.content ?? {}),
      ].filter(Boolean),
    ),
  ];
  const info = mediaSchema(
    body,
    source?.$ref?.slice(1) ?? `${operation.source.pointer}/requestBody`,
  );
  let type = body ? resolveType(info.schema, info.hint) : null;
  const kind =
    type && /:\s*(File|Blob)\b/.test(type)
      ? 'FORM_DATA'
      : contentKind(contentTypes);
  let bodySchema = info.schema;
  if (
    bodySchema &&
    !source.$ref &&
    !bodySchema.$ref &&
    params.otherCodegenParams?.extractRequestBody !== false
  ) {
    bodySchema = extract(usage, 'requestBody', bodySchema, info.hint);
    type = bodySchema.typeName;
    bodySchema.typeData.description ||= body.description ?? '';
  }
  return {
    ...source,
    schema: bodySchema,
    paramName: raw.requestBodyName || body?.name || 'data',
    contentKind: kind,
    contentTypes,
    required: body && body.required !== false,
    type,
  };
}

export function buildParameters(context: RouteContext) {
  const { raw, operation, schema, resolveType, hooks } = context;
  const routeParams: Record<string, AnyObject[]> = {
    path: [],
    header: [],
    query: [],
    body: [],
    cookie: [],
    formData: [],
  };
  const parameters: AnyObject[] = raw.parameters.map((p: AnyObject) =>
    dereference(schema, p),
  );
  const add = (p: AnyObject) => {
    const name = p.in === 'path' ? camelCase(p.name) : p.name;
    const paramSchema =
      p.schema ??
      mediaSchema(p, '').schema ??
      (p.type
        ? { type: p.type, items: p.items, enum: p.enum, format: p.format }
        : { type: 'string' });
    routeParams[p.in] ??= [];
    routeParams[p.in].push({
      ...p,
      ...paramSchema,
      schema: paramSchema,
      name,
    });
  };
  // transformOperation preserves parameter order and location, but may
  // rename parameters. Match the source field before applying those edits.
  const used = new Set<AnyObject>();
  for (const p of operation.parameters) {
    const candidates = parameters.filter(
      (item) => item.in === p.in && !used.has(item),
    );
    const source =
      candidates.findLast((item) => item.name === p.name) ??
      candidates.find(
        (item) =>
          !operation.parameters.some(
            (other) => other.in === item.in && other.name === item.name,
          ),
      );
    if (source) used.add(source);
    add({
      ...source,
      in: p.in,
      name: p.name,
      required: p.in === 'path' ? (source?.required ?? p.required) : p.required,
    });
  }
  // STA excludes reserved headers and unmatched path variables from
  // the transport contract. Endpoint callbacks still expose both.
  for (const p of parameters) {
    if (used.has(p) || (p.in !== 'path' && p.in !== 'header')) continue;
    if (
      !routeParams[p.in].some(
        (t) => t.name === (p.in === 'path' ? camelCase(p.name) : p.name),
      )
    )
      add(p);
  }
  const pathTemplate = hooks.onPreBuildRoutePath?.(raw.route) || raw.route;
  const path = pathTemplate
    .replaceAll('\\', '\\\\')
    .replaceAll('`', '\\`')
    .replaceAll('${', '\\${')
    .replace(
      /\{([\w.-]+)\}|:([\w.-]+):?/g,
      (_: string, brace: string, colon: string) => {
        const name = camelCase(brace || colon);
        if (!routeParams.path.some((p) => p.name === name))
          add({ name, in: 'path', required: true });
        return `\${${name}}`;
      },
    );
  const pathArgs = routeParams.path.map((p) => {
    const wireName = operation.parameters.find(
      (item) => item.in === 'path' && camelCase(item.name) === p.name,
    )?.name;
    const hint =
      wireName && parameterHint(context, `path/${pointerKey(wireName)}`);
    return {
      name: p.name,
      optional: !p.required,
      type: resolveType(p.schema, hint),
      description: p.description,
    };
  });
  return { routeParams, pathArgs, path };
}

export function buildRequest(
  context: RouteContext,
  usage: string,
  parsed: ReturnType<typeof buildParameters>,
) {
  const { operation, params, resolveType, extract, hooks } = context;
  const { routeParams, pathArgs, path } = parsed;
  const queryObjectSchema = parameterObject(routeParams.query);
  const pathObjectSchema = parameterObject(routeParams.path);
  const headersObjectSchema = parameterObject(routeParams.header);
  const reserved = new Set(pathArgs.map((p) => p.name));
  const resolve = (variants: string[]) => {
    let index = 1;
    let name = variants.find((n) => !reserved.has(n));
    while (!name || reserved.has(name)) name = variants[0] + index++;
    reserved.add(name);
    return name;
  };
  function argument(
    schema: ReturnType<typeof parameterObject>,
    names: string[],
    location: 'query' | 'path' | 'header',
  ) {
    if (!Object.keys(schema.properties).length) return;
    return {
      name: resolve(names),
      optional: !schema.required.length,
      type: resolveType(schema, parameterHint(context, location)),
    };
  }
  const requestBodyInfo = requestBody(context, usage);
  const specificArgs = {
    query: argument(
      queryObjectSchema,
      ['query', 'queryParams', 'queryArg'],
      'query',
    ),
    body: requestBodyInfo.type
      ? {
          ...requestBodyInfo,
          name: resolve([requestBodyInfo.paramName, 'data', 'body', 'reqBody']),
          optional: !requestBodyInfo.required,
          type: requestBodyInfo.type,
        }
      : undefined,
    pathParams: argument(pathObjectSchema, ['path', 'pathParams'], 'path'),
    headers: argument(
      headersObjectSchema,
      ['headers', 'headersParams'],
      'header',
    ),
  };
  let requestParams: AnyObject | null = null;
  if (pathArgs.length || routeParams.query.length) {
    const merged = parameterObject([...routeParams.query, ...routeParams.path]);
    requestParams =
      hooks.onCreateRequestParams?.(merged) ??
      (params.otherCodegenParams?.extractRequestParams
        ? extract(usage, 'requestParams', merged)
        : merged);
  }
  return {
    routeParams,
    requestBodyInfo,
    specificArgs,
    queryObjectSchema,
    pathObjectSchema,
    headersObjectSchema,
    requestBodySchema: requestBodyInfo.schema,
    specificArgNameResolver: { resolve },
    request: {
      contentTypes: requestBodyInfo.contentTypes,
      parameters: pathArgs,
      path,
      formData: requestBodyInfo.contentKind === 'FORM_DATA',
      isQueryBody: requestBodyInfo.contentKind === 'URL_ENCODED',
      security: operation.security.length > 0,
      method: operation.method,
      requestParams,
      requestParamsOptional:
        requestParams?.typeData?.allFieldsAreOptional ?? false,
      payload: specificArgs.body,
      query: specificArgs.query,
      pathParams: specificArgs.pathParams,
      headers: specificArgs.headers,
    },
  };
}

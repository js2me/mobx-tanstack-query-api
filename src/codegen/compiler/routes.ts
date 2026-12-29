import { randomUUID } from 'node:crypto';
import { camelCase } from 'es-toolkit/compat';
import type { OperationContract } from 'swagger-typescript-api';
import type { AnyObject } from 'yummies/types';
import type { ParsedRoute, RawRouteInfo } from '../types/compiler.js';
import {
  decodePointer,
  dereference,
  modelExtractor,
  type RoutesOptions,
} from './routes-common.js';
import { buildParameters, buildRequest } from './routes-parameters.js';
import { buildResponses, readResponses } from './routes-responses.js';

function defaultName({ operationId, method, route, moduleName }: AnyObject) {
  if (operationId) return camelCase(operationId);
  if (route === '/') return camelCase(`${method}Root`);
  const parts = route
    .replace(/\{\w+\}/g, '')
    .split('/')
    .filter(Boolean);
  const name = parts.slice(parts.length > 1 ? 1 : 0).join('_');
  const actions: Record<string, string> = {
    get: /\{\w+\}$/.test(route) ? 'detail' : 'list',
    post: 'create',
    put: 'update',
    patch: 'partial_update',
    delete: 'delete',
  };
  return name.length > 3 && actions[method]
    ? camelCase(`${name}_${actions[method]}`)
    : camelCase(`${method}_${moduleName}`) || 'index';
}

function swaggerParameter(parameter: AnyObject) {
  const { name, required, description, in: location, ...schema } = parameter;
  if (schema.type === 'file')
    Object.assign(schema, { type: 'string', format: 'binary' });
  return { in: location, name, required, description, schema };
}

function content(types: string[], schema: AnyObject) {
  const ref = schema.$ref;
  const value = ref?.startsWith('#/definitions/')
    ? {
        ...schema,
        $ref: ref.replace('#/definitions/', '#/components/schemas/'),
      }
    : schema;
  return Object.fromEntries(types.map((type) => [type, { schema: value }]));
}

// The endpoint templates and hooks use the OpenAPI 3 media shape, also
// when a document describes its request and response bodies in Swagger 2.
function swaggerBodies(
  schema: AnyObject,
  raw: AnyObject,
  operation: OperationContract,
) {
  const params: AnyObject[] = raw.parameters.map((p: AnyObject) =>
    dereference(schema, p),
  );
  raw.parameters = params
    .filter((p) => p.in !== 'body' && p.in !== 'formData')
    .map(swaggerParameter);
  const file = params.find((p) => p.in !== 'formData' && p.type === 'file');
  const body = params.find((p) => p.in === 'body');
  const fields = params
    .filter((p) => p.in === 'formData')
    .map(swaggerParameter);
  const consumes = raw.consumes.length ? raw.consumes : schema.consumes;
  if (body) {
    raw.requestBodyName = body.name;
    raw.requestBody = {
      description: body.description,
      required: body.required || undefined,
      content: content(
        consumes?.length ? consumes : ['application/json'],
        body.schema ?? {},
      ),
    };
  } else if (fields.length) {
    const required = fields.filter((p) => p.required).map((p) => p.name);
    // When form parameters coexist with other parameter locations, the
    // original field metadata (including type: file) is part of the form.
    const mixed = raw.parameters.length > 0;
    const properties = Object.fromEntries(
      fields.map((p) => [
        p.name,
        mixed
          ? params.find(
              (item) => item.in === 'formData' && item.name === p.name,
            )
          : { ...p.schema, description: p.description },
      ]),
    );
    raw.requestBody = {
      required: required.length ? true : undefined,
      content: content(
        [
          consumes?.includes('multipart/form-data')
            ? 'multipart/form-data'
            : 'application/x-www-form-urlencoded',
        ],
        { type: 'object', properties, required },
      ),
    };
  }
  if (file && !raw.requestBody) {
    // A file outside formData is a binary body in Swagger 2 documents.
    raw.requestBody = {
      required: file.required,
      content: content(['application/octet-stream'], {
        type: 'string',
        format: 'binary',
      }),
    };
    raw.parameters = raw.parameters.map((p: AnyObject) =>
      p.in === file.in && p.name === file.name ? { ...p, schema: {} } : p,
    );
  }
  raw.produces = raw.produces.length ? raw.produces : (schema.produces ?? []);
  const types = raw.produces.length ? raw.produces : ['*/*'];
  raw.responses = Object.fromEntries(
    operation.responses.map(({ status }) => {
      const source = dereference(schema, raw.responses[status]);
      if (!source?.schema) return [status, source];
      const { schema: value, ...rest } = source;
      return [status, { ...rest, content: content(types, value) }];
    }),
  );
}

function rawOperation(
  { schema, params }: RoutesOptions,
  operation: OperationContract,
) {
  const { method, tags, source } = operation;
  const pointer = source.pointer.split('/');
  const originalPath =
    pointer[1] === 'paths' ? decodePointer(pointer[2]) : operation.path;
  const pathItem = dereference(schema, schema.paths?.[originalPath]);
  const item = pathItem?.[pointer[3]] ?? pathItem?.[method] ?? {};
  // Swagger 2 without a host prepends basePath to the transport URL.
  // Our template already emits this part in baseUrl.
  const base =
    schema.swagger && !schema.host && schema.basePath?.replace(/\/+$/, '');
  const route =
    base && operation.path.startsWith(`${base}/`)
      ? operation.path.slice(base.length)
      : operation.path;
  const index = params.otherCodegenParams?.moduleNameIndex ?? 0;
  const tag =
    params.otherCodegenParams?.moduleNameFirstTag !== false && tags[0];
  const raw: RawRouteInfo = {
    ...item,
    route,
    method,
    operationId: operation.operationId ?? '',
    responsesTypes: [],
    summary: operation.summary,
    description: operation.description,
    tags: [...tags],
    deprecated: operation.deprecated,
    servers: item.servers ?? pathItem?.servers,
    moduleName: camelCase(tag || route.split('/').filter(Boolean)[index] || ''),
    parameters: [...(pathItem?.parameters ?? []), ...(item.parameters ?? [])],
    responses: item.responses ?? {},
    consumes: item.consumes ?? [],
    produces: item.produces ?? [],
  };
  if (schema.swagger) swaggerBodies(schema, raw, operation);
  return raw;
}

export function buildRoutes(options: RoutesOptions): ParsedRoute[] {
  const { operations, schema, hooks } = options;
  const extract = modelExtractor(options);
  const counts = new Map<string, number>();
  // STA sorts by HTTP path. Preserve declaration order for duplicate names
  // and the ordering of groups seen by user callbacks.
  const order = new Map(
    Object.keys(schema.paths ?? {})
      .flatMap((path) =>
        Object.keys(schema.paths[path]).map((method) => `${path}#${method}`),
      )
      .map((key, i) => [key, i]),
  );
  const routes = operations.map((operation) => ({
    operation,
    raw: rawOperation(options, operation),
  }));
  const rank = (raw: AnyObject) =>
    order.get(`${raw.route}#${raw.method}`) ?? Infinity;
  routes.sort((a, b) => rank(a.raw) - rank(b.raw));
  return routes.flatMap(({ operation, raw }) => {
    const context = { ...options, operation, raw, extract };
    const parsed = buildParameters(context);
    raw.pathArgs = parsed.pathArgs;
    const responses = readResponses(context);
    const fallback = defaultName(raw);
    const original = hooks.onFormatRouteName?.(raw, fallback) || fallback;
    const key = `${raw.moduleName}|${original}`;
    const count = (counts.get(key) ?? 0) + 1;
    counts.set(key, count);
    const name = {
      usage: count > 1 ? original + count : original,
      original,
      duplicate: count > 1,
    };
    const routeName = hooks.onCreateRouteName?.(name, raw) || name;
    const route: ParsedRoute = {
      id: randomUUID(),
      namespace: raw.moduleName.replace(/^(\d)/, 'v$1'),
      routeName,
      raw,
      ...buildRequest(context, routeName.usage, parsed),
      ...buildResponses(context, routeName.usage, responses),
    };
    const result = hooks.onCreateRoute?.(route);
    return result === false ? [] : [result || route];
  });
}

/** @vitest-environment node */

import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AnyObject } from 'yummies/types';
import type { GenerateQueryApiParams } from '../types/generate-query-api-params.js';
import { compileApi } from './index.js';
import { formatResponseType } from './routes-jsdoc.js';

const info = { title: 'Inventory', version: '1.0' };
const integer = { type: 'integer' };
const json = (schema: AnyObject) => ({
  content: { 'application/json': { schema } },
});

async function compile(
  input: AnyObject | string,
  options: Partial<GenerateQueryApiParams> = {},
) {
  const { configuration } = await compileApi({
    enumStyle: 'const',
    ...options,
    input,
    output: '.',
  });
  return {
    routes: configuration.routes.combined.flatMap((group) => group.routes),
    modelTypes: configuration.modelTypes,
  };
}

describe('standalone operation adapter', () => {
  it('keeps wire parameters and applies enumStyle to an inline response with a colliding alias', async () => {
    const input = await compile({
      openapi: '3.0.3',
      info,
      paths: {
        '/items/{query}': {
          parameters: [
            { in: 'path', name: 'query', required: true, schema: integer },
          ],
          post: {
            operationId: 'updateItem',
            parameters: [
              { $ref: '#/components/parameters/Limit' },
              {
                name: 'X-Version',
                in: 'header',
                required: true,
                schema: integer,
              },
            ],
            requestBody: {
              ...json({ type: 'object', properties: { id: integer } }),
              required: false,
            },
            responses: {
              200: {
                description: 'Saved',
                ...json({ type: 'string', enum: ['accepted', 'saved'] }),
              },
              204: { $ref: '#/components/responses/Empty' },
              400: { description: 'Bad input', ...json(integer) },
            },
          },
        },
      },
      components: {
        schemas: { UpdateItemData: integer },
        parameters: {
          Limit: { in: 'query', name: 'max_rows', schema: integer },
        },
        responses: { Empty: { description: 'No content' } },
      },
    });
    const [route] = input.routes;
    expect(route.request).toMatchObject({
      path: `/items/\${query}`,
      parameters: [{ name: 'query', type: 'number', optional: false }],
      query: { name: 'queryParams', optional: true },
      headers: { name: 'headers', optional: false },
      payload: { name: 'data', type: 'UpdateItemPayloadDC', optional: true },
    });
    expect(route.queryObjectSchema?.properties).toHaveProperty('max_rows');
    expect(route.headersObjectSchema?.properties).toHaveProperty('X-Version');
    expect(route.raw.responsesTypes.map((r) => [r.status, r.type])).toEqual([
      [200, 'UpdateItemResultDC'],
      [204, 'any'],
      [400, 'number'],
    ]);
    expect(route.response.errorType).toBe('UpdateItemErrorDC');
    expect(input.modelTypes).toContainEqual(
      expect.objectContaining({
        name: 'UpdateItemResultDC',
        typeIdentifier: 'const',
        rawContent: [
          { key: 'Accepted', value: '"accepted"' },
          { key: 'Saved', value: '"saved"' },
        ],
      }),
    );
  });

  it('preserves Swagger base-path separation, operation order, alias collisions and filtering', async () => {
    const post = {
      tags: ['files'],
      parameters: [
        { name: 'selection', in: 'body', required: true, schema: integer },
      ],
      responses: {
        200: {
          description: 'Download',
          schema: { $ref: '#/definitions/Binary' },
        },
      },
      produces: ['application/octet-stream'],
    };
    const { routes } = await compile(
      {
        swagger: '2.0',
        info,
        basePath: '/api',
        paths: { '/z': { post }, '/a': { post }, '/hidden': { post } },
        definitions: {
          Binary: {
            type: 'object',
            properties: { data: { type: 'string', format: 'byte' } },
          },
        },
      },
      {
        otherCodegenParams: {
          hooks: {
            onFormatRouteName: () => 'download',
            onCreateRoute: (route) =>
              route.raw.route === '/hidden' ? false : route,
          },
        },
      },
    );

    expect(routes.map((r) => [r.request.path, r.routeName.usage])).toEqual([
      ['/z', 'download'],
      ['/a', 'download2'],
    ]);
    expect(routes[0].request.payload).toMatchObject({
      name: 'selection',
      optional: false,
    });
    expect(routes[0].response.type).toBe('Blob');
    expect(routes[1].routeName.duplicate).toBe(true);
  });

  it('keeps the public inline payload when a component occupies its generated name', async () => {
    const { routes, modelTypes } = await compile({
      openapi: '3.0.3',
      info,
      paths: {
        '/items': {
          post: {
            operationId: 'createItem',
            requestBody: json({
              type: 'object',
              properties: { name: { type: 'string' } },
            }),
            responses: { 204: { description: 'Created' } },
          },
        },
      },
      components: {
        schemas: {
          CreateItemPayload: { type: 'object', properties: { id: integer } },
        },
      },
    });
    expect(routes[0].request.payload?.type).toBe('CreateItemPayloadDC');
    expect(
      modelTypes.filter((m) => m.name === 'CreateItemPayloadDC'),
    ).toMatchObject([{ content: expect.stringContaining('name?: string') }]);
  });

  it('keeps explicit headers and event data while applying operation overrides', async () => {
    const { routes, modelTypes } = await compile(
      {
        openapi: '3.0.3',
        info,
        paths: {
          '/events/{id}': {
            get: {
              operationId: 'streamEvents',
              parameters: [
                {
                  in: 'header',
                  name: 'Authorization',
                  schema: { type: 'string' },
                },
                { in: 'path', name: 'id', required: true, schema: integer },
              ],
              responses: {
                200: {
                  description: 'Stream',
                  content: {
                    'text/event-stream': {
                      schema: {
                        type: 'object',
                        properties: { value: integer },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      {
        compilerPlugins: [
          {
            name: 'test',
            transformOperation(op) {
              return {
                method: 'post',
                path: '/log/{event_id}',
                parameters: op.parameters.map((p) =>
                  p.in === 'path' ? { ...p, name: 'event_id' } : p,
                ),
              };
            },
          },
        ],
      },
    );
    expect(routes[0].request).toMatchObject({
      method: 'post',
      path: `/log/\${eventId}`,
      headers: { type: expect.stringContaining('Authorization') },
      parameters: [{ name: 'eventId', type: 'number' }],
    });
    expect(modelTypes).toContainEqual(
      expect.objectContaining({
        name: 'StreamEventsDataDC',
        typeIdentifier: 'interface',
        content: expect.stringContaining('value?: number'),
      }),
    );
  });

  it('uses scalar mappings consistently for parameters, request bodies and every status', async () => {
    const counter = { type: 'integer', format: 'counter' };
    const { routes, modelTypes } = await compile(
      {
        openapi: '3.0.3',
        info,
        paths: {
          '/counters/{counter_id}': {
            put: {
              operationId: 'updateCounter',
              parameters: [
                {
                  in: 'path',
                  name: 'counter_id',
                  required: true,
                  schema: counter,
                },
                { in: 'query', name: 'previous', schema: counter },
                { in: 'header', name: 'X-Counter', schema: counter },
              ],
              requestBody: json(counter),
              responses: {
                200: { description: 'OK', ...json(counter) },
                409: { description: 'Conflict', ...json(counter) },
              },
            },
          },
        },
      },
      {
        compilerPlugins: [
          {
            name: 'counters',
            mapScalar: ({ format }) =>
              format === 'counter' ? 'bigint' : undefined,
          },
        ],
      },
    );
    const [route] = routes;
    expect(route.request.parameters?.[0].type).toBe('bigint');
    expect(route.request.query?.type).toContain('previous?: bigint');
    expect(route.request.headers?.type).toContain('bigint');
    for (const role of ['Payload', 'Data', 'Error']) {
      expect(
        modelTypes.find((model) => model.name === `UpdateCounter${role}DC`)
          ?.content,
      ).toBe('bigint');
    }
  });

  it('formats inline error responses for JSDoc without editing comments or string literals', () => {
    expect(formatResponseType('Record<string, string>')).toBe(
      'Record<string,string>',
    );
    const type = `ErrorDC & {
/** Literal Record<string, string> */
messages?: string[];
code: "Record<string, string>";
}`;
    expect(formatResponseType(type)).toBe(`(ErrorDC & {
  /** Literal Record<string, string> */
    messages?: (string)[],
    code: "Record<string, string>",

})`);
  });

  it('keeps shared aliases when a status references an external response fragment', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'external-responses-'));
    try {
      const entry = join(dir, 'schema.json');
      const statuses = {
        errors: {
          invalid: { description: 'Invalid value', ...json(integer) },
          missing: { description: 'Not found', ...json(integer) },
        },
      };
      const responses = {
        200: { $ref: '#/components/schemas/Item' },
        400: { $ref: './statuses.json#/errors/invalid' },
        404: { $ref: './statuses.json#/errors/missing' },
      };
      const doc = {
        openapi: '3.0.3',
        info,
        paths: { '/item': { get: { operationId: 'loadItem', responses } } },
        components: {
          schemas: { Item: { type: 'object', properties: { id: integer } } },
        },
      };
      await writeFile(entry, JSON.stringify(doc));
      await writeFile(join(dir, 'statuses.json'), JSON.stringify(statuses));
      const { routes } = await compile(entry);
      expect(routes[0].raw.responsesTypes.map((r) => r.type)).toEqual([
        'ItemDC',
        'InvalidDC',
        'MissingDC',
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

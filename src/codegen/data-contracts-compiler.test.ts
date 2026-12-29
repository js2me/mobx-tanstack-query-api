/** @vitest-environment node */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { generateApi as reference } from 'swagger-typescript-api-v13';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { generateApi } from './index.js';
import { checkDataContracts } from './utils/check-data-contracts.js';

async function directory() {
  const output = await mkdtemp(path.join(tmpdir(), 'compiler-test-'));
  onTestFinished(() => rm(output, { recursive: true, force: true }));
  return output;
}
const read = (output: string, file = 'data-contracts.ts') =>
  readFile(path.join(output, file), 'utf8');
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const response = (schema: unknown) => ({
  description: 'OK',
  content: { 'application/json': { schema } },
});
const document = () => ({
  openapi: '3.0.3',
  info: { title: 'Catalog', version: '1' },
  paths: {
    '/items': {
      get: {
        operationId: 'listItems',
        tags: ['catalog'],
        responses: { 200: response({ type: 'array', items: ref('Item') }) },
      },
    },
  },
  components: {
    schemas: {
      State: { type: 'string', enum: ['open', 'closed'] },
      Item: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'integer', format: 'int64' },
          state: ref('State'),
          children: { type: 'array', items: ref('Item') },
        },
      },
    },
  },
});

describe('standalone compiler', () => {
  it.each(['enum', 'const-enum', 'const', 'union'] as const)(
    'preserves v13 shared types, runtime values and operations for %s',
    async (enumStyle) => {
      const output = await directory();
      const spec = document();
      const baseline = await reference({
        spec: structuredClone(spec),
        output: false,
        generateClient: false,
        typeSuffix: 'DC',
        sortTypes: true,
        silent: true,
        enumStyle,
      });
      const route = baseline.configuration.routes.combined?.[0].routes[0];
      const observed = vi.fn();
      await generateApi({
        input: spec,
        output,
        enumStyle,
        compilerPlugins: [
          {
            name: 'observe',
            emitExtra(program) {
              observed(
                program.operations.map((op) => [op.operationId, op.path]),
                program.models.map((m) => m.name),
              );
              return [];
            },
          },
        ],
      });
      expect(observed).toHaveBeenCalledExactlyOnceWith(
        [[route?.raw.operationId, route?.request.path]],
        expect.arrayContaining(['StateDC', 'ItemDC']),
      );
      checkDataContracts(
        baseline.files[0].fileContent,
        await read(output),
        output,
      );
      expect(await read(output, 'endpoints/list-items.ts')).toContain(
        'export const listItems = new Endpoint',
      );
      expect(spec).toEqual(document());
    },
  );
  it.each(['3.0.3', '3.1.0'])(
    'uses the compiler for discriminator, composition and negation in %s',
    async (openapi) => {
      const output = await directory();
      const spec = document();
      const schemas = {
        ...spec.components.schemas,
        Page: {
          type: 'object',
          properties: { pages: { type: 'integer' } },
          required: ['pages'],
        },
        Variant: {
          oneOf: [ref('Item'), ref('Page')],
          discriminator: {
            propertyName: 'kind',
            mapping: { item: ref('Item').$ref, page: ref('Page').$ref },
          },
        },
        Search: { anyOf: [{ type: 'string' }, { type: 'integer' }] },
        Allowed: {
          type: 'string',
          enum: ['allowed', 'denied'],
          not: { enum: ['denied'] },
        },
        Impossible: { not: {} },
        ...(openapi === '3.1.0'
          ? { Numeric: { type: ['string', 'number'], not: { type: 'string' } } }
          : {}),
      };
      await generateApi({
        input: { ...spec, openapi, components: { schemas } },
        output,
      });
      const result = await read(output);
      expect(result).toContain('kind: "item"');
      expect(result).toContain('kind: "page"');
      expect(result).toContain('type SearchDC = string | number;');
      expect(result).toContain('type ImpossibleDC = never;');
      expect(result).not.toContain('"denied"');
      if (openapi === '3.1.0')
        expect(result).toContain('type NumericDC = number;');
    },
  );
  it('preserves discriminator tags while omitting undeclared required fields', async () => {
    const output = await directory();
    const input = document();
    input.components.schemas.Item.required.push('removedId');
    Object.assign(input.components.schemas, {
      Variant: {
        oneOf: [ref('Item')],
        required: ['removedFlag'],
        discriminator: {
          propertyName: 'kind',
          mapping: { item: ref('Item').$ref },
        },
      },
    });
    let contracts = '';
    await generateApi({
      input,
      output,
      compilerPlugins: [
        {
          name: 'inspect-projections',
          emitExtra({ files }) {
            contracts = files.map((file) => file.content).join('\n');
            return [];
          },
        },
      ],
    });
    expect(contracts).toContain('kind: "item"');
    expect(contracts).toContain('id: number');
    expect(contracts).not.toContain('removedId:');
    expect(contracts).not.toContain('removedFlag:');
  });
  it('applies scalar, schema and per-enum overrides after the init hook and mixin', async () => {
    const output = await directory();
    const input = document();
    const format = vi.fn((_raw, name: string) => `${name}Now`);
    await generateApi({
      input,
      output,
      enumStyle: 'enum',
      mixinInput: {
        ...document(),
        paths: {},
        components: {
          schemas: { Level: { type: 'string', enum: ['one', 'two'] } },
        },
      },
      otherCodegenParams: {
        hooks: {
          onInit({ swaggerSchema }) {
            swaggerSchema.components.schemas.Item.properties.cost = {
              type: 'string',
              format: 'money',
            };
          },
          onFormatRouteName: format,
        },
      },
      compilerPlugins: [
        {
          name: 'custom',
          mapScalar({ format }) {
            if (format === 'int64') return 'bigint';
            if (format === 'money') return { from: 'domain', name: 'Money' };
          },
          mapSchema({ source }) {
            if (source.pointer.endsWith('/properties/children'))
              return 'string';
          },
          selectEnumStyle({ name }) {
            if (name === 'StateDC') return 'const';
          },
        },
      ],
    });
    expect(format).toHaveBeenCalledTimes(1);
    const result = await read(output);
    expect(result).toContain('import type { Money } from "domain"');
    expect(result).toContain('cost?: Money');
    expect(result).toContain('id: bigint');
    expect(result).toContain('children?: string');
    expect(result).toContain('export const StateDC =');
    expect(result).toContain('export enum LevelDC');
    expect(await read(output, 'endpoints/list-items-now.ts')).toContain(
      'export const listItemsNow',
    );
    expect(input).toEqual(document());
  });
  it('defers missing references only when their entire branch is pruned', async () => {
    const output = await directory();
    const input = document();
    Object.assign(input.components.schemas, {
      Unused: { type: 'object', properties: { other: ref('Absent') } },
    });
    await generateApi({ input, output, removeUnusedTypes: true });
    const successful = await read(output);
    expect(successful).not.toContain('AbsentDC');
    Object.assign(input.components.schemas.Item.properties, {
      other: ref('Absent'),
    });
    await expect(
      generateApi({ input, output, removeUnusedTypes: true }),
    ).rejects.toThrow(/AbsentDC/);
    await expect(generateApi({ input, output })).rejects.toThrow();
    expect(await read(output)).toBe(successful);
  });
  it('does not send schema credentials to a different origin', async () => {
    const output = await directory();
    const spec = document();
    spec.components.schemas.Item.properties.state.$ref =
      'https://other.example/types.yaml#/State';
    const fetch = vi.fn(async () => Response.json(spec));
    vi.stubGlobal('fetch', fetch);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    await writeFile(path.join(output, 'keep'), 'original');
    await expect(
      generateApi({
        input: 'https://example.org/spec.yaml',
        output,
        fetchSchemaRequestOptions: { headers: { Authorization: 'test' } },
      }),
    ).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(await read(output, 'keep')).toBe('original');
  });
});

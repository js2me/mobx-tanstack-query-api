/** @vitest-environment node */

import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  type DataContractsCompiler,
  type GenerateQueryApiParams,
  generateApi,
} from './index.js';

const document = () => ({
  openapi: '3.0.3',
  info: { title: 'Pet Store', version: '1' },
  paths: {
    '/pets': {
      get: {
        operationId: 'listPets',
        responses: {
          200: {
            description: 'OK',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/Pet' },
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Pet: {
        type: 'object',
        properties: {
          id: { type: 'integer', format: 'int64', readOnly: true },
          name: { type: 'string', 'x-omitempty': false },
          data: {},
        },
      },
    },
  },
});

const emitted =
  (content: string): DataContractsCompiler =>
  async () => ({
    ok: true,
    files: [{ path: 'index.ts', content }],
  });

let output: string;
const read = (file = 'data-contracts.ts') =>
  readFileSync(path.join(output, file), 'utf8');
beforeEach(() => {
  output = mkdtempSync(path.join(tmpdir(), 'shared-contracts-'));
});
afterEach(() => rmSync(output, { recursive: true, force: true }));

describe('dataContractsCompiler', () => {
  it('uses the effective schema, keeps endpoint output, and hides private helpers', async () => {
    const config: GenerateQueryApiParams = {
      output,
      input: document(),
      dataContractTypeSuffix: 'Model',
      enumStyle: 'const',
      mixinInput: {
        ...document(),
        paths: {},
        components: {
          schemas: {
            Color: { type: 'string', enum: ['red'] },
            Dropped: { type: 'number' },
          },
        },
      },
      filterTypes: (name) => name.name !== 'DroppedModel',
    };
    await generateApi(config);
    const endpoint = read('endpoints/list-pets.ts');
    await generateApi({
      ...config,
      input: document(),
      dataContractsCompiler: async (options) => {
        expect(options.client).toBe(false);
        expect(options.enumStyle).toBe('const');
        expect(options.source.value).toMatchObject({
          paths: {},
          components: {
            schemas: {
              Pet: { required: ['name'] },
              Color: { type: 'string' },
            },
          },
        });
        const [plugin] = options.plugins;
        expect(
          plugin.proposeName({
            role: 'model',
            suggested: 'Pet',
            source: { pointer: '/components/schemas/Pet' },
          }),
        ).toBe('PetModel');
        expect(plugin.selectEnumStyle({ inline: true })).toBe('union');
        expect(plugin.mapScalar({ type: 'integer', format: 'int64' })).toBe(
          'number',
        );
        expect(plugin.mapScalar({ type: 'string', format: 'byte' })).toBe(
          'Blob',
        );
        return emitted(`
        export type PetModel = object & {
          id?: number; name: DisplayName; data?: unknown; [Symbol.iterator]?: never;
        };
        export type DisplayName = Label;
        export type Label = string;
        export type DroppedModel = number;
        export const ColorModel = { Red: "red" } as const;
        export type ColorModel = (typeof ColorModel)[keyof typeof ColorModel];
      `)(options);
      },
    });
    const content = read();
    expect(content).toContain('export interface PetModel');
    expect(content).toContain('readonly id?: number');
    expect(content).toContain('name: DisplayName');
    expect(content).toContain('type Label = string');
    expect(content).toContain('data?: any');
    expect(content).toContain('export const ColorModel');
    expect(content).not.toMatch(
      /Symbol.iterator|DroppedModel|export type (DisplayName|Label)/,
    );
    expect(read('endpoints/list-pets.ts')).toBe(endpoint);
  });

  it('keeps response components when a private dependency has the same name', async () => {
    await generateApi({
      input: {
        ...document(),
        openapi: '3.1.0',
        paths: {},
        components: {
          schemas: {
            Model: { type: 'object', properties: { name: { type: 'string' } } },
          },
          responses: {
            Extra: {
              description: 'Status',
              content: { 'application/json': { schema: { type: 'string' } } },
            },
          },
        },
      },
      output,
      dataContractsCompiler: emitted(
        'export type ModelDC = {name?: ExtraDC}; export type ExtraDC = string;',
      ),
    });
    expect(read()).toContain('name?: ExtraDC');
    expect(read().match(/type ExtraDC/g)).toHaveLength(1);
    expect(read()).toContain('export type ExtraDC = string');
  });

  it('compares only the remaining public models after pruning', async () => {
    const input = document();
    await generateApi({
      output,
      input: {
        ...input,
        components: {
          schemas: { ...input.components.schemas, Unused: { type: 'string' } },
        },
      },
      removeUnusedTypes: true,
      dataContractTypeSuffix: false,
      dataContractsCompiler: emitted(
        'export type Pet = {readonly id?: number; name: string; data?: any};',
      ),
    });
    expect(read()).toContain('export interface Pet');
    expect(read()).not.toContain('Unused');
  });

  it.each<[DataContractsCompiler, RegExp]>([
    [
      async () => ({
        ok: false,
        diagnostics: [
          {
            code: 'REF_NOT_FOUND',
            source: { pointer: '/components/schemas/Pet' },
            message: 'Missing reference',
          },
        ],
      }),
      /REF_NOT_FOUND .*Pet Missing reference/,
    ],
    [async () => ({ ok: true, files: [] }), /index.ts/],
    [emitted('export type Other = number;'), /Missing standalone model PetDC/],
    [emitted('export type PetDC = { name:number; };'), /changed type PetDC/],
  ])(
    'rejects compiler failure or incompatible output before clean-up %#',
    async (dataContractsCompiler, reason) => {
      writeFileSync(path.join(output, 'data-contracts.ts'), 'previous');
      await expect(
        generateApi({ output, input: document(), dataContractsCompiler }),
      ).rejects.toThrow(reason);
      expect(readdirSync(output)).toEqual(['data-contracts.ts']);
      expect(read()).toBe('previous');
    },
  );
});

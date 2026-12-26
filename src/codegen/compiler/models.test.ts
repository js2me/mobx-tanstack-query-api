/** @vitest-environment node */
import {
  type EnumStyle,
  generate,
  type Plugin,
  type ProgramView,
} from 'swagger-typescript-api';
import { describe, expect, it } from 'vitest';
import type { AnyObject } from 'yummies/types';
import type { CompilerConfig } from '../types/compiler.js';
import { projectSharedSchemas } from '../utils/project-shared-schemas.js';
import { createModels } from './models.js';

async function compile(
  components: AnyObject,
  options: {
    paths?: AnyObject;
    openapi?: string;
    plugins?: readonly Plugin[];
    enumStyle?: EnumStyle;
    overrides?: CompilerConfig['primitiveTypeConstructs'];
  } = {},
) {
  const { paths = {}, enumStyle = 'enum', overrides } = options;
  const schema = {
    openapi: options.openapi ?? '3.0.3',
    info: { title: 'Inventory', version: '1' },
    paths,
    components,
  };
  let program!: ProgramView;
  const formatModelName = (name: string) => `${name}DC`;
  const document = structuredClone(schema);
  projectSharedSchemas(document);
  const result = await generate({
    client: false,
    enumStyle,
    source: { kind: 'document', value: document },
    plugins: [
      ...(options.plugins ?? []),
      {
        name: 'model-test',
        proposeName({ role, suggested }) {
          if (role === 'model') return formatModelName(suggested);
        },
        selectEnumStyle({ inline }) {
          if (inline) return 'union';
        },
        mapScalar({ format }) {
          if (format === 'byte') return 'Blob';
          if (format === 'uuid') return 'bigint';
        },
        emitExtra(view) {
          program = view;
          return [];
        },
      },
    ],
  });
  expect(result.ok, JSON.stringify(result.diagnostics)).toBe(true);
  return createModels({
    schema,
    program,
    params: {
      input: schema,
      output: '.',
      compilerPlugins: options.plugins,
      enumStyle,
      otherCodegenParams: { primitiveTypeConstructs: overrides },
    },
    utils: {
      Ts: {},
      _: {},
      getInlineParseContent: () => '',
      formatDescription: (text) => text,
      formatModelName,
    },
  });
}

describe('shared model adapter', () => {
  it.each([
    ['enum', 'enum'],
    ['const', 'const'],
    ['const-enum', 'const enum'],
    ['union', 'type'],
  ] as const)(
    'uses compiler member names for %s and inlines property unions',
    async (enumStyle, typeIdentifier) => {
      const { modelTypes } = await compile(
        {
          schemas: {
            State: {
              type: 'integer',
              enum: [1, 2],
              'x-enumNames': ['New', 'Ready'],
            },
            Item: {
              type: 'object',
              properties: {
                state: { $ref: '#/components/schemas/State' },
                flags: {
                  type: 'array',
                  items: { type: 'string', enum: ['local', 'imported'] },
                },
              },
            },
          },
        },
        { enumStyle },
      );
      expect(modelTypes.map((m) => m.name)).toEqual(['ItemDC', 'StateDC']);
      const [item, state] = modelTypes;
      expect(item.content).toContain('state?: StateDC;');
      expect(item.content).toContain('flags?: ("local" | "imported")[];');
      expect(state.typeIdentifier).toBe(typeIdentifier);
      if (enumStyle === 'union') expect(state.content).toBe('1 | 2');
      else
        expect(state.$content).toEqual([
          { key: 'New', value: '1' },
          { key: 'Ready', value: '2' },
        ]);
    },
  );

  it('retains scalar plugin choices and recursive references without transport fields', async () => {
    const { modelTypes } = await compile({
      schemas: {
        Node: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid', readOnly: true },
            parent: { $ref: '#/components/schemas/Node' },
            attributes: { type: 'object', additionalProperties: {} },
            files: {
              type: 'object',
              additionalProperties: { type: 'string', format: 'binary' },
            },
            bytes: { type: 'string', format: 'byte' },
          },
        },
      },
    });
    const [node] = modelTypes;
    expect(node.typeIdentifier).toBe('interface');
    expect(node.content).toContain('readonly id?: bigint;');
    expect(node.content).toContain('parent?: NodeDC;');
    expect(node.content).toContain('attributes?: Record<string, any>;');
    expect(node.content).toContain('files?: Record<string, File>;');
    expect(node.content).toContain('bytes?: Blob;');
    expect(node.content).not.toContain('Symbol.iterator');
  });

  it('uses application overrides for compiled fields, inline parameters and response aliases', async () => {
    const price = { type: 'number', format: 'decimal', nullable: true };
    const { modelTypes, resolveType, createModel } = await compile(
      {
        schemas: { Item: { type: 'object', properties: { price } } },
        responses: {
          Found: {
            description: 'Found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Item' },
              },
            },
          },
        },
      },
      { overrides: () => ({ number: { decimal: () => 'Money' } }) },
    );
    expect(modelTypes.find((m) => m.name === 'ItemDC')?.content).toContain(
      'price?: Money | null;',
    );
    expect(modelTypes.find((m) => m.name === 'FoundDC')?.content).toBe(
      'ItemDC',
    );
    expect(
      resolveType({
        type: 'object',
        properties: { price: { ...price, required: true } },
      }),
    ).toContain('price: Money | null;');
    expect(createModel('AmountDC', price).content).toBe('Money | null');
  });

  it('resolves an inline body and result using their escaped source pointers', async () => {
    const id = { type: 'string', format: 'uuid' };
    const content = { 'application/json': { schema: id } };
    const { resolveType, modelTypes } = await compile(
      { schemas: {} },
      {
        paths: {
          '/item': {
            post: {
              operationId: 'addItem',
              requestBody: { required: true, content },
              responses: { 200: { description: 'Item added', content } },
            },
          },
        },
      },
    );
    expect(modelTypes).toEqual([]);
    for (const part of ['requestBody', 'responses/200']) {
      expect(
        resolveType(
          id,
          `/paths/~1item/post/${part}/content/application~1json/schema`,
        ),
      ).toBe('bigint');
    }
  });
  it('preserves plugin-selected inline constants and projected model types', async () => {
    const { modelTypes } = await compile(
      {
        schemas: {
          Product: {
            type: 'object',
            properties: {
              size: { type: 'string', enum: ['S', 'M'] },
              id: { type: 'string', format: 'uuid' },
            },
          },
          Quantity: { type: 'number' },
        },
      },
      {
        plugins: [
          {
            name: 'inventory-overrides',
            proposeName({ role, source }) {
              if (role === 'model' && source.pointer.endsWith('/Quantity'))
                return 'StockCount';
            },
            mapSchema({ source }) {
              if (source.pointer.endsWith('/Quantity')) return 'string';
            },
            selectEnumStyle({ inline }) {
              if (inline) return 'const';
            },
          },
        ],
      },
    );
    const constant = modelTypes.find((m) => m.typeIdentifier === 'const');
    expect(constant?.$content).toEqual([
      { key: 'S', value: '"S"' },
      { key: 'M', value: '"M"' },
    ]);
    expect(modelTypes.find((m) => m.name === 'ProductDC')?.content).toContain(
      `size?: ${constant?.name};`,
    );
    expect(modelTypes.find((m) => m.name === 'StockCount')?.content).toBe(
      'string',
    );
  });

  it('retains the original parameter list and compiler-specific scalar types', async () => {
    const schema = { type: 'string', format: 'uuid' };
    const query = { name: 'itemId', in: 'query', schema };
    const header = {
      name: 'Authorization',
      in: 'header',
      schema: { type: 'string' },
    };
    const path = { name: 'item-key', in: 'path', required: true, schema };
    const { resolveType } = await compile(
      { schemas: {} },
      {
        paths: {
          '/item/{item-key}': {
            get: {
              parameters: [query, path, header],
              responses: { 200: { description: 'Ok' } },
            },
          },
        },
      },
    );
    const base = '/paths/~1item~1{item-key}/get';
    expect(resolveType(schema, `${base}/path/item-key`)).toBe('bigint');
    const args = (p: AnyObject) => ({
      type: 'object',
      properties: { [p.name]: { ...p, ...p.schema } },
    });
    expect(resolveType(args(query), `${base}/query`)).toContain(
      'itemId?: bigint;',
    );
    expect(resolveType(args(header), `${base}/header`)).toContain(
      'Authorization?: string;',
    );
  });

  it('preserves dictionary aliases and nested nullable unions', async () => {
    const dictionary = {
      type: 'object',
      nullable: true,
      additionalProperties: { type: 'string' },
    };
    const { modelTypes } = await compile({
      schemas: {
        Config: dictionary,
        Item: {
          type: 'object',
          properties: {
            config: dictionary,
            data: {
              type: 'object',
              required: ['extra'],
              additionalProperties: { type: 'string' },
            },
            payload: {
              nullable: true,
              anyOf: [
                { type: 'object', additionalProperties: true },
                { $ref: '#/components/schemas/Config' },
              ],
            },
          },
        },
      },
    });
    expect(modelTypes[0].content).toBe('Record<string, string>');
    expect(modelTypes[1].content).toContain(
      'config?: Record<string, string> | null;',
    );
    expect(modelTypes[1].content).toContain('data?: Record<string, string>;');
    expect(modelTypes[1].content).toContain(
      'payload?: Record<string, any> | ConfigDC | null;',
    );
  });

  it('preserves public generic aliases for named discriminated objects', async () => {
    const ref = '#/components/schemas/Item';
    const { modelTypes } = await compile(
      {
        schemas: {
          Item: { type: 'object', properties: { name: { type: 'string' } } },
          Result: {
            type: 'object',
            oneOf: [{ $ref: ref }],
            discriminator: { propertyName: 'kind', mapping: { item: ref } },
          },
        },
      },
      {
        plugins: [
          {
            name: 'tagged',
            mapSchema: ({ schema }) =>
              schema.discriminator ? { discriminator: 'tagged' } : undefined,
          },
        ],
      },
    );
    expect(modelTypes.find((m) => m.name === 'Base_ResultDC')?.content).toEqual(
      'Record<string, any>',
    );
    expect(
      modelTypes.find((m) => m.name === 'Base_Result_kind_MappingDC'),
    ).toMatchObject({
      genericArgs: [{ name: 'Key' }, { name: 'Type' }],
    });
  });

  it('allows a schema plugin to replace only one occurrence of a reference', async () => {
    const identifier = { $ref: '#/components/schemas/Identifier' };
    const { modelTypes } = await compile(
      {
        schemas: {
          Identifier: { type: 'string' },
          RecordEntry: {
            type: 'object',
            properties: { id: identifier, externalId: identifier },
          },
        },
      },
      {
        plugins: [
          {
            name: 'project-id',
            mapSchema({ source }) {
              if (source.pointer.endsWith('/properties/id')) return 'bigint';
            },
          },
        ],
      },
    );
    expect(modelTypes.find((m) => m.name === 'IdentifierDC')?.content).toBe(
      'string',
    );
    const entry = modelTypes.find((m) => m.name === 'RecordEntryDC');
    expect(entry?.content).toContain('id?: bigint;');
    expect(entry?.content).toContain('externalId?: IdentifierDC;');
  });

  it('matches allOf fields after the compiler flattens a referenced intersection', async () => {
    const properties = { label: { type: 'string' } };
    const { modelTypes } = await compile({
      schemas: {
        Base: { type: 'object', properties },
        Settings: {
          allOf: [
            { $ref: '#/components/schemas/Base' },
            { type: 'object', properties: { enabled: { type: 'boolean' } } },
          ],
        },
        Request: {
          allOf: [
            { $ref: '#/components/schemas/Settings' },
            {
              type: 'object',
              required: ['value'],
              properties: { value: { type: 'string', format: 'uuid' } },
            },
          ],
        },
      },
    });
    const request = modelTypes.find((m) => m.name === 'RequestDC');
    expect(request?.content).toContain('SettingsDC &');
    expect(request?.content).toContain('value: bigint;');
    expect(request?.content).not.toContain('enabled');
  });
  it('limits the unbounded negated-string fallback to default 3.0 input', async () => {
    const excluded = { type: 'string', not: { enum: ['reserved'] } };
    const components = {
      schemas: {
        Status: excluded,
        Row: {
          type: 'object',
          properties: {
            label: excluded,
            state: { ...excluded, enum: ['reserved', 'open'] },
          },
        },
      },
    };
    const current = await compile(components);
    expect(current.modelTypes.find((m) => m.name === 'StatusDC')?.content).toBe(
      'any',
    );
    const row = current.modelTypes.find((m) => m.name === 'RowDC');
    expect(row?.content).toContain('label?: any;');
    expect(row?.content).toContain('state?: "open";');

    const modern = await compile(components, { openapi: '3.1.0' });
    expect(modern.modelTypes.find((m) => m.name === 'StatusDC')?.content).toBe(
      'string',
    );
    const custom = await compile(components, {
      plugins: [
        {
          name: 'keep-strings',
          mapSchema({ schema }) {
            if (schema.type === 'string' && schema.not && !schema.enum)
              return 'string';
          },
        },
      ],
    });
    expect(custom.modelTypes.find((m) => m.name === 'StatusDC')?.content).toBe(
      'string',
    );
  });

  it('keeps enum-keyed dictionaries partial and inherits required keys in anyOf branches', async () => {
    const values = {
      type: 'object',
      propertyNames: { enum: ['left', 'right'] },
      additionalProperties: { type: 'boolean' },
    };
    const { modelTypes } = await compile({
      schemas: {
        Options: {
          type: 'object',
          required: ['values'],
          properties: { values },
          anyOf: [
            { properties: { values } },
            {
              required: ['enabled'],
              properties: { enabled: { type: 'boolean' } },
            },
          ],
        },
        Shape: {
          type: 'object',
          properties: { id: { type: 'string' } },
          not: { required: ['secret'] },
        },
      },
    });
    expect(
      modelTypes
        .find((m) => m.name === 'OptionsDC')
        ?.content.match(
          /values: Partial<Record<"left" \| "right", boolean>>;/g,
        ),
    ).toHaveLength(2);
    expect(modelTypes.find((m) => m.name === 'ShapeDC')?.typeIdentifier).toBe(
      'type',
    );
  });
});

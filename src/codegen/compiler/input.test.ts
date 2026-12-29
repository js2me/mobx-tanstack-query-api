/** @vitest-environment node */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, onTestFinished } from 'vitest';
import { generateApi } from '../index.js';
import { loadDocument } from './input.js';

const api = {
  openapi: '3.0.3',
  info: { title: 'Catalog', version: '1' },
  paths: {},
};
async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'references-'));
  onTestFinished(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'api'));
  const write = async (name: string, data: unknown) => {
    const file = join(root, name);
    await writeFile(file, JSON.stringify(data));
    return file;
  };
  return { write, output: join(root, 'output') };
}
it('follows references through a path item, preserving names, recursive models and hook overrides', async () => {
  const { write, output } = await fixture();
  const input = await write('api/root.json', {
    ...api,
    paths: { '/items': { $ref: './paths.json#/Items' } },
    components: { schemas: { Item: { $ref: './types.json#/Item' } } },
  });
  await write('api/paths.json', {
    Items: {
      get: {
        operationId: 'getItem',
        responses: {
          200: {
            description: 'OK',
            content: {
              'application/json': {
                schema: { $ref: './root.json#/components/schemas/Item' },
              },
            },
          },
        },
      },
    },
  });
  await write('api/types.json', {
    Item: {
      type: 'object',
      properties: {
        value: { $ref: '#/Value' },
        related: { $ref: './root.json#/components/schemas/Item' },
      },
    },
    Value: { type: 'integer' },
  });
  await generateApi({
    input,
    output,
    otherCodegenParams: {
      hooks: {
        onCreateComponent(component) {
          if (component.$ref.endsWith('types.json#/Value'))
            return { ...component, typeName: 'CustomValue' };
        },
      },
    },
  });
  const types = await readFile(join(output, 'data-contracts.ts'), 'utf8');
  expect(types).toContain('value?: CustomValueDC;');
  expect(types).toContain('related?: ItemDC;');
  expect(types).toContain('export type CustomValueDC = number;');
  expect(types).not.toContain('Item1DC');
  expect(
    await readFile(join(output, 'endpoints/get-item.ts'), 'utf8'),
  ).toContain('ItemDC');
});
it('forbids file references outside the input tree and skips examples', async () => {
  const { write } = await fixture();
  const link = { $ref: '../outside.json' };
  await write('outside.json', { type: 'string' });
  const item = { type: 'object', example: link };
  const input = await write('api/root.json', {
    ...api,
    components: { schemas: { Item: item } },
  });
  expect((await loadDocument(input)).components.schemas.Item).toEqual(item);
  await write('api/root.json', {
    ...api,
    components: { schemas: { Item: link } },
  });
  await expect(loadDocument(input)).rejects.toThrow('outside input directory');
});
it('accepts parsed int64 limits without changing input metadata', async () => {
  const { write, output } = await fixture();
  const maximum = 2 ** 63;
  const input = await write('api/entry.json', {
    ...api,
    components: {
      schemas: { Counter: { type: 'integer', format: 'int64', maximum } },
    },
  });
  const document = await loadDocument(input);
  await generateApi({ input: document, output });
  expect(await readFile(join(output, 'data-contracts.ts'), 'utf8')).toContain(
    'type CounterDC = number',
  );
  expect(document.components.schemas.Counter.maximum).toBe(maximum);
});

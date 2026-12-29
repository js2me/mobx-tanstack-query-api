import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import {
  pruneDataContracts,
  removeUnusedTypes,
} from './remove-unused-types.js';

async function outputDirectory() {
  const directory = await mkdtemp(path.join(tmpdir(), 'contract-pruning-'));
  onTestFinished(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

describe('pruneDataContracts', () => {
  it('retains referenced models, dependencies, enum members and keepTypes in memory', async () => {
    const directory = await outputDirectory();
    const content = `
      export interface UserDC { friend?: UserDC; items: ItemDC[] }
      export type ItemDC = { name: string };
      export enum StatusDC { Ready = 'ready' }
      export type PinnedDC = string;
      export type UnusedDC = boolean;
    `;
    const files = new Map([
      [
        path.join(directory, 'nested', 'query.ts'),
        'export type Result = UserDC[];',
      ],
      [
        path.join(directory, 'view.tsx'),
        'const button = <button>{StatusDC.Ready}</button>;',
      ],
      [path.join(directory, 'notes.txt'), 'UnusedDC'],
    ]);
    const output = await pruneDataContracts(content, files, {
      directory,
      includeExisting: false,
      keepTypes: /^Pinned/,
    });

    expect(output).toContain('interface UserDC');
    expect(output).toContain('type ItemDC');
    expect(output).toContain('enum StatusDC');
    expect(output).toContain('type PinnedDC');
    expect(output).not.toContain('UnusedDC');
    expect(await readdir(directory)).toEqual([]);
  });

  it('uses retained files only when requested and gives staged files precedence', async () => {
    const directory = await outputDirectory();
    const contracts = path.join(directory, 'data-contracts.ts');
    const changed = path.join(directory, 'query.ts');
    await writeFile(contracts, 'export type OriginalDC = string;');
    await writeFile(changed, 'export type Result = StaleDC;');
    await writeFile(
      path.join(directory, 'custom.ts'),
      'type Size = RetainedDC;',
    );
    const content = `
      export type StaleDC = string;
      export type FreshDC = number;
      export type RetainedDC = number;
    `;
    const replacement = 'export type Result = FreshDC;';
    const files = new Map([[changed, replacement]]);
    const retained = await pruneDataContracts(content, files, {
      directory,
      includeExisting: true,
    });
    const cleaned = await pruneDataContracts(content, files, {
      directory,
      includeExisting: false,
    });

    expect(retained).toContain('FreshDC');
    expect(retained).toContain('RetainedDC');
    expect(retained).not.toContain('StaleDC');
    expect(cleaned).toContain('FreshDC');
    expect(cleaned).not.toContain('RetainedDC');
    expect(cleaned).not.toContain('StaleDC');
    expect(await readFile(contracts, 'utf8')).toBe(
      'export type OriginalDC = string;',
    );
    expect(await readFile(changed, 'utf8')).toBe(
      'export type Result = StaleDC;',
    );

    await writeFile(contracts, content);
    await writeFile(changed, replacement);
    await removeUnusedTypes({ directory });
    expect(await readFile(contracts, 'utf8')).toBe(retained);
  });

  it('repairs a missing alias target even when nothing needs removing', async () => {
    const directory = await outputDirectory();
    const contracts = path.join(directory, 'data-contracts.ts');
    const content = 'export type ResultDC = MissingDC;';
    const keepTypes = (name: string) => name === 'ResultDC';

    const output = await pruneDataContracts(content, new Map(), {
      directory,
      keepTypes,
      includeExisting: false,
    });
    expect(output).toBe('export type ResultDC = any;');

    await writeFile(contracts, content);
    await removeUnusedTypes({ directory, keepTypes });
    expect(await readFile(contracts, 'utf8')).toBe(output);
  });
});

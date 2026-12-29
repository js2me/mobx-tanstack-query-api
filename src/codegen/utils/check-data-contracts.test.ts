import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkDataContracts } from './check-data-contracts.js';

const directory = path.resolve('virtual-data-contracts');
const check = (before: string, after: string) => () =>
  checkDataContracts(before, after, directory);

describe('checkDataContracts', () => {
  it('accepts equivalent recursive models and private type aliases without writing files', () => {
    const shared = `
      export enum Kind { File = "file", Folder = "folder" }
      export const Level = { Low: 0, High: 1 } as const;
      export type Level = (typeof Level)[keyof typeof Level];
      export type Page<T> = T[];
      export type Opaque = any;
    `;
    const before = `${shared}
      export interface Entry {
        children?: Page<Entry>;
        files: Map<URL, File>;
        kind: Kind;
        level: Level;
      }
    `;
    const after = `${shared}
      type Files = Map<URL, File>;
      export type Entry = { files: Files; level: 0 | 1; children?: Entry[]; kind: Kind };
    `;

    expect(check(before, after)).not.toThrow();
    expect(existsSync(directory)).toBe(false);
  });

  it('requires the old public type names even when a value or private alias remains', () => {
    const before = 'export interface User {} export type Page<T> = T[];';
    const after = 'export const User = {}; type Page<T> = T[];';

    expect(check(before, after)).toThrow(
      /missing type User.*missing type Page/,
    );
  });

  it('detects widening, narrowing, and replacing a root type with or from any', () => {
    const before = `
      export type Name = string;
      export interface User { id?: number }
      export type Result = unknown;
      export type Input = any;
    `;
    const after = `
      export type Name = string | null;
      export interface User { id: number }
      export type Result = any;
      export type Input = string;
    `;

    expect(check(before, after)).toThrow(
      /changed type Name.*User.*Result.*Input/,
    );
  });

  it('rejects changes to keyof even for mutually assignable models', () => {
    const before =
      'export interface Entry { name?: string; meta: Record<string, any> }';
    expect(
      check(before, before.replace('name?', 'title?: number; name?')),
    ).toThrow(/changed type Entry/);
    expect(
      check(before, before.replace('Record<string, any>', 'object')),
    ).toThrow(/changed type Entry/);
  });

  it('distinguishes an omitted field from explicitly assigning undefined', () => {
    const model = 'export interface Entry { label?: string }';
    expect(check(model, model.replace('string', 'string | undefined'))).toThrow(
      /changed type Entry/,
    );
  });

  it('checks generic bodies and rejects extra public types', () => {
    const before = 'export type Page<T> = T[];';
    const after = 'export type Page<T> = T; export type Extra = string;';

    expect(check(before, after)).toThrow(
      /changed type Page.*unexpected type Extra/,
    );
  });

  it('catches nested any substitutions in recursive models, arrays and dictionaries', () => {
    const model = (type: string) => `
      export interface Entry { next?: Entry; data?: { value: ${type} } }
      export type Items = ${type}[];
      export type Dictionary = Record<string, ${type}>;
    `;
    expect(check(model('any'), model('unknown'))).toThrow(
      /changed type Entry.*Items.*Dictionary/,
    );
  });

  it('compares const enums and references across modules while preserving the modifier', () => {
    const source = `
      export const enum Status { Ready = 'ready', Pending = 'pending' }
      export const enum Level { Low, High }
      export interface Job { status: Status; priority: Level.High }
    `;
    expect(check(source, source)).not.toThrow();
    expect(check(source, source.replace('const enum', 'enum'))).toThrow(
      /changed value Status/,
    );
    expect(check(source, source.replace("'ready'", "'done'"))).toThrow(
      /changed value Status/,
    );
  });

  it('checks enum keys and values, including enum-like const objects', () => {
    const before = `
      export enum State { On = 1, Off = 0 }
      export const Flags = { On: 1, Off: 0 } as const;
      export const Labels = { On: 'yes', Off: 'no' };
    `;
    const after = `
      export enum State { On = 0, Off = 1 }
      export const Flags = { Yes: 1, No: 0 } as const;
      export const Labels = { On: 'no', Off: 'yes' };
    `;

    expect(check(before, after)).toThrow(
      /changed value State.*changed value Flags.*changed value Labels/,
    );
  });

  it('rejects missing and additional runtime exports independently of the types', () => {
    const before = `
      export const Kind = { A: 'a' } as const;
      export type Kind = 'a';
    `;
    const after = `
      export type Kind = 'a';
      export const Tag = { A: 'a' } as const;
    `;

    expect(check(before, after)).toThrow(
      /missing value Kind.*unexpected value Tag/,
    );
  });

  it('reports unresolved names in either file before comparing their inferred types', () => {
    const invalid = 'export type Label = UnknownLabel;';
    const valid = 'export type Label = string;';

    expect(check(invalid, valid)).toThrow(/previous.*UnknownLabel/);
    expect(check(valid, invalid)).toThrow(/candidate.*UnknownLabel/);
  });
});

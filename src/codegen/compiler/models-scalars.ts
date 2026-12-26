import type { AnyObject } from 'yummies/types';
import type { CompilerConfig } from '../types/compiler.js';

const defaults = {
  object: () => 'Record<string, any>',
  text: () => 'string',
  file: () => 'File',
  string: { $default: 'string', byte: 'Blob', binary: 'File', file: 'File' },
  integer: () => 'number',
  number: () => 'number',
  float: () => 'number',
  boolean: () => 'boolean',
  null: () => 'null',
};

export function scalarRenderer(
  option: CompilerConfig['primitiveTypeConstructs'],
) {
  const overrides: AnyObject =
    typeof option === 'function'
      ? option(structuredDefaults())
      : (option ?? {});
  return (schema: AnyObject, compiled?: string): string => {
    const { type, format } = schema;
    function value(table: AnyObject) {
      const entry = Object.hasOwn(table, type) && table[type];
      const rule =
        typeof entry === 'object' ? (entry[format] ?? entry.$default) : entry;
      return typeof rule === 'function' ? rule(schema) : rule;
    }
    const override = value(overrides);
    if (override) return override;
    if (compiled === 'unknown' && ['text', 'float', 'file'].includes(type))
      return value(defaults);
    // Supplying primitiveTypeConstructs replaces the SDK's default object
    // constructor with the underlying generator's object keyword.
    if (!compiled && option && type === 'object') return 'object';
    // The standalone compiler uses Blob for both binary and byte. Only
    // multipart file fields need the File interface used by the SDK.
    if (
      compiled === 'Blob' &&
      (type === 'file' || format === 'binary' || format === 'file')
    )
      return 'File';
    return compiled ?? (value(defaults) || 'any');
  };
}

function structuredDefaults() {
  return {
    ...defaults,
    string: { ...defaults.string },
  };
}

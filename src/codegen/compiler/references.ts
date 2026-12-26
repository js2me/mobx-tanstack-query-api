import type { AnyObject } from 'yummies/types';
import { decodePointer } from './routes-common.js';

// A filtered API may have broken refs in unreachable components. Only when
// pruning is requested, defer these errors until we know which types survive.
// Never publish a placeholder, even if a user explicitly keeps that type.
export function deferMissingSchemas(schema: AnyObject) {
  const missing = new Set<string>();
  const seen = new WeakSet<object>();
  const schemas = schema.components.schemas;
  function check(node: AnyObject) {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    if (typeof node.$ref === 'string') {
      const match = /^#\/(?:components\/schemas|definitions)\/([^/]+)$/.exec(
        node.$ref,
      );
      if (match) {
        const key = decodePointer(match[1]);
        if (!Object.hasOwn(schemas, key)) {
          if (Object.hasOwn(schemas, key.trim())) node.$ref = node.$ref.trim();
          else missing.add(key);
        }
      }
    }
    for (const [key, child] of Object.entries<AnyObject>(node)) {
      if (
        !['example', 'examples', 'default', 'enum', 'const'].includes(key) &&
        !key.startsWith('x-')
      )
        check(child);
    }
  }
  check(schema);
  for (const key of missing)
    Object.defineProperty(schemas, key, {
      value: {},
      writable: true,
      enumerable: true,
      configurable: true,
    });
  return [...missing];
}

import type { AnyObject } from 'yummies/types';

/**
 * Project a private copy onto v13's shared request/response model conventions.
 * Only descend through schema keywords. Examples and extension payloads are data.
 */
export function projectSharedSchemas(document: AnyObject) {
  const nullable = document.openapi?.startsWith('3.0');
  const visited = new WeakSet<object>();
  function project(schema: AnyObject) {
    if (!schema || typeof schema !== 'object' || visited.has(schema)) return;
    visited.add(schema);

    // v13 exposes arrays regardless of their validation bounds and includes
    // write-only properties in the single model used by both directions.
    delete schema.minItems;
    delete schema.maxItems;
    delete schema.writeOnly;

    for (const key of ['oneOf', 'anyOf', 'allOf', 'prefixItems']) {
      if (Array.isArray(schema[key])) schema[key].forEach(project);
    }
    for (const key of ['not', 'items', 'additionalProperties'])
      project(schema[key]);

    if (schema.properties) {
      schema.type ??= 'object';
      for (const [key, value] of Object.entries<AnyObject>(schema.properties)) {
        if (
          value?.['x-omitempty'] === false &&
          !schema.required?.includes(key)
        ) {
          schema.required ??= [];
          schema.required.push(key);
        }
        project(value);
      }
    }

    // OAS 3.0 generators commonly apply nullable to the entire composition.
    if (
      nullable &&
      schema.nullable &&
      (schema.$ref || schema.allOf || schema.oneOf || schema.anyOf)
    ) {
      delete schema.nullable;
      const inner = { ...schema };
      for (const key of Object.keys(schema)) delete schema[key];
      schema.anyOf = [inner, { enum: [null] }];
    }
  }
  for (const schema of Object.values<AnyObject>(document.components.schemas))
    project(schema);
}

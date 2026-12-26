import type { AnyObject } from 'yummies/types';

function projectConstraints(schema: AnyObject) {
  if (schema.format === 'int64') {
    // Number bounds cannot affect the emitted TypeScript number. Rounded
    // limits in an already-parsed input must not be treated as exact.
    for (const key of [
      'minimum',
      'maximum',
      'exclusiveMinimum',
      'exclusiveMaximum',
      'multipleOf',
    ]) {
      if (Number.isInteger(schema[key]) && !Number.isSafeInteger(schema[key]))
        delete schema[key];
    }
  }
  if (schema.additionalProperties && !schema.type && !schema.$ref)
    schema.type = 'object';
}

function projectProperties(
  schema: AnyObject,
  project: (schema: AnyObject) => void,
) {
  if (schema.properties) {
    schema.type ??= 'object';
    for (const [key, value] of Object.entries<AnyObject>(schema.properties)) {
      if (
        (value?.['x-omitempty'] === false || value?.required === true) &&
        (!Array.isArray(schema.required) || !schema.required.includes(key))
      ) {
        if (!Array.isArray(schema.required)) schema.required = [];
        schema.required.push(key);
      }
      project(value);
    }
  }
}

/** Preserve validation metadata on the source. Only project the copy used to
 * generate one TypeScript model for both request and response positions. */
export function projectSharedSchemas(document: AnyObject) {
  const nullable =
    document.openapi?.startsWith('3.0') || document.swagger === '2.0';
  const visited = new WeakSet<object>();
  function project(schema: AnyObject) {
    if (!schema || typeof schema !== 'object' || visited.has(schema)) return;
    visited.add(schema);
    delete schema.minItems;
    delete schema.maxItems;
    delete schema.writeOnly;
    projectConstraints(schema);
    for (const key of ['oneOf', 'anyOf', 'allOf', 'prefixItems']) {
      if (Array.isArray(schema[key])) schema[key].forEach(project);
    }
    for (const key of ['not', 'items', 'additionalProperties'])
      project(schema[key]);
    projectProperties(schema, project);
    if (
      nullable &&
      (schema.nullable || schema['x-nullable']) &&
      (schema.$ref || schema.allOf || schema.oneOf || schema.anyOf)
    ) {
      delete schema.nullable;
      delete schema['x-nullable'];
      const inner = { ...schema };
      for (const key of Object.keys(schema)) delete schema[key];
      schema.anyOf = [inner, { enum: [null] }];
    }
  }
  for (const schema of Object.values<AnyObject>(document.components.schemas))
    project(schema);
  function media(item: AnyObject) {
    project(item?.schema);
    for (const entry of Object.values<AnyObject>(item?.content ?? {}))
      project(entry?.schema);
  }
  for (const section of [
    'parameters',
    'requestBodies',
    'responses',
    'headers',
  ]) {
    for (const item of Object.values<AnyObject>(
      document.components[section] ?? {},
    ))
      media(item);
  }
  for (const item of Object.values<AnyObject>(document.paths ?? {})) {
    for (const op of [item, ...Object.values<AnyObject>(item)]) {
      if (!op) continue;
      if (Array.isArray(op.parameters)) op.parameters.forEach(media);
      media(op.requestBody);
      for (const response of Object.values<AnyObject>(op.responses ?? {}))
        media(response);
    }
  }
}

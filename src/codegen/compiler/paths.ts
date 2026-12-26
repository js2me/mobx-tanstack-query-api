import type { AnyObject } from 'yummies/types';
import { dereference } from './routes-common.js';

function normalizeParameters(
  document: AnyObject,
  placeholders: Set<string>,
  parameters: AnyObject[],
  names: Set<string>,
) {
  return parameters.flatMap((param) => {
    const field = dereference(document, param);
    if (document.openapi && field?.type && !field.schema && !field.content) {
      field.schema = {
        type: field.type,
        format: field.format,
        items: field.items,
        enum: field.enum,
      };
      for (const key of Object.keys(field.schema))
        if (field.schema[key] === undefined) delete field.schema[key];
    }
    if (field?.in !== 'path') return [param];
    if (!placeholders.has(field.name)) return [];
    names.delete(field.name);
    return [field.required ? param : { ...field, required: true }];
  });
}

function normalizeResponses(op: AnyObject) {
  const types: string[] = op.produces?.length
    ? op.produces
    : ['application/json'];
  for (const response of Object.values<AnyObject>(op.responses ?? {})) {
    if (!response?.schema || response.content) continue;
    response.content = Object.fromEntries(
      types.map((type) => [type, { schema: response.schema }]),
    );
    delete response.schema;
  }
}

// Some older specifications have missing path parameters, or explicitly
// declare arguments absent from the template. Keep the original metadata
// for endpoint callbacks and normalize only the compiler input.
export function normalizePaths(document: AnyObject) {
  for (const [route, item] of Object.entries<AnyObject>(document.paths ?? {})) {
    const placeholders = new Set(
      Array.from(route.matchAll(/\{([^}]+)\}/g), (match) => match[1]),
    );
    const remaining = new Set(placeholders);
    if (item.parameters)
      item.parameters = normalizeParameters(
        document,
        placeholders,
        item.parameters,
        remaining,
      );
    for (const [method, op] of Object.entries<AnyObject>(item)) {
      if (
        !/^(get|put|post|delete|options|head|patch|trace)$/i.test(method) ||
        !op
      )
        continue;
      if (document.openapi) normalizeResponses(op);
      const missing = new Set(remaining);
      const parameters = normalizeParameters(
        document,
        placeholders,
        op.parameters ?? [],
        missing,
      );
      for (const name of missing)
        parameters.push({
          name,
          in: 'path',
          required: true,
          ...(document.swagger
            ? { type: 'string' }
            : { schema: { type: 'string' } }),
        });
      if (op.parameters || parameters.length) op.parameters = parameters;
    }
  }
}

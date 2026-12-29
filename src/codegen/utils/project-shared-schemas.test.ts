import { describe, expect, it } from 'vitest';
import { projectSharedSchemas } from './project-shared-schemas.js';

describe('shared OpenAPI models', () => {
  it('applies 3.0 nullable to a whole composition and keeps example payloads intact', () => {
    const ref = { $ref: '#/components/schemas/User' };
    const fields = {
      account: { nullable: true, allOf: [ref] },
      ids: {
        type: 'array',
        minItems: 1,
        maxItems: 4,
        items: { type: 'integer' },
      },
      token: { type: 'string', writeOnly: true, 'x-omitempty': false },
    };
    const example = structuredClone(fields);
    const Model = { properties: fields, example };
    projectSharedSchemas({
      openapi: '3.0.3',
      components: { schemas: { Model } },
    });
    expect(Model).toMatchObject({
      type: 'object',
      required: ['token'],
      properties: { account: { anyOf: [{ allOf: [ref] }, { enum: [null] }] } },
    });
    expect(fields.ids).toEqual({ type: 'array', items: { type: 'integer' } });
    expect(fields.token).not.toHaveProperty('writeOnly');
    expect(example.token.writeOnly).toBe(true);
    expect(example.ids.minItems).toBe(1);
  });

  it('keeps 3.1 discriminator mappings, boolean schemas, nested alternatives and negation', () => {
    const Event = {
      discriminator: {
        propertyName: 'kind',
        mapping: { ready: '#/components/schemas/Ready' },
      },
      oneOf: [
        { $ref: '#/components/schemas/Ready' },
        {
          anyOf: [
            { type: ['string', 'null'], not: { const: 'unknown' } },
            false,
          ],
        },
      ],
    };
    const original = structuredClone(Event);
    projectSharedSchemas({
      openapi: '3.1.0',
      components: { schemas: { Event, Free: true, Impossible: false } },
    });
    expect(Event).toEqual(original);
  });
});

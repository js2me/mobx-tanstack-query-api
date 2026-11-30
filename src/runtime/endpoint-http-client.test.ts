import { expect, test, vi } from 'vitest';
import { Endpoint } from './endpoint.js';
import type { EndpointConfiguration } from './endpoint.types.js';
import { EndpointQuery } from './endpoint-query.js';
import { EndpointQueryClient } from './endpoint-query-client.js';
import { HttpClient } from './http-client.js';
import type { HttpResponse } from './http-response.js';

type Params = { id: number };
type Result = HttpResponse<{ owner: string }>;

const config: EndpointConfiguration<Params> = {
  params: ({ id }) => ({ path: `/items/${id}`, format: 'json' }),
  requiredParams: ['id'],
  path: ['items', '{id}'],
  operationId: 'getItem',
  tags: [],
};

function createClient(owner: string) {
  return new HttpClient({
    baseUrl: 'https://api.test',
    fetch: async () => Response.json({ owner }),
  });
}

function createEndpoint(
  getClient: () => HttpClient | undefined,
  configuration = config,
) {
  return new (class extends Endpoint<Result, Params> {
    override get httpClient() {
      return getClient() ?? super.httpClient;
    }
  })(configuration, new EndpointQueryClient());
}

test('deferred operations use the explicitly supplied HTTP client', async () => {
  const first = createClient('first');
  const request = vi.spyOn(first, 'request');
  let client = first;
  const endpoint = createEndpoint(() => client);
  const lifetime = new AbortController();
  const options = {
    abortSignal: lifetime.signal,
    enabled: false,
    params: { id: 1 },
  };

  try {
    const transport = { httpClient: first };
    const query = endpoint.toQuery(() => options, transport);
    const infinite = endpoint.toInfiniteQuery(
      {
        ...options,
        initialPageParam: 0,
        getNextPageParam: () => undefined,
      },
      transport,
    );
    const mutation = endpoint.toMutation(
      { abortSignal: lifetime.signal },
      transport,
    );

    client = createClient('second');
    const other = new EndpointQuery<typeof endpoint>(
      endpoint,
      endpoint.queryClient,
      { ...options, uniqKey: 'other' },
    );

    await query.refetch({ throwOnError: true });
    await infinite.refetch({ throwOnError: true });
    await mutation.mutate({ id: 1 });
    await other.refetch({ throwOnError: true });

    expect(query.data).toEqual({ owner: 'first' });
    expect(infinite.data?.pages).toEqual([{ owner: 'first' }]);
    expect(mutation.data).toEqual({ owner: 'first' });
    expect(other.data).toEqual({ owner: 'second' });
    expect(request.mock.calls.map(([, target]) => target)).toEqual([
      endpoint,
      endpoint,
      endpoint,
    ]);
  } finally {
    lifetime.abort();
    endpoint.queryClient.clear();
  }
});

test('direct requests keep their HTTP client across validation', async () => {
  let client = createClient('first');
  const validation = Promise.withResolvers<void>();
  const endpoint = createEndpoint(() => client, {
    ...config,
    validateContract: { params: true },
    contract: {
      params: {
        async safeParseAsync(data) {
          await validation.promise;
          return { success: true, data };
        },
      },
    },
  });

  const pending = endpoint({ id: 1 });
  client = createClient('second');
  validation.resolve();

  await expect(pending).resolves.toMatchObject({ data: { owner: 'first' } });
});

test('queries can use a custom request or a client configured later', async () => {
  let client: HttpClient | undefined;
  const endpoint = createEndpoint(() => client);
  const lifetime = new AbortController();
  const options = {
    abortSignal: lifetime.signal,
    enabled: false,
    params: { id: 1 },
  };

  try {
    const query = endpoint.toQuery(options);
    await expect(query.refetch({ throwOnError: true })).rejects.toThrow(
      'Error #3',
    );

    const response = await createClient('custom').request<Result>(
      config.params({ id: 1 }),
    );
    const request = vi.spyOn(endpoint, 'request').mockResolvedValue(response);
    const other = endpoint.toQuery({ ...options, uniqKey: 'other' });

    await query.refetch({ throwOnError: true });
    await other.refetch({ throwOnError: true });
    expect(query.data).toEqual({ owner: 'custom' });
    expect(other.data).toEqual({ owner: 'custom' });
    expect(request.mock.calls.map((args) => args.length)).toEqual([1, 1]);

    request.mockRestore();
    client = createClient('configured');
    await query.refetch({ throwOnError: true });
    expect(query.data).toEqual({ owner: 'configured' });
  } finally {
    lifetime.abort();
    endpoint.queryClient.clear();
  }
});

test('operations without an explicit client read the getter only when run', async () => {
  const error = new Error('HTTP client configuration failed');
  const endpoint = createEndpoint(() => {
    throw error;
  });

  const query = endpoint.toQuery({ enabled: false, params: { id: 1 } });
  try {
    await expect(query.refetch({ throwOnError: true })).rejects.toBe(error);
  } finally {
    query.destroy();
    endpoint.queryClient.clear();
  }
});

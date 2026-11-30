import { expect, test, vi } from 'vitest';
import { Endpoint } from './endpoint.js';
import type { EndpointConfiguration } from './endpoint.types.js';
import { EndpointQueryClient } from './endpoint-query-client.js';
import { HttpClient } from './http-client.js';
import { HttpResponse } from './http-response.js';

type Params = { id: number };
type Data = { host: string };

function createClient(host: string) {
  const httpClient = new HttpClient({
    baseUrl: 'https://api.test',
    fetch: async () => Response.json({ host }),
  });
  const request = vi.spyOn(httpClient, 'request');
  return { httpClient, request, queryClient: new EndpointQueryClient() };
}

function createEndpoint(
  getClient: () => ReturnType<typeof createClient>,
  contract?: EndpointConfiguration<Params>['contract'],
) {
  class DynamicEndpoint extends Endpoint<HttpResponse<Data>, Params> {
    override get httpClient() {
      return getClient().httpClient;
    }

    override get queryClient() {
      return getClient().queryClient;
    }
  }

  return new DynamicEndpoint({
    params: ({ id }) => ({ path: `/items/${id}`, format: 'json' }),
    requiredParams: ['id'],
    path: ['items', '{id}'],
    operationId: 'getItem',
    tags: [],
    contract,
    validateContract: contract ? { params: true } : undefined,
  });
}

test('query, infinite query and mutation retain their original HTTP client', async () => {
  const first = createClient('first');
  const second = createClient('second');
  let current = first;
  const endpoint = createEndpoint(() => current);
  const lifetime = new AbortController();
  const options = {
    abortSignal: lifetime.signal,
    enabled: false,
    params: { id: 1 },
  };

  const query = endpoint.toQuery(options);
  const infinite = endpoint.toInfiniteQuery({
    ...options,
    initialPageParam: 0,
    getNextPageParam: () => undefined,
  });
  const mutation = endpoint.toMutation({ abortSignal: lifetime.signal });
  current = second;
  const otherQuery = endpoint.toQuery(options);

  try {
    await query.refetch({ throwOnError: true });
    await infinite.refetch({ throwOnError: true });
    await mutation.mutate({ id: 1 });
    await otherQuery.refetch({ throwOnError: true });

    expect(query.data).toEqual({ host: 'first' });
    expect(infinite.data?.pages).toEqual([{ host: 'first' }]);
    expect(mutation.data).toEqual({ host: 'first' });
    expect(otherQuery.data).toEqual({ host: 'second' });
    expect(first.request).toHaveBeenCalledTimes(3);
    expect(second.request).toHaveBeenCalledOnce();
    expect(
      first.request.mock.calls.every(([, target]) => target === endpoint),
    ).toBe(true);
  } finally {
    lifetime.abort();
    first.queryClient.clear();
    second.queryClient.clear();
  }
});

test('direct requests retain their HTTP client during async validation', async () => {
  const first = createClient('first');
  const second = createClient('second');
  let current = first;
  const validation = Promise.withResolvers<void>();
  const endpoint = createEndpoint(() => current, {
    params: {
      async safeParseAsync(input) {
        await validation.promise;
        return { success: true, data: input };
      },
    },
  });

  const pending = endpoint({ id: 1 });
  current = second;
  validation.resolve();

  await expect(pending).resolves.toMatchObject({ data: { host: 'first' } });
  expect(first.request).toHaveBeenCalledOnce();
  expect(second.request).not.toHaveBeenCalled();
});

test('a custom request can run without configuring an HTTP client', async () => {
  const client = createClient('unused');
  const { configuration } = createEndpoint(() => client);
  const endpoint = new Endpoint<HttpResponse<Data>, Params>(
    configuration,
    client.queryClient,
  );
  const response = new HttpResponse<Data>(Response.json({ host: 'custom' }), {
    url: 'https://api.test/items/1',
    params: {},
  });
  await response.resolveBody('json');
  const request = vi.spyOn(endpoint, 'request').mockResolvedValue(response);
  const lifetime = new AbortController();
  const query = endpoint.toQuery({
    params: { id: 1 },
    enabled: false,
    abortSignal: lifetime.signal,
  });

  try {
    await query.refetch({ throwOnError: true });
    expect(query.data).toEqual({ host: 'custom' });
    expect(request).toHaveBeenCalledOnce();
    expect(client.request).not.toHaveBeenCalled();
  } finally {
    lifetime.abort();
    client.queryClient.clear();
  }
});

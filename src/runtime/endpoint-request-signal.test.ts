import { expect, onTestFinished, test, vi } from 'vitest';
import {
  baseFullParams,
  createHttpClientWithGuardFetch,
  type ItemResponse,
} from '../testing/vitest-test-helpers.js';
import { Endpoint } from './endpoint.js';
import { EndpointQueryClient } from './endpoint-query-client.js';
import type { RequestParams } from './http-client.js';

function setup() {
  const { httpClient, fetchMock } = createHttpClientWithGuardFetch();
  const queryClient = new EndpointQueryClient();
  onTestFinished(() => queryClient.clear());

  const endpoint = new Endpoint<ItemResponse, { requestParams: RequestParams }>(
    {
      params: ({ requestParams }) => ({ ...baseFullParams, ...requestParams }),
      requiredParams: [],
      operationId: 'getItems',
      path: ['items'],
      tags: [],
    },
    queryClient,
    httpClient,
  );
  fetchMock.mockImplementation(async (_, init) => {
    init?.signal?.throwIfAborted();
    return Response.json({ value: 'ok' });
  });
  return { endpoint, fetchMock };
}

test.each(['query', 'infinite query'])(
  '%s can refetch the same key after cancellation',
  async (kind) => {
    const { endpoint, fetchMock } = setup();
    fetchMock.mockImplementationOnce(
      (_, init) =>
        new Promise((_, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(init.signal?.reason),
          );
        }),
    );
    const params = { requestParams: { baseUrl: 'https://other.test' } };
    const options = { enabled: false, retry: false, params };
    const query =
      kind === 'query'
        ? endpoint.toQuery(options)
        : endpoint.toInfiniteQuery({
            ...options,
            initialPageParam: 0,
            getNextPageParam: () => undefined,
          });
    onTestFinished(() => query.destroy());

    const pending = query.refetch();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await endpoint.queryClient.cancelQueries();
    await pending;
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);

    await query.refetch({ throwOnError: true });
    expect(fetchMock.mock.calls[1][0]).toBe('https://other.test/items');
    expect(fetchMock.mock.calls[1][1]?.signal?.aborted).toBe(false);
    expect(params.requestParams).not.toHaveProperty('signal');
  },
);

test('a mutation payload can be reused after the first mutation is destroyed', async () => {
  const { endpoint, fetchMock } = setup();
  const input = { requestParams: {} };
  const first = endpoint.toMutation({});
  await first.mutate(input);
  first.destroy();

  const second = endpoint.toMutation({});
  onTestFinished(() => second.destroy());
  await second.mutate(input);
  expect(fetchMock.mock.calls[1][1]?.signal?.aborted).toBe(false);
  expect(input.requestParams).not.toHaveProperty('signal');
});

test('an explicit request signal takes precedence over the query signal', async () => {
  const { endpoint, fetchMock } = setup();
  const { signal } = new AbortController();
  const query = endpoint.toQuery({
    enabled: false,
    params: { requestParams: { signal } },
  });
  onTestFinished(() => query.destroy());

  await query.refetch({ throwOnError: true });
  expect(fetchMock.mock.calls[0][1]?.signal).toBe(signal);
});

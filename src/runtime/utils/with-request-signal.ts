import type { RequestParams } from '../http-client.js';

export function withRequestSignal(
  requestParams: RequestParams | undefined,
  context: { readonly signal: AbortSignal },
): RequestParams {
  // Reading context.signal opts a TanStack query into cancellation.
  if (requestParams?.signal) return requestParams;

  return { ...requestParams, signal: context.signal };
}

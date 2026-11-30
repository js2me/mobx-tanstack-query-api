import type { HttpClient } from '../http-client.js';

// The input belongs to one execution. Keep the transport out of request data and query keys.
export const requestHttpClients = new WeakMap<object, HttpClient>();

export class MissingHttpClientError extends Error {}

export function captureHttpClient(endpoint: {
  readonly httpClient: HttpClient;
}) {
  try {
    return endpoint.httpClient;
  } catch (error) {
    // An endpoint can override request() without configuring an HTTP client.
    if (!(error instanceof MissingHttpClientError)) throw error;
    return undefined;
  }
}

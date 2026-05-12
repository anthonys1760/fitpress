/**
 * Frontend API client — calls the Next.js BFF routes which proxy to WordPress.
 *
 * The React hooks call this client, which hits /api/* routes in Next.js,
 * which in turn call the WordPress REST API. This layering keeps the
 * WordPress implementation details out of the React components.
 *
 * Architecture:
 *   React Component → Custom Hook → api-client.ts → Next.js /api/* → wp-client.ts → WordPress REST API
 */

type RequestConfig = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// In-flight request cache for deduplication.
const inflightRequests = new Map<string, Promise<unknown>>();

async function request<T>(path: string, config: RequestConfig = {}): Promise<T> {
  const { method = 'GET', body, headers = {}, signal } = config;
  const url = `/api${path}`;

  // Deduplicate concurrent GET requests.
  if (method === 'GET') {
    const existing = inflightRequests.get(url);
    if (existing) return existing as Promise<T>;
  }

  const fetchPromise = (async () => {
    try {
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', ...headers },
        body: body ? JSON.stringify(body) : undefined,
        signal,
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new ApiError(
          errorBody.message || `Request failed with status ${response.status}`,
          response.status,
          errorBody.code,
        );
      }

      if (response.status === 204) return undefined as T;
      return (await response.json()) as T;
    } finally {
      inflightRequests.delete(url);
    }
  })();

  if (method === 'GET') {
    inflightRequests.set(url, fetchPromise);
  }

  return fetchPromise;
}

export const api = {
  get: <T>(path: string, config?: RequestConfig) =>
    request<T>(path, { ...config, method: 'GET' }),

  post: <T>(path: string, body: unknown, config?: RequestConfig) =>
    request<T>(path, { ...config, method: 'POST', body }),
};

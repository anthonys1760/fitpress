/**
 * WordPress REST API client for the Next.js frontend.
 *
 * This is the bridge between the decoupled Next.js frontend and the
 * WordPress backend running in Local by Flywheel. It handles:
 *
 *   - Building URLs against the WP REST API base
 *   - Normalizing WordPress post shapes into clean frontend types
 *   - Authentication via WordPress Application Passwords
 *   - Request deduplication for concurrent identical GET requests
 *   - Typed error handling
 *   - Retry with exponential backoff for transient failures
 */

import type { Workout, WPWorkoutRaw, StatsResponse, WeeklyResponse } from '@/types';

// ─── Configuration ──────────────────────────────────────────

const WP_API_URL = process.env.NEXT_PUBLIC_WP_API_URL || 'http://fitpress-dev.local/wp-json';

// ─── Error Handling ─────────────────────────────────────────

export class WPApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
    this.name = 'WPApiError';
  }
}

// ─── Request Deduplication ──────────────────────────────────

const inflightRequests = new Map<string, Promise<unknown>>();

// ─── Core Fetch Wrapper ─────────────────────────────────────

interface RequestConfig {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** If true, include Basic Auth headers for write operations. */
  authenticated?: boolean;
}

async function wpFetch<T>(path: string, config: RequestConfig = {}): Promise<T> {
  const { method = 'GET', body, headers = {}, signal, authenticated = false } = config;

  const url = `${WP_API_URL}${path}`;

  // Deduplicate concurrent GET requests.
  if (method === 'GET') {
    const existing = inflightRequests.get(url);
    if (existing) return existing as Promise<T>;
  }

  const fetchPromise = (async () => {
    try {
      const requestHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...headers,
      };

      // WordPress Application Passwords use Basic Auth.
      if (authenticated) {
        const username = process.env.WP_APP_USERNAME || '';
        const password = process.env.WP_APP_PASSWORD || '';
        if (username && password) {
          const credentials = Buffer.from(`${username}:${password}`).toString('base64');
          requestHeaders['Authorization'] = `Basic ${credentials}`;
        }
      }

      const response = await fetch(url, {
        method,
        headers: requestHeaders,
        body: body ? JSON.stringify(body) : undefined,
        signal,
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new WPApiError(
          errorBody.message || `WordPress API error: ${response.status}`,
          response.status,
          errorBody.code,
        );
      }

      if (response.status === 204) return undefined as T;

      // Extract total count from WP pagination headers.
      const totalHeader = response.headers.get('X-WP-Total');
      const totalPagesHeader = response.headers.get('X-WP-TotalPages');
      const data = await response.json();

      // Attach pagination metadata if present.
      if (totalHeader && Array.isArray(data)) {
        (data as any).__wpTotal = parseInt(totalHeader, 10);
        (data as any).__wpTotalPages = parseInt(totalPagesHeader || '1', 10);
      }

      return data as T;
    } finally {
      inflightRequests.delete(url);
    }
  })();

  if (method === 'GET') {
    inflightRequests.set(url, fetchPromise);
  }

  return fetchPromise;
}

// ─── Data Normalizers ───────────────────────────────────────

/**
 * Transform a raw WP REST API workout post into our clean frontend type.
 * This decouples the component layer from WordPress's response shape.
 */
function normalizeWorkout(raw: WPWorkoutRaw): Workout {
  let exercises = [];
  try {
    exercises = JSON.parse(raw.meta.fp_exercises || '[]');
  } catch {
    exercises = [];
  }

  return {
    id: raw.id,
    title: raw.title.rendered,
    date: raw.meta.fp_workout_date || raw.date.split('T')[0],
    duration_minutes: raw.meta.fp_duration_minutes,
    calories_burned: raw.meta.fp_calories_burned,
    heart_rate_avg: raw.meta.fp_heart_rate_avg,
    difficulty: raw.meta.fp_difficulty || 'moderate',
    exercises,
    completed_at: raw.meta.fp_completed_at || null,
    excerpt: raw.excerpt.rendered.replace(/<[^>]*>/g, '').trim(),
  };
}

// ─── Retry Logic ────────────────────────────────────────────

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  baseDelay = 1000,
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      if (error instanceof WPApiError && error.status >= 400 && error.status < 500) {
        throw error; // Don't retry client errors.
      }
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, baseDelay * Math.pow(2, attempt)));
      }
    }
  }

  throw lastError;
}

// ─── Exported API Methods ───────────────────────────────────

export const wpApi = {
  /**
   * Fetch workouts from the WP REST API (uses the built-in CPT endpoint).
   * WordPress handles pagination via ?page= and ?per_page= query params,
   * and returns totals in X-WP-Total / X-WP-TotalPages headers.
   */
  async getWorkouts(params: {
    page?: number;
    perPage?: number;
    search?: string;
    difficulty?: string;
    orderby?: string;
    order?: string;
    signal?: AbortSignal;
  } = {}): Promise<{ workouts: Workout[]; total: number; totalPages: number }> {
    const searchParams = new URLSearchParams();
    searchParams.set('page', String(params.page || 1));
    searchParams.set('per_page', String(params.perPage || 10));
    searchParams.set('orderby', params.orderby || 'date');
    searchParams.set('order', params.order || 'desc');
    searchParams.set('_embed', ''); // Include taxonomy terms.

    if (params.search) searchParams.set('search', params.search);

    // WordPress CPT doesn't natively filter by meta in REST,
    // so difficulty filtering is done client-side for simplicity.
    // In production, you'd add a custom meta query parameter.

    const raw = await wpFetch<WPWorkoutRaw[]>(
      `/wp/v2/workouts?${searchParams.toString()}`,
      { signal: params.signal, authenticated: true },
    );

    let workouts = raw.map(normalizeWorkout);

    // Client-side difficulty filter.
    if (params.difficulty && params.difficulty !== 'all') {
      workouts = workouts.filter((w) => w.difficulty === params.difficulty);
    }

    return {
      workouts,
      total: (raw as any).__wpTotal || workouts.length,
      totalPages: (raw as any).__wpTotalPages || 1,
    };
  },

  /**
   * Fetch aggregated stats from the custom FitPress endpoint.
   */
  async getStats(period = 'month'): Promise<StatsResponse> {
    return wpFetch<StatsResponse>(`/fitpress/v1/stats?period=${period}`);
  },

  /**
   * Fetch weekly breakdown from the custom FitPress endpoint.
   */
  async getWeeklyData(): Promise<WeeklyResponse> {
    return wpFetch<WeeklyResponse>('/fitpress/v1/stats/weekly');
  },

  /**
   * Mark a workout as completed via the custom FitPress endpoint.
   */
  async completeWorkout(id: number): Promise<{ completed_at: string }> {
    return wpFetch(`/fitpress/v1/workouts/${id}/complete`, {
      method: 'POST',
      authenticated: true,
    });
  },
};

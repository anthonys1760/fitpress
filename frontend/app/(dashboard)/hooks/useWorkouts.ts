'use client';

/**
 * useWorkouts — Custom hook for fetching & managing workout data.
 *
 * Demonstrates:
 *   - Custom hook encapsulating fetch + cache + pagination logic
 *   - Cancelled-flag pattern immune to React Strict Mode double-mount
 *   - Debounced search to avoid excessive API calls
 *   - Optimistic UI updates for workout completion
 *   - Proper cleanup to prevent state updates on unmounted components
 */

import { useState, useEffect, useCallback } from 'react';
import { api, ApiError } from '@/lib/api-client';
import { useDashboard } from '../context/DashboardContext';
import type { Workout, PaginatedResponse } from '@/types';

interface UseWorkoutsReturn {
  workouts: Workout[];
  isLoading: boolean;
  error: string | null;
  pagination: {
    page: number;
    totalPages: number;
    total: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  goToPage: (page: number) => void;
  completeWorkout: (id: number) => Promise<void>;
  refetch: () => void;
}

/**
 * Debounce utility — delays invoking fn until after `delay` ms
 * have elapsed since the last invocation.
 */
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

export function useWorkouts(perPage = 10): UseWorkoutsReturn {
  const { filters } = useDashboard();

  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [paginationMeta, setPaginationMeta] = useState({
    total: 0,
    total_pages: 0,
  });
  const [refetchCount, setRefetchCount] = useState(0);

  // Debounce search input — wait 300ms after the user stops typing.
  const debouncedSearch = useDebounce(filters.search, 300);

  // Reset to page 1 when filters change.
  useEffect(() => {
    setPage(1);
  }, [filters.difficulty, debouncedSearch, filters.sort.field, filters.sort.direction]);

  useEffect(() => {
    let cancelled = false;

    // Wrap in an async IIFE so we can use the `cancelled` flag
    // after the await — this is immune to React Strict Mode's
    // double-mount because each closure gets its own flag.
    (async () => {
      setIsLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          page: String(page),
          per_page: String(perPage),
          sort: filters.sort.field,
          direction: filters.sort.direction,
        });

        if (filters.difficulty !== 'all') {
          params.set('difficulty', filters.difficulty);
        }
        if (debouncedSearch) {
          params.set('search', debouncedSearch);
        }

        const response = await api.get<PaginatedResponse<Workout>>(
          `/workouts?${params.toString()}`,
        );

        if (!cancelled) {
          setWorkouts(response.data);
          setPaginationMeta({
            total: response.pagination.total,
            total_pages: response.pagination.total_pages,
          });
        }
      } catch (err) {
        if (!cancelled) {
          const message = err instanceof ApiError
            ? err.message
            : 'Failed to load workouts. Please try again.';
          setError(message);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [page, perPage, filters.sort, filters.difficulty, debouncedSearch, refetchCount]);

  // ─── Optimistic workout completion ──────────────────────────
  const completeWorkout = useCallback(async (id: number) => {
    // Optimistic update — mark as completed in local state immediately.
    const previousWorkouts = [...workouts];
    setWorkouts((prev) =>
      prev.map((w) =>
        w.id === id ? { ...w, completed_at: new Date().toISOString() } : w,
      ),
    );

    try {
      await api.post(`/workouts/${id}/complete`, {});
    } catch {
      // Rollback on failure.
      setWorkouts(previousWorkouts);
      setError('Failed to complete workout. Please try again.');
    }
  }, [workouts]);

  // ─── Pagination helpers ─────────────────────────────────────
  const goToPage = useCallback((newPage: number) => {
    setPage(Math.max(1, Math.min(newPage, paginationMeta.total_pages)));
  }, [paginationMeta.total_pages]);

  return {
    workouts,
    isLoading,
    error,
    pagination: {
      page,
      totalPages: paginationMeta.total_pages,
      total: paginationMeta.total,
      hasNext: page < paginationMeta.total_pages,
      hasPrev: page > 1,
    },
    goToPage,
    completeWorkout,
    refetch: () => setRefetchCount((c) => c + 1),
  };
}

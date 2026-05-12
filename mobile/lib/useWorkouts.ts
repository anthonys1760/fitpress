/**
 * useWorkouts — React Native hook for fetching workout data.
 *
 * Uses the same cancelled-flag pattern as the Next.js frontend
 * to safely handle component unmounting during async operations.
 */

import { useState, useEffect, useCallback } from 'react';
import { fetchWorkouts as apiFetchWorkouts, completeWorkout as apiComplete } from './api';
import type { Workout } from './types';

interface UseWorkoutsReturn {
  workouts: Workout[];
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
  completeWorkout: (id: number) => Promise<void>;
}

export function useWorkouts(): UseWorkoutsReturn {
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refetchCount, setRefetchCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setIsLoading(true);
      setError(null);

      try {
        const data = await apiFetchWorkouts();

        if (!cancelled) {
          setWorkouts(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load workouts.',
          );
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
  }, [refetchCount]);

  const completeWorkout = useCallback(
    async (id: number) => {
      const previous = [...workouts];
      setWorkouts((prev) =>
        prev.map((w) =>
          w.id === id ? { ...w, completed_at: new Date().toISOString() } : w,
        ),
      );

      try {
        await apiComplete(id);
      } catch {
        setWorkouts(previous);
        setError('Failed to complete workout.');
      }
    },
    [workouts],
  );

  return {
    workouts,
    isLoading,
    error,
    refetch: () => setRefetchCount((c) => c + 1),
    completeWorkout,
  };
}

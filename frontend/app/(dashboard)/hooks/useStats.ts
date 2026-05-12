'use client';

/**
 * useStats — Custom hook for fetching aggregated fitness statistics.
 *
 * Demonstrates:
 *   - Separate hook for a distinct data concern (stats vs. workouts)
 *   - Automatic refetch when the period filter changes
 *   - Derived/computed state (trend calculations)
 *   - Stale-while-revalidate pattern using previous data
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { api, ApiError } from '@/lib/api-client';
import { useDashboard } from '../context/DashboardContext';
import type { StatsResponse, WeeklyDay } from '@/types';

interface UseStatsReturn {
  stats: StatsResponse | null;
  weeklyData: WeeklyDay[];
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useStats(): UseStatsReturn {
  const { filters } = useDashboard();

  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [weeklyData, setWeeklyData] = useState<WeeklyDay[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Keep previous data visible while revalidating (stale-while-revalidate).
  const previousStats = useRef<StatsResponse | null>(null);

  const fetchStats = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.get<{
        stats: StatsResponse;
        weekly: { days: WeeklyDay[] };
      }>(`/stats?period=${filters.period}`);

      previousStats.current = response.stats;
      setStats(response.stats);
      setWeeklyData(response.weekly.days);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Failed to load statistics.';
      setError(message);

      // Show stale data if available rather than blanking the UI.
      if (previousStats.current) {
        setStats(previousStats.current);
      }
    } finally {
      setIsLoading(false);
    }
  }, [filters.period]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return {
    stats,
    weeklyData,
    isLoading,
    error,
    refetch: fetchStats,
  };
}

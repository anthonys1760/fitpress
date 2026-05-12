'use client';

/**
 * StatsOverview — Renders the top-level stat cards and period selector.
 *
 * Demonstrates:
 *   - Consuming context via custom hook
 *   - Skeleton loading states for better perceived performance
 *   - Responsive grid layout with CSS modules / Tailwind
 *   - Accessible period toggle with proper ARIA attributes
 *   - Memoized child components to prevent unnecessary re-renders
 */

import { memo, type ReactNode } from 'react';
import { useDashboard } from '../context/DashboardContext';
import { useStats } from '../hooks/useStats';
import type { Period, StatCardProps } from '@/types';

// ─── Period Selector ────────────────────────────────────────

const periods: { value: Period; label: string }[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'all', label: 'All Time' },
];

function PeriodSelector() {
  const { filters, setPeriod } = useDashboard();

  return (
    <div className="flex gap-1 bg-gray-100 rounded-lg p-1" role="tablist" aria-label="Time period">
      {periods.map(({ value, label }) => (
        <button
          key={value}
          role="tab"
          aria-selected={filters.period === value}
          onClick={() => setPeriod(value)}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors
            ${filters.period === value
              ? 'bg-white text-indigo-600 shadow-sm'
              : 'text-gray-500 hover:text-gray-700'
            }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// ─── Stat Card ──────────────────────────────────────────────

const StatCard = memo(function StatCard({
  label,
  value,
  unit,
  icon,
  trend,
  isLoading,
}: StatCardProps) {
  if (isLoading) {
    return (
      <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 animate-pulse">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gray-200" />
          <div className="space-y-2 flex-1">
            <div className="h-6 bg-gray-200 rounded w-20" />
            <div className="h-4 bg-gray-100 rounded w-28" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center text-xl">
          {icon}
        </div>
        <div>
          <p className="text-2xl font-bold text-gray-900">
            {value.toLocaleString()}
            {unit && <span className="text-sm font-normal text-gray-500 ml-1">{unit}</span>}
          </p>
          <p className="text-sm text-gray-500">{label}</p>
        </div>
      </div>
      {trend && (
        <div className={`mt-3 text-xs font-medium flex items-center gap-1
          ${trend.direction === 'up' ? 'text-green-600' : trend.direction === 'down' ? 'text-red-500' : 'text-gray-400'}`}
        >
          <span>{trend.direction === 'up' ? '↑' : trend.direction === 'down' ? '↓' : '→'}</span>
          <span>{trend.percentage}% vs last period</span>
        </div>
      )}
    </div>
  );
});

// ─── Main Component ─────────────────────────────────────────

export default function StatsOverview() {
  const { stats, isLoading } = useStats();

  return (
    <section aria-labelledby="stats-heading">
      <div className="flex items-center justify-between mb-6">
        <h2 id="stats-heading" className="text-lg font-semibold text-gray-900">
          Dashboard Overview
        </h2>
        <PeriodSelector />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Workouts"
          value={stats?.total_workouts ?? 0}
          icon="🏃"
          isLoading={isLoading}
          trend={{ direction: 'up', percentage: 12 }}
        />
        <StatCard
          label="Calories Burned"
          value={stats?.total_calories ?? 0}
          unit="cal"
          icon="🔥"
          isLoading={isLoading}
          trend={{ direction: 'up', percentage: 8 }}
        />
        <StatCard
          label="Avg Duration"
          value={stats?.avg_duration_min ?? 0}
          unit="min"
          icon="⏱️"
          isLoading={isLoading}
          trend={{ direction: 'flat', percentage: 2 }}
        />
        <StatCard
          label="Avg Heart Rate"
          value={stats?.avg_heart_rate ?? 0}
          unit="bpm"
          icon="❤️"
          isLoading={isLoading}
          trend={{ direction: 'down', percentage: 3 }}
        />
      </div>
    </section>
  );
}

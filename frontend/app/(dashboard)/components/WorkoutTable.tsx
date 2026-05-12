'use client';

/**
 * WorkoutTable — Sortable, filterable, paginated data table.
 *
 * This is the most complex component in the dashboard. Demonstrates:
 *   - Controlled inputs synced with context state
 *   - Sortable column headers with visual sort indicators
 *   - Pagination controls with keyboard navigation
 *   - Optimistic UI updates (completing a workout)
 *   - Accessibility: proper table semantics, aria-sort, screen reader text
 *   - Compound component pattern for table header cells
 *   - useCallback for event handlers to maintain referential stability
 */

import { useCallback, type ChangeEvent } from 'react';
import { useDashboard } from '../context/DashboardContext';
import { useWorkouts } from '../hooks/useWorkouts';
import type { Workout, Difficulty, SortField, SortDirection } from '@/types';

// ─── Difficulty Badge ───────────────────────────────────────

const difficultyStyles: Record<Difficulty, string> = {
  easy: 'bg-green-100 text-green-700',
  moderate: 'bg-yellow-100 text-yellow-700',
  hard: 'bg-red-100 text-red-700',
};

function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${difficultyStyles[difficulty]}`}>
      {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}
    </span>
  );
}

// ─── Sortable Header Cell ───────────────────────────────────

interface SortableHeaderProps {
  label: string;
  field: SortField;
  currentSort: { field: SortField; direction: SortDirection };
  onSort: (field: SortField, direction: SortDirection) => void;
}

function SortableHeader({ label, field, currentSort, onSort }: SortableHeaderProps) {
  const isActive = currentSort.field === field;
  const nextDirection = isActive && currentSort.direction === 'desc' ? 'asc' : 'desc';

  const ariaSortValue = isActive
    ? currentSort.direction === 'asc' ? 'ascending' : 'descending'
    : 'none';

  return (
    <th
      scope="col"
      aria-sort={ariaSortValue}
      className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:text-gray-700 select-none"
      onClick={() => onSort(field, nextDirection)}
      onKeyDown={(e) => e.key === 'Enter' && onSort(field, nextDirection)}
      tabIndex={0}
      role="columnheader"
    >
      <span className="flex items-center gap-1">
        {label}
        <span className="text-gray-400" aria-hidden="true">
          {isActive ? (currentSort.direction === 'asc' ? '↑' : '↓') : '↕'}
        </span>
      </span>
    </th>
  );
}

// ─── Workout Row ────────────────────────────────────────────

interface WorkoutRowProps {
  workout: Workout;
  onComplete: (id: number) => void;
}

function WorkoutRow({ workout, onComplete }: WorkoutRowProps) {
  const isCompleted = !!workout.completed_at;

  return (
    <tr className="hover:bg-gray-50 transition-colors">
      <td className="px-4 py-4 whitespace-nowrap">
        <div>
          <p className="text-sm font-medium text-gray-900">{workout.title}</p>
          <p className="text-xs text-gray-500">
            {workout.exercises.length} exercises
          </p>
        </div>
      </td>
      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-700">
        {new Date(workout.date).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })}
      </td>
      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-700">
        {workout.duration_minutes} min
      </td>
      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-700">
        {workout.calories_burned.toLocaleString()} cal
      </td>
      <td className="px-4 py-4 whitespace-nowrap">
        <DifficultyBadge difficulty={workout.difficulty} />
      </td>
      <td className="px-4 py-4 whitespace-nowrap text-right">
        {isCompleted ? (
          <span className="inline-flex items-center gap-1 text-xs text-green-600 font-medium">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            Done
          </span>
        ) : (
          <button
            onClick={() => onComplete(workout.id)}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors px-3 py-1 rounded-md hover:bg-indigo-50"
          >
            Complete
          </button>
        )}
      </td>
    </tr>
  );
}

// ─── Filter Bar ─────────────────────────────────────────────

function FilterBar() {
  const { filters, setSearch, setDifficulty, resetFilters } = useDashboard();

  const handleSearchChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => setSearch(e.target.value),
    [setSearch],
  );

  const handleDifficultyChange = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) =>
      setDifficulty(e.target.value as Difficulty | 'all'),
    [setDifficulty],
  );

  const hasActiveFilters = filters.search || filters.difficulty !== 'all';

  return (
    <div className="flex flex-wrap items-center gap-3 mb-4">
      <div className="relative flex-1 min-w-[200px]">
        <input
          type="search"
          placeholder="Search workouts or exercises..."
          value={filters.search}
          onChange={handleSearchChange}
          className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          aria-label="Search workouts"
        />
        <svg
          className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </div>

      <select
        value={filters.difficulty}
        onChange={handleDifficultyChange}
        className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        aria-label="Filter by difficulty"
      >
        <option value="all">All Difficulties</option>
        <option value="easy">Easy</option>
        <option value="moderate">Moderate</option>
        <option value="hard">Hard</option>
      </select>

      {hasActiveFilters && (
        <button
          onClick={resetFilters}
          className="text-xs text-gray-500 hover:text-gray-700 underline"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}

// ─── Pagination ─────────────────────────────────────────────

interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  hasNext: boolean;
  hasPrev: boolean;
  onPageChange: (page: number) => void;
}

function Pagination({ page, totalPages, total, hasNext, hasPrev, onPageChange }: PaginationProps) {
  return (
    <div className="flex items-center justify-between border-t border-gray-100 pt-4 mt-4">
      <p className="text-sm text-gray-500">
        Showing page {page} of {totalPages} ({total} total workouts)
      </p>
      <div className="flex gap-2">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={!hasPrev}
          className="px-3 py-1.5 text-sm border border-gray-200 rounded-md disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
          aria-label="Previous page"
        >
          Previous
        </button>
        <button
          onClick={() => onPageChange(page + 1)}
          disabled={!hasNext}
          className="px-3 py-1.5 text-sm border border-gray-200 rounded-md disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
          aria-label="Next page"
        >
          Next
        </button>
      </div>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────

export default function WorkoutTable() {
  const { filters, setSort } = useDashboard();
  const { workouts, isLoading, error, pagination, goToPage, completeWorkout } = useWorkouts();

  const handleSort = useCallback(
    (field: SortField, direction: SortDirection) => setSort(field, direction),
    [setSort],
  );

  return (
    <section aria-labelledby="workouts-heading" className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
      <h2 id="workouts-heading" className="text-lg font-semibold text-gray-900 mb-4">
        Workouts
      </h2>

      <FilterBar />

      {error && (
        <div className="bg-red-50 text-red-700 rounded-lg p-3 mb-4 text-sm" role="alert">
          {error}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200" role="grid">
          <thead className="bg-gray-50">
            <tr>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Workout
              </th>
              <SortableHeader label="Date" field="date" currentSort={filters.sort} onSort={handleSort} />
              <SortableHeader label="Duration" field="duration" currentSort={filters.sort} onSort={handleSort} />
              <SortableHeader label="Calories" field="calories" currentSort={filters.sort} onSort={handleSort} />
              <SortableHeader label="Difficulty" field="difficulty" currentSort={filters.sort} onSort={handleSort} />
              <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-100">
            {isLoading ? (
              // Skeleton rows during loading.
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  {Array.from({ length: 6 }).map((_, j) => (
                    <td key={j} className="px-4 py-4">
                      <div className="h-4 bg-gray-200 rounded w-20" />
                    </td>
                  ))}
                </tr>
              ))
            ) : workouts.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-gray-500">
                  No workouts found matching your filters.
                </td>
              </tr>
            ) : (
              workouts.map((workout) => (
                <WorkoutRow
                  key={workout.id}
                  workout={workout}
                  onComplete={completeWorkout}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {!isLoading && pagination.total > 0 && (
        <Pagination {...pagination} onPageChange={goToPage} />
      )}
    </section>
  );
}

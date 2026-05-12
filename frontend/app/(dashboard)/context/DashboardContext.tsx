'use client';

/**
 * Dashboard Context — Centralized state management with useReducer.
 *
 * Demonstrates:
 *   - React Context + useReducer for complex state (preferred over
 *     prop-drilling for cross-component state in medium apps)
 *   - Discriminated union action types for type-safe dispatching
 *   - Memoized context value to prevent unnecessary re-renders
 *   - Clean separation of state shape, actions, and reducer logic
 */

import {
  createContext,
  useContext,
  useReducer,
  useMemo,
  useCallback,
  type ReactNode,
  type Dispatch,
} from 'react';

import type {
  DashboardFilters,
  DashboardAction,
  Period,
  Difficulty,
  SortField,
  SortDirection,
} from '@/types';

// ─── Initial State ──────────────────────────────────────────

const initialFilters: DashboardFilters = {
  period: 'month',
  difficulty: 'all',
  search: '',
  sort: {
    field: 'date',
    direction: 'desc',
  },
};

// ─── Reducer ────────────────────────────────────────────────

function dashboardReducer(
  state: DashboardFilters,
  action: DashboardAction,
): DashboardFilters {
  switch (action.type) {
    case 'SET_PERIOD':
      return { ...state, period: action.payload };

    case 'SET_DIFFICULTY':
      return { ...state, difficulty: action.payload };

    case 'SET_SEARCH':
      return { ...state, search: action.payload };

    case 'SET_SORT':
      return { ...state, sort: action.payload };

    case 'RESET_FILTERS':
      return initialFilters;

    default: {
      // Exhaustive check — TypeScript will error if a case is missing.
      const _exhaustive: never = action;
      return state;
    }
  }
}

// ─── Context Shape ──────────────────────────────────────────

interface DashboardContextValue {
  filters: DashboardFilters;
  dispatch: Dispatch<DashboardAction>;

  // Convenience setters (avoids raw dispatch in components).
  setPeriod: (period: Period) => void;
  setDifficulty: (difficulty: Difficulty | 'all') => void;
  setSearch: (search: string) => void;
  setSort: (field: SortField, direction: SortDirection) => void;
  resetFilters: () => void;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

// ─── Provider ───────────────────────────────────────────────

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [filters, dispatch] = useReducer(dashboardReducer, initialFilters);

  // Memoize convenience methods to maintain referential stability.
  const setPeriod = useCallback(
    (period: Period) => dispatch({ type: 'SET_PERIOD', payload: period }),
    [],
  );

  const setDifficulty = useCallback(
    (difficulty: Difficulty | 'all') =>
      dispatch({ type: 'SET_DIFFICULTY', payload: difficulty }),
    [],
  );

  const setSearch = useCallback(
    (search: string) => dispatch({ type: 'SET_SEARCH', payload: search }),
    [],
  );

  const setSort = useCallback(
    (field: SortField, direction: SortDirection) =>
      dispatch({ type: 'SET_SORT', payload: { field, direction } }),
    [],
  );

  const resetFilters = useCallback(
    () => dispatch({ type: 'RESET_FILTERS' }),
    [],
  );

  // Memoize the entire context value so consumers don't re-render
  // unless the filters object actually changes.
  const value = useMemo<DashboardContextValue>(
    () => ({
      filters,
      dispatch,
      setPeriod,
      setDifficulty,
      setSearch,
      setSort,
      resetFilters,
    }),
    [filters, setPeriod, setDifficulty, setSearch, setSort, resetFilters],
  );

  return (
    <DashboardContext.Provider value={value}>
      {children}
    </DashboardContext.Provider>
  );
}

// ─── Hook ───────────────────────────────────────────────────

/**
 * Access the dashboard context. Throws if used outside the provider
 * to catch wiring mistakes early during development.
 */
export function useDashboard(): DashboardContextValue {
  const context = useContext(DashboardContext);

  if (!context) {
    throw new Error(
      'useDashboard must be used within a <DashboardProvider>. ' +
      'Wrap your component tree with <DashboardProvider> in layout.tsx.',
    );
  }

  return context;
}

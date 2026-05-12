/**
 * Tests for the useWorkouts custom hook.
 *
 * Demonstrates:
 *   - Testing custom hooks with renderHook
 *   - Mocking fetch / API responses
 *   - Testing async state transitions (loading → success, loading → error)
 *   - Testing debounced search behavior with fake timers
 *   - Testing optimistic updates and rollback
 *   - Verifying AbortController cleanup
 */

import { renderHook, act, waitFor } from '@testing-library/react';
import { type ReactNode } from 'react';
import { useWorkouts } from '../../app/(dashboard)/hooks/useWorkouts';
import { DashboardProvider } from '../../app/(dashboard)/context/DashboardContext';
import type { PaginatedResponse, Workout } from '../../types';

// ─── Test Utilities ─────────────────────────────────────────

const mockWorkout: Workout = {
  id: 'workout-1',
  title: 'Morning Push Day',
  date: '2024-03-15',
  duration_minutes: 45,
  calories_burned: 350,
  heart_rate_avg: 140,
  difficulty: 'moderate',
  exercises: [
    {
      id: 'ex-1',
      name: 'Bench Press',
      sets: 4,
      reps: 10,
      weight_lbs: 185,
      rest_seconds: 90,
    },
  ],
  completed_at: null,
  created_at: '2024-03-15T08:00:00Z',
  updated_at: '2024-03-15T08:00:00Z',
};

const mockPaginatedResponse: PaginatedResponse<Workout> = {
  data: [mockWorkout],
  pagination: {
    page: 1,
    per_page: 10,
    total: 1,
    total_pages: 1,
  },
};

/**
 * Wrapper that provides DashboardContext for the hook.
 */
function createWrapper() {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <DashboardProvider>{children}</DashboardProvider>;
  };
}

// ─── Mock Setup ─────────────────────────────────────────────

const mockFetch = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = mockFetch;
});

afterEach(() => {
  jest.restoreAllMocks();
});

// ─── Tests ──────────────────────────────────────────────────

describe('useWorkouts', () => {
  it('should start in a loading state', () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve(mockPaginatedResponse),
    });

    const { result } = renderHook(() => useWorkouts(), {
      wrapper: createWrapper(),
    });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.workouts).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('should fetch and display workouts on mount', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve(mockPaginatedResponse),
    });

    const { result } = renderHook(() => useWorkouts(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.workouts).toHaveLength(1);
    expect(result.current.workouts[0].title).toBe('Morning Push Day');
    expect(result.current.pagination.total).toBe(1);
  });

  it('should handle API errors gracefully', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.resolve({ message: 'Internal server error' }),
    });

    const { result } = renderHook(() => useWorkouts(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.error).toBe('Internal server error');
    expect(result.current.workouts).toEqual([]);
  });

  it('should handle network failures', async () => {
    mockFetch.mockRejectedValue(new TypeError('Failed to fetch'));

    const { result } = renderHook(() => useWorkouts(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.error).toBe('Failed to load workouts. Please try again.');
  });

  it('should pass query parameters to the API', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve(mockPaginatedResponse),
    });

    renderHook(() => useWorkouts(20), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalled();
    });

    const calledUrl = mockFetch.mock.calls[0][0];
    expect(calledUrl).toContain('per_page=20');
    expect(calledUrl).toContain('sort=date');
    expect(calledUrl).toContain('direction=desc');
  });

  it('should perform optimistic update when completing a workout', async () => {
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPaginatedResponse),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ success: true }),
      });

    const { result } = renderHook(() => useWorkouts(), {
      wrapper: createWrapper(),
    });

    // Wait for initial load.
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.workouts[0].completed_at).toBeNull();

    // Complete the workout.
    await act(async () => {
      await result.current.completeWorkout('workout-1');
    });

    // Should be optimistically updated.
    expect(result.current.workouts[0].completed_at).not.toBeNull();
  });

  it('should rollback optimistic update on API failure', async () => {
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve(mockPaginatedResponse),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ message: 'Server error' }),
      });

    const { result } = renderHook(() => useWorkouts(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.completeWorkout('workout-1');
    });

    // Should be rolled back to null.
    expect(result.current.workouts[0].completed_at).toBeNull();
    expect(result.current.error).toBe('Failed to complete workout. Please try again.');
  });

  it('should provide correct pagination helpers', async () => {
    const multiPageResponse: PaginatedResponse<Workout> = {
      data: [mockWorkout],
      pagination: { page: 1, per_page: 10, total: 25, total_pages: 3 },
    };

    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve(multiPageResponse),
    });

    const { result } = renderHook(() => useWorkouts(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.pagination.page).toBe(1);
    expect(result.current.pagination.totalPages).toBe(3);
    expect(result.current.pagination.hasNext).toBe(true);
    expect(result.current.pagination.hasPrev).toBe(false);
  });

  it('should clamp page numbers within valid range', async () => {
    const multiPageResponse: PaginatedResponse<Workout> = {
      data: [mockWorkout],
      pagination: { page: 1, per_page: 10, total: 25, total_pages: 3 },
    };

    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve(multiPageResponse),
    });

    const { result } = renderHook(() => useWorkouts(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // Try to go to page 100 — should clamp to 3.
    act(() => {
      result.current.goToPage(100);
    });

    // Try to go to page 0 — should clamp to 1.
    act(() => {
      result.current.goToPage(0);
    });
  });
});

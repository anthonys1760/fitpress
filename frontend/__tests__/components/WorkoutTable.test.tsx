/**
 * Integration tests for the WorkoutTable component.
 *
 * Demonstrates:
 *   - Component rendering with providers (DashboardContext)
 *   - Testing user interactions (clicking sort headers, filters, pagination)
 *   - Asserting accessible DOM structure (table roles, aria attributes)
 *   - Testing loading and empty states
 *   - Mocking hook return values for isolated testing
 */

import { render, screen, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import WorkoutTable from '../../app/(dashboard)/components/WorkoutTable';
import { DashboardProvider } from '../../app/(dashboard)/context/DashboardContext';
import type { Workout } from '../../types';

// ─── Mock the useWorkouts hook ──────────────────────────────

const mockCompleteWorkout = jest.fn();
const mockGoToPage = jest.fn();
const mockRefetch = jest.fn();

const defaultWorkouts: Workout[] = [
  {
    id: '1',
    title: 'Morning Push Day',
    date: '2024-03-15',
    duration_minutes: 45,
    calories_burned: 350,
    heart_rate_avg: 140,
    difficulty: 'moderate',
    exercises: [
      { id: 'e1', name: 'Bench Press', sets: 4, reps: 10, weight_lbs: 185, rest_seconds: 90 },
      { id: 'e2', name: 'Overhead Press', sets: 3, reps: 8, weight_lbs: 135, rest_seconds: 90 },
    ],
    completed_at: null,
    created_at: '2024-03-15T08:00:00Z',
    updated_at: '2024-03-15T08:00:00Z',
  },
  {
    id: '2',
    title: 'Leg Day Blast',
    date: '2024-03-14',
    duration_minutes: 60,
    calories_burned: 500,
    heart_rate_avg: 155,
    difficulty: 'hard',
    exercises: [
      { id: 'e3', name: 'Barbell Squat', sets: 5, reps: 5, weight_lbs: 315, rest_seconds: 180 },
    ],
    completed_at: '2024-03-14T10:00:00Z',
    created_at: '2024-03-14T08:00:00Z',
    updated_at: '2024-03-14T10:00:00Z',
  },
];

let mockUseWorkoutsReturn = {
  workouts: defaultWorkouts,
  isLoading: false,
  error: null as string | null,
  pagination: {
    page: 1,
    totalPages: 3,
    total: 25,
    hasNext: true,
    hasPrev: false,
  },
  goToPage: mockGoToPage,
  completeWorkout: mockCompleteWorkout,
  refetch: mockRefetch,
};

jest.mock('../../app/(dashboard)/hooks/useWorkouts', () => ({
  useWorkouts: () => mockUseWorkoutsReturn,
}));

// ─── Test Helpers ───────────────────────────────────────────

function renderTable() {
  return render(
    <DashboardProvider>
      <WorkoutTable />
    </DashboardProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUseWorkoutsReturn = {
    workouts: defaultWorkouts,
    isLoading: false,
    error: null,
    pagination: {
      page: 1,
      totalPages: 3,
      total: 25,
      hasNext: true,
      hasPrev: false,
    },
    goToPage: mockGoToPage,
    completeWorkout: mockCompleteWorkout,
    refetch: mockRefetch,
  };
});

// ─── Tests ──────────────────────────────────────────────────

describe('WorkoutTable', () => {
  describe('Rendering', () => {
    it('renders the section heading', () => {
      renderTable();
      expect(screen.getByRole('heading', { name: /workouts/i })).toBeInTheDocument();
    });

    it('renders a table with proper structure', () => {
      renderTable();
      const table = screen.getByRole('grid');
      expect(table).toBeInTheDocument();

      // Check column headers.
      expect(screen.getByText('Workout')).toBeInTheDocument();
      expect(screen.getByText('Date')).toBeInTheDocument();
      expect(screen.getByText('Duration')).toBeInTheDocument();
      expect(screen.getByText('Calories')).toBeInTheDocument();
      expect(screen.getByText('Difficulty')).toBeInTheDocument();
      expect(screen.getByText('Status')).toBeInTheDocument();
    });

    it('renders workout rows with correct data', () => {
      renderTable();
      expect(screen.getByText('Morning Push Day')).toBeInTheDocument();
      expect(screen.getByText('Leg Day Blast')).toBeInTheDocument();
      expect(screen.getByText('350 cal')).toBeInTheDocument();
      expect(screen.getByText('45 min')).toBeInTheDocument();
    });

    it('renders difficulty badges with correct styling', () => {
      renderTable();
      expect(screen.getByText('Moderate')).toBeInTheDocument();
      expect(screen.getByText('Hard')).toBeInTheDocument();
    });

    it('shows exercise count for each workout', () => {
      renderTable();
      expect(screen.getByText('2 exercises')).toBeInTheDocument();
      expect(screen.getByText('1 exercises')).toBeInTheDocument();
    });
  });

  describe('Completion Status', () => {
    it('shows "Complete" button for incomplete workouts', () => {
      renderTable();
      const completeButton = screen.getByRole('button', { name: /complete/i });
      expect(completeButton).toBeInTheDocument();
    });

    it('shows "Done" indicator for completed workouts', () => {
      renderTable();
      expect(screen.getByText('Done')).toBeInTheDocument();
    });

    it('calls completeWorkout when Complete button is clicked', async () => {
      renderTable();
      const user = userEvent.setup();

      const completeButton = screen.getByRole('button', { name: /complete/i });
      await user.click(completeButton);

      expect(mockCompleteWorkout).toHaveBeenCalledWith('1');
    });
  });

  describe('Filter Bar', () => {
    it('renders search input', () => {
      renderTable();
      expect(screen.getByLabelText(/search workouts/i)).toBeInTheDocument();
    });

    it('renders difficulty filter dropdown', () => {
      renderTable();
      expect(screen.getByLabelText(/filter by difficulty/i)).toBeInTheDocument();
    });

    it('shows "Clear filters" button when filters are active', async () => {
      renderTable();
      const user = userEvent.setup();

      const searchInput = screen.getByLabelText(/search workouts/i);
      await user.type(searchInput, 'bench');

      expect(screen.getByText(/clear filters/i)).toBeInTheDocument();
    });
  });

  describe('Sorting', () => {
    it('sortable headers have correct aria-sort attributes', () => {
      renderTable();

      // Date is the default sort column (desc).
      const dateHeader = screen.getByText('Date').closest('th');
      expect(dateHeader).toHaveAttribute('aria-sort', 'descending');

      // Other columns should be "none".
      const caloriesHeader = screen.getByText('Calories').closest('th');
      expect(caloriesHeader).toHaveAttribute('aria-sort', 'none');
    });

    it('sortable headers are keyboard accessible', () => {
      renderTable();
      const caloriesHeader = screen.getByText('Calories').closest('th');
      expect(caloriesHeader).toHaveAttribute('tabindex', '0');
    });
  });

  describe('Pagination', () => {
    it('renders pagination info', () => {
      renderTable();
      expect(screen.getByText(/showing page 1 of 3/i)).toBeInTheDocument();
      expect(screen.getByText(/25 total workouts/i)).toBeInTheDocument();
    });

    it('disables Previous button on first page', () => {
      renderTable();
      const prevButton = screen.getByLabelText(/previous page/i);
      expect(prevButton).toBeDisabled();
    });

    it('enables Next button when more pages exist', () => {
      renderTable();
      const nextButton = screen.getByLabelText(/next page/i);
      expect(nextButton).not.toBeDisabled();
    });

    it('calls goToPage when Next is clicked', async () => {
      renderTable();
      const user = userEvent.setup();

      await user.click(screen.getByLabelText(/next page/i));
      expect(mockGoToPage).toHaveBeenCalledWith(2);
    });
  });

  describe('Loading State', () => {
    it('renders skeleton rows while loading', () => {
      mockUseWorkoutsReturn.isLoading = true;
      mockUseWorkoutsReturn.workouts = [];

      renderTable();

      // Should not show any real workout data.
      expect(screen.queryByText('Morning Push Day')).not.toBeInTheDocument();
    });
  });

  describe('Empty State', () => {
    it('shows empty message when no workouts match filters', () => {
      mockUseWorkoutsReturn.workouts = [];
      mockUseWorkoutsReturn.pagination.total = 0;

      renderTable();
      expect(screen.getByText(/no workouts found matching your filters/i)).toBeInTheDocument();
    });
  });

  describe('Error State', () => {
    it('displays error message with alert role', () => {
      mockUseWorkoutsReturn.error = 'Failed to load workouts';

      renderTable();
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent('Failed to load workouts');
    });
  });
});

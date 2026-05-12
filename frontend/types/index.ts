/**
 * Shared TypeScript types for the FitPress Next.js frontend.
 *
 * These types mirror the WordPress REST API response shapes
 * from the FitPress plugin's custom endpoints and CPT.
 */

// ─── Domain Models ──────────────────────────────────────────

export type Difficulty = 'easy' | 'moderate' | 'hard';

export interface Exercise {
  id: string;
  name: string;
  sets: number;
  reps: number;
  weight_lbs: number;
  rest_seconds: number;
}

/**
 * Maps to the fp_workout custom post type returned by WP REST API.
 * WordPress fields (id, title.rendered, date, meta.*) are normalized
 * into a cleaner shape by the API client.
 */
export interface Workout {
  id: number;
  title: string;
  date: string;
  duration_minutes: number;
  calories_burned: number;
  heart_rate_avg: number;
  difficulty: Difficulty;
  exercises: Exercise[];
  completed_at: string | null;
  excerpt: string;
}

// ─── WordPress REST API Response Shapes ─────────────────────

/** Raw WP REST API post shape before normalization. */
export interface WPWorkoutRaw {
  id: number;
  title: { rendered: string };
  date: string;
  excerpt: { rendered: string };
  meta: {
    fp_duration_minutes: number;
    fp_calories_burned: number;
    fp_heart_rate_avg: number;
    fp_difficulty: Difficulty;
    fp_exercises: string; // JSON-encoded
    fp_workout_date: string;
    fp_completed_at?: string;
  };
}

/** Response shape from GET /fitpress/v1/stats */
export interface StatsResponse {
  period: string;
  total_workouts: number;
  total_duration_min: number;
  total_calories: number;
  avg_duration_min: number;
  avg_calories: number;
  avg_heart_rate: number;
  difficulty_breakdown: Record<Difficulty, number>;
}

/** Response shape from GET /fitpress/v1/stats/weekly */
export interface WeeklyDay {
  day: string;
  date: string;
  workouts: number;
  calories: number;
  duration: number;
}

export interface WeeklyResponse {
  week_of: string;
  days: WeeklyDay[];
}

// ─── Component Props ────────────────────────────────────────

export interface StatCardProps {
  label: string;
  value: number;
  unit?: string;
  icon: React.ReactNode;
  trend?: {
    direction: 'up' | 'down' | 'flat';
    percentage: number;
  };
  isLoading?: boolean;
}

// ─── State Management ───────────────────────────────────────

export type Period = 'week' | 'month' | 'year' | 'all';
export type SortField = 'date' | 'calories' | 'duration' | 'difficulty';
export type SortDirection = 'asc' | 'desc';

export interface DashboardFilters {
  period: Period;
  difficulty: Difficulty | 'all';
  search: string;
  sort: {
    field: SortField;
    direction: SortDirection;
  };
}

// ─── API Response Shapes ────────────────────────────────────

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

export type DashboardAction =
  | { type: 'SET_PERIOD'; payload: Period }
  | { type: 'SET_DIFFICULTY'; payload: Difficulty | 'all' }
  | { type: 'SET_SEARCH'; payload: string }
  | { type: 'SET_SORT'; payload: { field: SortField; direction: SortDirection } }
  | { type: 'RESET_FILTERS' };

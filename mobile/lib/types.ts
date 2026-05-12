/**
 * Shared types for the FitPress mobile app.
 * Mirrors the frontend/types/index.ts but only the subset needed here.
 */

export type Difficulty = 'easy' | 'moderate' | 'hard';

export interface Exercise {
  id: string;
  name: string;
  sets: number;
  reps: number;
  weight_lbs: number;
  rest_seconds: number;
}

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

/** Raw WP REST API shape before normalization. */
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
    fp_exercises: string;
    fp_workout_date: string;
    fp_completed_at?: string;
  };
}

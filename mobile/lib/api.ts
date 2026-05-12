/**
 * WordPress REST API client for the React Native app.
 *
 * Connects directly to the WordPress REST API (no BFF proxy needed
 * since the mobile app handles auth itself via Application Passwords).
 *
 * For the interview demo, the API_URL points to Local by Flywheel.
 * In production, you'd swap this for the live WordPress domain.
 */

import type { Workout, WPWorkoutRaw } from './types';

// ─── Configuration ──────────────────────────────────────────

const API_URL = 'http://fitpress-dev.local/wp-json';
const USERNAME = 'admin';
const PASSWORD = 'Yfgl lcAN 0sxu w4PS LadN eSrj';
const AUTH_HEADER =
  'Basic ' + btoa(`${USERNAME}:${PASSWORD}`);

// ─── Normalizer ─────────────────────────────────────────────

function normalizeWorkout(raw: WPWorkoutRaw): Workout {
  let exercises = [];
  try {
    exercises = JSON.parse(raw.meta.fp_exercises || '[]');
  } catch {
    exercises = [];
  }

  return {
    id: raw.id,
    title: raw.title.rendered,
    date: raw.meta.fp_workout_date || raw.date.split('T')[0],
    duration_minutes: raw.meta.fp_duration_minutes,
    calories_burned: raw.meta.fp_calories_burned,
    heart_rate_avg: raw.meta.fp_heart_rate_avg,
    difficulty: raw.meta.fp_difficulty || 'moderate',
    exercises,
    completed_at: raw.meta.fp_completed_at || null,
    excerpt: raw.excerpt.rendered.replace(/<[^>]*>/g, '').trim(),
  };
}

// ─── API Methods ────────────────────────────────────────────

export async function fetchWorkouts(
  signal?: AbortSignal,
): Promise<Workout[]> {
  const url = `${API_URL}/wp/v2/workouts?per_page=50&orderby=date&order=desc&_embed`;

  const response = await fetch(url, {
    headers: { Authorization: AUTH_HEADER },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch workouts: ${response.status}`);
  }

  const raw: WPWorkoutRaw[] = await response.json();
  return raw.map(normalizeWorkout);
}

export async function completeWorkout(id: number): Promise<void> {
  const url = `${API_URL}/fitpress/v1/workouts/${id}/complete`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: AUTH_HEADER,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to complete workout: ${response.status}`);
  }
}

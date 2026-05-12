/**
 * API Route Tests for /api/workouts.
 *
 * Demonstrates testing Next.js API routes by:
 *   - Constructing NextRequest objects with query params
 *   - Asserting response status codes and JSON bodies
 *   - Testing validation (invalid params return 400)
 *   - Testing pagination, sorting, and filtering logic
 */

import { NextRequest } from 'next/server';
import { GET } from '../../app/api/workouts/route';

// ─── Helpers ────────────────────────────────────────────────

function createRequest(params: Record<string, string> = {}): NextRequest {
  const url = new URL('http://localhost:3000/api/workouts');
  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });
  return new NextRequest(url);
}

// ─── Tests ──────────────────────────────────────────────────

describe('GET /api/workouts', () => {
  it('returns 200 with paginated workout data', async () => {
    const response = await GET(createRequest());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toHaveProperty('data');
    expect(body).toHaveProperty('pagination');
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.pagination).toMatchObject({
      page: 1,
      per_page: 10,
    });
  });

  it('respects per_page parameter', async () => {
    const response = await GET(createRequest({ per_page: '5' }));
    const body = await response.json();

    expect(body.data.length).toBeLessThanOrEqual(5);
    expect(body.pagination.per_page).toBe(5);
  });

  it('clamps per_page to maximum of 50', async () => {
    const response = await GET(createRequest({ per_page: '100' }));
    const body = await response.json();

    expect(body.pagination.per_page).toBe(50);
  });

  it('clamps page to minimum of 1', async () => {
    const response = await GET(createRequest({ page: '-5' }));
    const body = await response.json();

    expect(body.pagination.page).toBe(1);
  });

  it('returns 400 for invalid difficulty filter', async () => {
    const response = await GET(createRequest({ difficulty: 'impossible' }));

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.message).toContain('Invalid difficulty');
  });

  it('filters workouts by difficulty', async () => {
    const response = await GET(createRequest({ difficulty: 'hard' }));
    const body = await response.json();

    expect(response.status).toBe(200);
    body.data.forEach((workout: { difficulty: string }) => {
      expect(workout.difficulty).toBe('hard');
    });
  });

  it('filters workouts by search term', async () => {
    const response = await GET(createRequest({ search: 'leg' }));
    const body = await response.json();

    expect(response.status).toBe(200);
    // All results should match the search term in title or exercises.
    body.data.forEach((workout: { title: string; exercises: { name: string }[] }) => {
      const titleMatch = workout.title.toLowerCase().includes('leg');
      const exerciseMatch = workout.exercises.some((e) =>
        e.name.toLowerCase().includes('leg'),
      );
      expect(titleMatch || exerciseMatch).toBe(true);
    });
  });

  it('sorts workouts by calories descending', async () => {
    const response = await GET(
      createRequest({ sort: 'calories', direction: 'desc', per_page: '50' }),
    );
    const body = await response.json();

    for (let i = 1; i < body.data.length; i++) {
      expect(body.data[i - 1].calories_burned).toBeGreaterThanOrEqual(
        body.data[i].calories_burned,
      );
    }
  });

  it('sorts workouts by date ascending', async () => {
    const response = await GET(
      createRequest({ sort: 'date', direction: 'asc', per_page: '50' }),
    );
    const body = await response.json();

    for (let i = 1; i < body.data.length; i++) {
      const prevDate = new Date(body.data[i - 1].date).getTime();
      const currDate = new Date(body.data[i].date).getTime();
      expect(prevDate).toBeLessThanOrEqual(currDate);
    }
  });

  it('includes correct pagination metadata', async () => {
    const response = await GET(createRequest({ page: '1', per_page: '5' }));
    const body = await response.json();

    expect(body.pagination).toMatchObject({
      page: 1,
      per_page: 5,
    });
    expect(body.pagination.total).toBeGreaterThan(0);
    expect(body.pagination.total_pages).toBe(
      Math.ceil(body.pagination.total / 5),
    );
  });

  it('returns empty data for page beyond total pages', async () => {
    const response = await GET(createRequest({ page: '9999' }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toEqual([]);
  });

  it('sets appropriate Cache-Control header', async () => {
    const response = await GET(createRequest());

    expect(response.headers.get('Cache-Control')).toBe('private, max-age=60');
  });

  it('returns workouts with expected shape', async () => {
    const response = await GET(createRequest({ per_page: '1' }));
    const body = await response.json();

    const workout = body.data[0];
    expect(workout).toHaveProperty('id');
    expect(workout).toHaveProperty('title');
    expect(workout).toHaveProperty('date');
    expect(workout).toHaveProperty('duration_minutes');
    expect(workout).toHaveProperty('calories_burned');
    expect(workout).toHaveProperty('heart_rate_avg');
    expect(workout).toHaveProperty('difficulty');
    expect(workout).toHaveProperty('exercises');
    expect(Array.isArray(workout.exercises)).toBe(true);
  });
});

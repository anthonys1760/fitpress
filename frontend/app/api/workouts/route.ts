/**
 * API Route: GET /api/workouts
 *
 * Backend-for-Frontend (BFF) proxy that fetches workouts from the WordPress
 * REST API and normalizes them for the React frontend. This pattern keeps
 * WordPress auth credentials on the server and provides a clean API shape.
 *
 * In a real deployment, this also enables:
 *   - Server-side caching with Next.js ISR
 *   - Hiding WordPress infrastructure from the client
 *   - Additional transforms or aggregations
 */

import { NextRequest, NextResponse } from 'next/server';
import { wpApi, WPApiError } from '@/lib/wp-client';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;

    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const perPage = Math.min(50, Math.max(1, parseInt(searchParams.get('per_page') || '10', 10)));
    const search = searchParams.get('search') || '';
    const difficulty = searchParams.get('difficulty') || 'all';
    const orderby = searchParams.get('sort') || 'date';
    const order = searchParams.get('direction') || 'desc';

    // Map frontend sort fields to WP REST API orderby values.
    const wpOrderby = orderby === 'calories' || orderby === 'duration'
      ? 'date' // WP doesn't support meta ordering via REST; use date as fallback.
      : orderby;

    const result = await wpApi.getWorkouts({
      page,
      perPage,
      search,
      difficulty,
      orderby: wpOrderby,
      order,
    });

    // Client-side sort for fields WP can't sort natively.
    if (orderby === 'calories' || orderby === 'duration') {
      const field = orderby === 'calories' ? 'calories_burned' : 'duration_minutes';
      const multiplier = order === 'asc' ? 1 : -1;
      result.workouts.sort((a, b) => multiplier * (a[field] - b[field]));
    }

    return NextResponse.json({
      data: result.workouts,
      pagination: {
        page,
        per_page: perPage,
        total: result.total,
        total_pages: result.totalPages,
      },
    }, {
      headers: { 'Cache-Control': 'private, max-age=30' },
    });
  } catch (error) {
    console.error('[BFF] GET /api/workouts error:', error);

    if (error instanceof WPApiError) {
      return NextResponse.json(
        { message: error.message, code: error.code },
        { status: error.status },
      );
    }

    return NextResponse.json(
      { message: 'Failed to fetch workouts from WordPress' },
      { status: 502 },
    );
  }
}

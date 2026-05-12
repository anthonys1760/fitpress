/**
 * API Route: GET /api/stats
 *
 * BFF proxy that fetches aggregated stats and weekly data from the
 * FitPress custom REST endpoints in WordPress.
 */

import { NextRequest, NextResponse } from 'next/server';
import { wpApi, WPApiError } from '@/lib/wp-client';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const period = searchParams.get('period') || 'month';

    const validPeriods = ['week', 'month', 'year', 'all'];
    if (!validPeriods.includes(period)) {
      return NextResponse.json(
        { message: `Invalid period: ${period}. Must be one of: ${validPeriods.join(', ')}` },
        { status: 400 },
      );
    }

    // Fetch both in parallel from WordPress.
    const [stats, weekly] = await Promise.all([
      wpApi.getStats(period),
      wpApi.getWeeklyData(),
    ]);

    return NextResponse.json(
      { stats, weekly },
      { headers: { 'Cache-Control': 'private, max-age=30' } },
    );
  } catch (error) {
    console.error('[BFF] GET /api/stats error:', error);

    if (error instanceof WPApiError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status },
      );
    }

    return NextResponse.json(
      { message: 'Failed to fetch stats from WordPress' },
      { status: 502 },
    );
  }
}

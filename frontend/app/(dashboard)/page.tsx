/**
 * Dashboard Page — Main entry point composing all dashboard widgets.
 *
 * This is a Server Component by default. The child components that
 * need interactivity are marked 'use client' individually, keeping
 * the server-rendered shell as lean as possible.
 */

import StatsOverview from './components/StatsOverview';
import WeeklyChart from './components/WeeklyChart';
import WorkoutTable from './components/WorkoutTable';

export const metadata = {
  title: 'FitPress Dashboard | Your Fitness at a Glance',
  description: 'Track your workouts, monitor calories, and view your fitness progress over time.',
};

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <StatsOverview />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <WeeklyChart />
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Stats</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">Streak</span>
              <span className="text-sm font-semibold text-gray-900">12 days 🔥</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">This Week Goal</span>
              <div className="flex items-center gap-2">
                <div className="w-24 h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-500 rounded-full" style={{ width: '72%' }} />
                </div>
                <span className="text-xs text-gray-500">72%</span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">Favorite Exercise</span>
              <span className="text-sm font-medium text-gray-900">Bench Press</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">Personal Best</span>
              <span className="text-sm font-medium text-gray-900">725 cal/session</span>
            </div>
          </div>
        </div>
      </div>

      <WorkoutTable />
    </div>
  );
}

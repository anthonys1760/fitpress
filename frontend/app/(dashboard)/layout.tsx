/**
 * Dashboard Layout — Wraps all dashboard pages with the context provider.
 *
 * Uses Next.js App Router route groups: (dashboard) keeps the layout
 * scoped without affecting the URL structure.
 */

import { DashboardProvider } from './context/DashboardContext';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardProvider>
      <div className="min-h-screen bg-gray-50">
        <header className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-2xl" aria-hidden="true">🏋️</span>
                <h1 className="text-xl font-bold text-gray-900">FitPress Dashboard</h1>
              </div>
              <nav aria-label="User menu">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-sm font-medium text-indigo-600">
                    AS
                  </div>
                </div>
              </nav>
            </div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>
      </div>
    </DashboardProvider>
  );
}

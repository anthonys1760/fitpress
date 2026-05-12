'use client';

/**
 * WeeklyChart — Interactive SVG bar chart for weekly workout data.
 *
 * Demonstrates:
 *   - Building a responsive data visualization without a charting library
 *   - useState for hover/tooltip interactions
 *   - useMemo for expensive derived calculations
 *   - CSS transitions on SVG elements for smooth animations
 *   - Proper SVG accessibility (role, aria-label, title elements)
 */

import { useState, useMemo } from 'react';
import { useStats } from '../hooks/useStats';
import type { WeeklyDay } from '@/types';

// ─── Chart Constants ────────────────────────────────────────

const CHART_CONFIG = {
  width: 600,
  height: 200,
  padding: { top: 20, right: 20, bottom: 40, left: 50 },
  barRadius: 6,
  colors: {
    bar: '#4F46E5',
    barHover: '#4338CA',
    gridLine: '#E5E7EB',
    label: '#6B7280',
    tooltip: '#111827',
  },
} as const;

// ─── Tooltip ────────────────────────────────────────────────

interface TooltipData {
  x: number;
  y: number;
  day: WeeklyDay;
}

function ChartTooltip({ data }: { data: TooltipData }) {
  return (
    <g transform={`translate(${data.x}, ${data.y - 12})`}>
      <rect
        x={-50}
        y={-36}
        width={100}
        height={32}
        rx={6}
        fill={CHART_CONFIG.colors.tooltip}
        opacity={0.9}
      />
      <text
        textAnchor="middle"
        y={-16}
        fill="white"
        fontSize={11}
        fontWeight={600}
      >
        {data.day.calories.toLocaleString()} cal
      </text>
      {/* Tooltip arrow */}
      <polygon
        points="-6,-4 6,-4 0,4"
        fill={CHART_CONFIG.colors.tooltip}
        opacity={0.9}
      />
    </g>
  );
}

// ─── Y-Axis Labels ──────────────────────────────────────────

function YAxisLabels({ maxValue, chartArea }: { maxValue: number; chartArea: { top: number; bottom: number; left: number } }) {
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <g>
      {ticks.map((tick) => {
        const y = chartArea.bottom - tick * (chartArea.bottom - chartArea.top);
        const value = Math.round(tick * maxValue);

        return (
          <g key={tick}>
            <line
              x1={chartArea.left}
              y1={y}
              x2={CHART_CONFIG.width - CHART_CONFIG.padding.right}
              y2={y}
              stroke={CHART_CONFIG.colors.gridLine}
              strokeDasharray={tick > 0 ? '4,4' : 'none'}
            />
            <text
              x={chartArea.left - 8}
              y={y + 4}
              textAnchor="end"
              fill={CHART_CONFIG.colors.label}
              fontSize={10}
            >
              {value}
            </text>
          </g>
        );
      })}
    </g>
  );
}

// ─── Main Chart Component ───────────────────────────────────

export default function WeeklyChart() {
  const { weeklyData, isLoading } = useStats();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // ─── Derived layout calculations (memoized) ─────────────
  const chartLayout = useMemo(() => {
    const { width, height, padding } = CHART_CONFIG;

    const chartArea = {
      top: padding.top,
      bottom: height - padding.bottom,
      left: padding.left,
      right: width - padding.right,
    };

    const chartWidth = chartArea.right - chartArea.left;
    const chartHeight = chartArea.bottom - chartArea.top;
    const maxValue = Math.max(...(weeklyData?.map((d) => d.calories) ?? [0]), 100);
    const barCount = weeklyData?.length ?? 7;
    const barWidth = Math.min(48, (chartWidth / barCount) * 0.6);
    const barGap = (chartWidth - barWidth * barCount) / (barCount + 1);

    return { chartArea, chartWidth, chartHeight, maxValue, barWidth, barGap, barCount };
  }, [weeklyData]);

  // ─── Loading State ──────────────────────────────────────
  if (isLoading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="h-6 bg-gray-200 rounded w-32 mb-4 animate-pulse" />
        <div className="h-[200px] bg-gray-100 rounded animate-pulse" />
      </div>
    );
  }

  if (!weeklyData?.length) {
    return null;
  }

  const { chartArea, maxValue, barWidth, barGap } = chartLayout;

  return (
    <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">This Week</h2>

      <svg
        viewBox={`0 0 ${CHART_CONFIG.width} ${CHART_CONFIG.height}`}
        className="w-full h-auto"
        role="img"
        aria-label="Bar chart showing calories burned each day this week"
      >
        <YAxisLabels maxValue={maxValue} chartArea={chartArea} />

        {weeklyData.map((day, i) => {
          const barHeight = maxValue > 0
            ? (day.calories / maxValue) * (chartArea.bottom - chartArea.top)
            : 0;
          const x = chartArea.left + barGap + i * (barWidth + barGap);
          const y = chartArea.bottom - barHeight;
          const isHovered = hoveredIndex === i;

          return (
            <g
              key={day.day}
              onMouseEnter={() => setHoveredIndex(i)}
              onMouseLeave={() => setHoveredIndex(null)}
              style={{ cursor: 'pointer' }}
            >
              <title>{`${day.day}: ${day.calories} calories, ${day.workouts} workout(s)`}</title>

              {/* Bar */}
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={CHART_CONFIG.barRadius}
                fill={isHovered ? CHART_CONFIG.colors.barHover : CHART_CONFIG.colors.bar}
                opacity={isHovered ? 1 : 0.85}
                style={{ transition: 'all 0.15s ease' }}
              />

              {/* Day label */}
              <text
                x={x + barWidth / 2}
                y={chartArea.bottom + 20}
                textAnchor="middle"
                fill={CHART_CONFIG.colors.label}
                fontSize={11}
                fontWeight={isHovered ? 600 : 400}
              >
                {day.day}
              </text>

              {/* Workout count dot */}
              {day.workouts > 0 && (
                <circle
                  cx={x + barWidth / 2}
                  cy={chartArea.bottom + 32}
                  r={3}
                  fill={CHART_CONFIG.colors.bar}
                  opacity={0.6}
                />
              )}

              {/* Hover tooltip */}
              {isHovered && (
                <ChartTooltip data={{ x: x + barWidth / 2, y, day }} />
              )}
            </g>
          );
        })}
      </svg>
    </section>
  );
}

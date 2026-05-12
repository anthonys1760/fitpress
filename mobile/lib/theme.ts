/**
 * Design tokens for the FitPress mobile app.
 *
 * Mirrors the indigo/white palette from the Next.js dashboard
 * so the mobile and web experiences feel cohesive.
 */

export const colors = {
  background: '#F9FAFB',
  surface: '#FFFFFF',
  surfaceHover: '#F3F4F6',
  border: '#E5E7EB',
  borderStrong: '#D1D5DB',

  textPrimary: '#111827',
  textSecondary: '#6B7280',
  textMuted: '#9CA3AF',

  indigo50: '#EEF2FF',
  indigo100: '#E0E7FF',
  indigo500: '#6366F1',
  indigo600: '#4F46E5',
  indigo700: '#4338CA',

  green50: '#F0FDF4',
  green100: '#DCFCE7',
  green600: '#16A34A',
  green700: '#15803D',

  yellow50: '#FEFCE8',
  yellow100: '#FEF9C3',
  yellow600: '#CA8A04',
  yellow700: '#A16207',

  red50: '#FEF2F2',
  red100: '#FEE2E2',
  red600: '#DC2626',
  red700: '#B91C1C',

  white: '#FFFFFF',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const fontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 22,
  xxl: 28,
};

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24,
  pill: 999,
};

export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
} as const;

export const difficultyColor = {
  easy: { bg: colors.green50, text: colors.green700, border: colors.green100 },
  moderate: { bg: colors.yellow50, text: colors.yellow700, border: colors.yellow100 },
  hard: { bg: colors.red50, text: colors.red700, border: colors.red100 },
} as const;

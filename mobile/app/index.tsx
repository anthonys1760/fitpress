/**
 * WorkoutListScreen — Main screen showing all workouts in a FlatList.
 *
 * Demonstrates:
 *   - FlatList with pull-to-refresh
 *   - Pressable cards with navigation to detail screen
 *   - Difficulty badges with semantic colors
 *   - Loading skeleton and error states
 *   - Optimistic completion toggle
 */

import { useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useWorkouts } from '../lib/useWorkouts';
import { colors, spacing, fontSize, radius, shadows, difficultyColor } from '../lib/theme';
import type { Workout, Difficulty } from '../lib/types';

// ─── Difficulty Badge ───────────────────────────────────────

function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  const style = difficultyColor[difficulty];
  return (
    <View style={[styles.badge, { backgroundColor: style.bg, borderColor: style.border }]}>
      <Text style={[styles.badgeText, { color: style.text }]}>
        {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}
      </Text>
    </View>
  );
}

// ─── Stat Pill ──────────────────────────────────────────────

function StatPill({ icon, value }: { icon: string; value: string }) {
  return (
    <View style={styles.statPill}>
      <Ionicons name={icon as any} size={14} color={colors.textSecondary} />
      <Text style={styles.statPillText}>{value}</Text>
    </View>
  );
}

// ─── Workout Card ───────────────────────────────────────────

interface WorkoutCardProps {
  workout: Workout;
  onPress: () => void;
  onComplete: () => void;
}

function WorkoutCard({ workout, onPress, onComplete }: WorkoutCardProps) {
  const isCompleted = !!workout.completed_at;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onPress}
    >
      {/* Header row */}
      <View style={styles.cardHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {workout.title}
          </Text>
          <Text style={styles.cardDate}>
            {new Date(workout.date).toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}
          </Text>
        </View>
        <DifficultyBadge difficulty={workout.difficulty} />
      </View>

      {/* Stats row */}
      <View style={styles.statsRow}>
        <StatPill icon="time-outline" value={`${workout.duration_minutes} min`} />
        <StatPill icon="flame-outline" value={`${workout.calories_burned} cal`} />
        <StatPill icon="heart-outline" value={`${workout.heart_rate_avg} bpm`} />
        <StatPill icon="barbell-outline" value={`${workout.exercises.length} exercises`} />
      </View>

      {/* Footer */}
      <View style={styles.cardFooter}>
        {isCompleted ? (
          <View style={styles.completedBadge}>
            <Ionicons name="checkmark-circle" size={16} color={colors.green600} />
            <Text style={styles.completedText}>Completed</Text>
          </View>
        ) : (
          <Pressable style={styles.completeButton} onPress={onComplete}>
            <Ionicons name="checkmark" size={14} color={colors.white} />
            <Text style={styles.completeButtonText}>Mark Complete</Text>
          </Pressable>
        )}
        <View style={styles.chevron}>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </View>
      </View>
    </Pressable>
  );
}

// ─── Main Screen ────────────────────────────────────────────

export default function WorkoutListScreen() {
  const router = useRouter();
  const { workouts, isLoading, error, refetch, completeWorkout } = useWorkouts();

  const handlePress = useCallback(
    (workout: Workout) => {
      router.push({
        pathname: '/workout/[id]',
        params: { id: workout.id.toString(), data: JSON.stringify(workout) },
      });
    },
    [router],
  );

  const renderItem = useCallback(
    ({ item }: { item: Workout }) => (
      <WorkoutCard
        workout={item}
        onPress={() => handlePress(item)}
        onComplete={() => completeWorkout(item.id)}
      />
    ),
    [handlePress, completeWorkout],
  );

  if (isLoading && workouts.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.indigo500} />
        <Text style={styles.loadingText}>Loading workouts...</Text>
      </View>
    );
  }

  if (error && workouts.length === 0) {
    return (
      <View style={styles.center}>
        <Ionicons name="cloud-offline-outline" size={48} color={colors.textMuted} />
        <Text style={styles.errorTitle}>Connection Error</Text>
        <Text style={styles.errorMessage}>{error}</Text>
        <Pressable style={styles.retryButton} onPress={refetch}>
          <Text style={styles.retryText}>Try Again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <FlatList
      data={workouts}
      keyExtractor={(item) => item.id.toString()}
      renderItem={renderItem}
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isLoading}
          onRefresh={refetch}
          tintColor={colors.indigo500}
        />
      }
      ListEmptyComponent={
        <View style={styles.center}>
          <Ionicons name="fitness-outline" size={48} color={colors.textMuted} />
          <Text style={styles.emptyText}>No workouts yet</Text>
        </View>
      }
    />
  );
}

// ─── Styles ─────────────────────────────────────────────────

const styles = StyleSheet.create({
  list: {
    padding: spacing.md,
    gap: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },

  // Card
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  cardPressed: {
    backgroundColor: colors.surfaceHover,
    transform: [{ scale: 0.98 }],
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  cardDate: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },

  // Badge
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
  },

  // Stats
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  statPillText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    fontWeight: '500',
  },

  // Footer
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  completedText: {
    fontSize: fontSize.sm,
    color: colors.green600,
    fontWeight: '500',
  },
  completeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.indigo600,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.sm,
  },
  completeButtonText: {
    fontSize: fontSize.xs,
    color: colors.white,
    fontWeight: '600',
  },
  chevron: {
    opacity: 0.5,
  },

  // States
  loadingText: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  errorTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: spacing.sm,
  },
  errorMessage: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.md,
    backgroundColor: colors.indigo600,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
  },
  retryText: {
    fontSize: fontSize.md,
    fontWeight: '600',
    color: colors.white,
  },
  emptyText: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
});

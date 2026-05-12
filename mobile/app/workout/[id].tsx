/**
 * WorkoutDetailScreen — Displays full workout info with exercise breakdown.
 *
 * Demonstrates:
 *   - Dynamic route params with Expo Router (file-based [id].tsx)
 *   - Passing serialized data between screens
 *   - Structured layout for exercise details
 *   - Completion action with optimistic UI feedback
 *   - ScrollView with sticky header behavior
 */

import { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Alert,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { completeWorkout } from '../../lib/api';
import { colors, spacing, fontSize, radius, shadows, difficultyColor } from '../../lib/theme';
import type { Workout, Exercise, Difficulty } from '../../lib/types';

// ─── Sub-components ─────────────────────────────────────────

function StatBlock({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.statBlock}>
      <View style={styles.statIconWrap}>
        <Ionicons name={icon as any} size={20} color={colors.indigo600} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function ExerciseRow({ exercise, index }: { exercise: Exercise; index: number }) {
  return (
    <View style={styles.exerciseRow}>
      <View style={styles.exerciseNumber}>
        <Text style={styles.exerciseNumberText}>{index + 1}</Text>
      </View>
      <View style={styles.exerciseInfo}>
        <Text style={styles.exerciseName}>{exercise.name}</Text>
        <Text style={styles.exerciseMeta}>
          {exercise.sets} sets × {exercise.reps} reps
          {exercise.weight_lbs > 0 ? ` • ${exercise.weight_lbs} lbs` : ' • Bodyweight'}
        </Text>
      </View>
      <View style={styles.restBadge}>
        <Text style={styles.restText}>{exercise.rest_seconds}s rest</Text>
      </View>
    </View>
  );
}

// ─── Main Screen ────────────────────────────────────────────

export default function WorkoutDetailScreen() {
  const params = useLocalSearchParams<{ id: string; data: string }>();
  const workout: Workout = JSON.parse(params.data || '{}');

  const [isCompleted, setIsCompleted] = useState(!!workout.completed_at);
  const [isCompleting, setIsCompleting] = useState(false);

  const diffStyle = difficultyColor[workout.difficulty] || difficultyColor.moderate;

  const handleComplete = useCallback(async () => {
    if (isCompleted || isCompleting) return;

    setIsCompleting(true);
    setIsCompleted(true); // Optimistic

    try {
      await completeWorkout(workout.id);
    } catch {
      setIsCompleted(false);
      Alert.alert('Error', 'Failed to mark workout as complete. Please try again.');
    } finally {
      setIsCompleting(false);
    }
  }, [workout.id, isCompleted, isCompleting]);

  // Compute totals from exercises
  const totalSets = workout.exercises.reduce((sum, e) => sum + e.sets, 0);
  const totalReps = workout.exercises.reduce((sum, e) => sum + (e.sets * e.reps), 0);
  const totalVolume = workout.exercises.reduce(
    (sum, e) => sum + (e.sets * e.reps * e.weight_lbs),
    0,
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero section */}
      <View style={styles.hero}>
        <View style={styles.heroHeader}>
          <Text style={styles.heroTitle}>{workout.title}</Text>
          <View style={[styles.diffBadge, { backgroundColor: diffStyle.bg, borderColor: diffStyle.border }]}>
            <Text style={[styles.diffText, { color: diffStyle.text }]}>
              {workout.difficulty.charAt(0).toUpperCase() + workout.difficulty.slice(1)}
            </Text>
          </View>
        </View>
        <Text style={styles.heroDate}>
          {new Date(workout.date).toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          })}
        </Text>
        {workout.excerpt ? (
          <Text style={styles.excerpt}>{workout.excerpt}</Text>
        ) : null}
      </View>

      {/* Stats grid */}
      <View style={styles.statsGrid}>
        <StatBlock icon="time-outline" label="Duration" value={`${workout.duration_minutes} min`} />
        <StatBlock icon="flame-outline" label="Calories" value={`${workout.calories_burned}`} />
        <StatBlock icon="heart-outline" label="Avg HR" value={`${workout.heart_rate_avg} bpm`} />
        <StatBlock icon="barbell-outline" label="Volume" value={`${totalVolume.toLocaleString()} lbs`} />
      </View>

      {/* Exercise summary */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{workout.exercises.length}</Text>
          <Text style={styles.summaryLabel}>Exercises</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{totalSets}</Text>
          <Text style={styles.summaryLabel}>Total Sets</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{totalReps}</Text>
          <Text style={styles.summaryLabel}>Total Reps</Text>
        </View>
      </View>

      {/* Exercises list */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Exercises</Text>
        <View style={styles.exerciseList}>
          {workout.exercises.map((exercise, i) => (
            <ExerciseRow key={exercise.id || i} exercise={exercise} index={i} />
          ))}
          {workout.exercises.length === 0 && (
            <Text style={styles.emptyExercises}>No exercises recorded.</Text>
          )}
        </View>
      </View>

      {/* Complete button */}
      <Pressable
        style={[
          styles.completeAction,
          isCompleted && styles.completeActionDone,
        ]}
        onPress={handleComplete}
        disabled={isCompleted}
      >
        <Ionicons
          name={isCompleted ? 'checkmark-circle' : 'checkmark-circle-outline'}
          size={22}
          color={isCompleted ? colors.green700 : colors.white}
        />
        <Text
          style={[
            styles.completeActionText,
            isCompleted && styles.completeActionTextDone,
          ]}
        >
          {isCompleted ? 'Workout Completed' : 'Mark as Complete'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

// ─── Styles ─────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },

  // Hero
  hero: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  heroTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    color: colors.textPrimary,
    flex: 1,
  },
  heroDate: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  excerpt: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    lineHeight: 22,
    marginTop: spacing.xs,
  },
  diffBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  diffText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
  },

  // Stats
  statsGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statBlock: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.sm,
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.indigo50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statValue: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  statLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },

  // Summary
  summaryRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    color: colors.indigo600,
  },
  summaryLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  summaryDivider: {
    width: 1,
    height: 32,
    backgroundColor: colors.border,
  },

  // Exercises
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  exerciseList: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  exerciseNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.indigo50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  exerciseNumberText: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.indigo600,
  },
  exerciseInfo: {
    flex: 1,
    gap: 2,
  },
  exerciseName: {
    fontSize: fontSize.md,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  exerciseMeta: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  restBadge: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  restText: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    fontWeight: '500',
  },
  emptyExercises: {
    padding: spacing.lg,
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: fontSize.md,
  },

  // Complete
  completeAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.indigo600,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    ...shadows.md,
  },
  completeActionDone: {
    backgroundColor: colors.green50,
    borderWidth: 1,
    borderColor: colors.green100,
    ...shadows.sm,
  },
  completeActionText: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: colors.white,
  },
  completeActionTextDone: {
    color: colors.green700,
  },
});

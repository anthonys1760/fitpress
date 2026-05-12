/**
 * Root layout — Configures the navigation stack for the app.
 *
 * Uses Expo Router's file-based routing with a native stack navigator.
 * The workout detail screen slides in from the right (default iOS/Android behavior).
 */

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack>
        <Stack.Screen
          name="index"
          options={{ title: 'FitPress' }}
        />
        <Stack.Screen
          name="workout/[id]"
          options={{ title: 'Workout Details' }}
        />
      </Stack>
    </>
  );
}

/**
 * Quick seed script — populates fp_exercises meta on existing workout posts.
 * Run from the frontend directory: node scripts/seed-exercises.js
 */

const WP_API_URL = 'http://fitpress-dev.local/wp-json';
const USERNAME = 'admin';
const PASSWORD = 'Yfgl lcAN 0sxu w4PS LadN eSrj';
const AUTH = 'Basic ' + Buffer.from(`${USERNAME}:${PASSWORD}`).toString('base64');

const exercisePool = [
  { name: 'Barbell Squat', sets: 4, reps: 8, weight_lbs: 185, rest_seconds: 90 },
  { name: 'Bench Press', sets: 4, reps: 10, weight_lbs: 155, rest_seconds: 90 },
  { name: 'Deadlift', sets: 3, reps: 5, weight_lbs: 225, rest_seconds: 120 },
  { name: 'Overhead Press', sets: 3, reps: 8, weight_lbs: 95, rest_seconds: 60 },
  { name: 'Pull-ups', sets: 3, reps: 10, weight_lbs: 0, rest_seconds: 60 },
  { name: 'Bent-over Row', sets: 4, reps: 10, weight_lbs: 135, rest_seconds: 60 },
  { name: 'Lunges', sets: 3, reps: 12, weight_lbs: 40, rest_seconds: 60 },
  { name: 'Plank', sets: 3, reps: 1, weight_lbs: 0, rest_seconds: 45 },
  { name: 'Dumbbell Curl', sets: 3, reps: 12, weight_lbs: 30, rest_seconds: 45 },
  { name: 'Tricep Dips', sets: 3, reps: 15, weight_lbs: 0, rest_seconds: 45 },
  { name: 'Leg Press', sets: 4, reps: 10, weight_lbs: 270, rest_seconds: 90 },
  { name: 'Cable Fly', sets: 3, reps: 12, weight_lbs: 25, rest_seconds: 45 },
  { name: 'Romanian Deadlift', sets: 3, reps: 10, weight_lbs: 155, rest_seconds: 60 },
  { name: 'Lat Pulldown', sets: 3, reps: 12, weight_lbs: 120, rest_seconds: 60 },
  { name: 'Calf Raises', sets: 4, reps: 15, weight_lbs: 90, rest_seconds: 30 },
];

function pickRandom(arr, count) {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

async function main() {
  const res = await fetch(`${WP_API_URL}/wp/v2/workouts?per_page=50`, {
    headers: { Authorization: AUTH },
  });
  if (!res.ok) {
    console.error('Failed to fetch workouts:', res.status, await res.text());
    return;
  }
  const workouts = await res.json();
  console.log(`Found ${workouts.length} workouts\n`);

  for (const w of workouts) {
    const exerciseCount = 3 + Math.floor(Math.random() * 4); // 3–6 exercises
    const exercises = pickRandom(exercisePool, exerciseCount).map((e) => ({
      ...e,
      id: Math.random().toString(36).slice(2, 10),
    }));

    const updateRes = await fetch(`${WP_API_URL}/wp/v2/workouts/${w.id}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: AUTH,
      },
      body: JSON.stringify({ meta: { fp_exercises: JSON.stringify(exercises) } }),
    });

    if (updateRes.ok) {
      console.log(`  ✓ ${w.title.rendered}: ${exercises.length} exercises`);
    } else {
      console.error(`  ✗ ${w.title.rendered}: ${updateRes.status}`);
    }
  }
  console.log('\nDone! Reload the Next.js dashboard to see the updates.');
}

main();

<?php
/**
 * Integration tests for the FitPress REST API endpoints.
 *
 * Uses the WP_UnitTestCase framework that ships with WordPress core.
 * Run with: phpunit --configuration phpunit.xml
 *
 * @package FitPress\Tests
 */

namespace FitPress\Tests;

use WP_REST_Request;
use WP_REST_Server;

class Test_REST_API extends \WP_UnitTestCase {

	/** @var WP_REST_Server */
	private $server;

	/** @var int Test user ID. */
	private $user_id;

	/**
	 * Set up each test — register routes and create a test user.
	 */
	public function set_up(): void {
		parent::set_up();

		// Spin up the REST server.
		global $wp_rest_server;
		$this->server = $wp_rest_server = new WP_REST_Server();
		do_action( 'rest_api_init' );

		// Create a test user with edit_posts capability.
		$this->user_id = $this->factory()->user->create( [
			'role' => 'editor',
		] );
	}

	public function tear_down(): void {
		global $wp_rest_server;
		$wp_rest_server = null;
		parent::tear_down();
	}

	// ─── Helper: create a workout post with meta ────────────────

	private function create_workout( array $meta = [], int $author = 0 ): int {
		$author = $author ?: $this->user_id;

		$post_id = $this->factory()->post->create( [
			'post_type'   => 'fp_workout',
			'post_status' => 'publish',
			'post_author' => $author,
			'post_title'  => 'Test Workout',
		] );

		$defaults = [
			'fp_duration_minutes' => 45,
			'fp_calories_burned'  => 350,
			'fp_heart_rate_avg'   => 140,
			'fp_difficulty'       => 'moderate',
			'fp_workout_date'     => gmdate( 'Y-m-d' ),
		];

		foreach ( array_merge( $defaults, $meta ) as $key => $value ) {
			update_post_meta( $post_id, $key, $value );
		}

		return $post_id;
	}

	// ─── /fitpress/v1/stats ─────────────────────────────────────

	public function test_stats_returns_401_for_unauthenticated_users(): void {
		$request  = new WP_REST_Request( 'GET', '/fitpress/v1/stats' );
		$response = $this->server->dispatch( $request );

		$this->assertEquals( 401, $response->get_status() );
	}

	public function test_stats_returns_aggregated_data(): void {
		wp_set_current_user( $this->user_id );

		$this->create_workout( [ 'fp_calories_burned' => 300 ] );
		$this->create_workout( [ 'fp_calories_burned' => 500 ] );

		$request = new WP_REST_Request( 'GET', '/fitpress/v1/stats' );
		$request->set_param( 'period', 'all' );

		$response = $this->server->dispatch( $request );
		$data     = $response->get_data();

		$this->assertEquals( 200, $response->get_status() );
		$this->assertEquals( 2, $data['total_workouts'] );
		$this->assertEquals( 800, $data['total_calories'] );
		$this->assertArrayHasKey( 'difficulty_breakdown', $data );
	}

	public function test_stats_respects_period_filter(): void {
		wp_set_current_user( $this->user_id );

		// Recent workout.
		$this->create_workout( [
			'fp_calories_burned' => 200,
			'fp_workout_date'    => gmdate( 'Y-m-d' ),
		] );

		// Old workout — posted 2 years ago.
		$old_id = $this->create_workout( [
			'fp_calories_burned' => 999,
		] );
		wp_update_post( [
			'ID'        => $old_id,
			'post_date' => gmdate( 'Y-m-d H:i:s', strtotime( '-2 years' ) ),
		] );

		$request = new WP_REST_Request( 'GET', '/fitpress/v1/stats' );
		$request->set_param( 'period', 'month' );

		$response = $this->server->dispatch( $request );
		$data     = $response->get_data();

		$this->assertEquals( 1, $data['total_workouts'] );
		$this->assertEquals( 200, $data['total_calories'] );
	}

	// ─── /fitpress/v1/stats/weekly ──────────────────────────────

	public function test_weekly_returns_seven_days(): void {
		wp_set_current_user( $this->user_id );

		$request  = new WP_REST_Request( 'GET', '/fitpress/v1/stats/weekly' );
		$response = $this->server->dispatch( $request );
		$data     = $response->get_data();

		$this->assertEquals( 200, $response->get_status() );
		$this->assertCount( 7, $data['days'] );
		$this->assertArrayHasKey( 'week_of', $data );
	}

	// ─── /fitpress/v1/leaderboard ───────────────────────────────

	public function test_leaderboard_returns_ranked_users(): void {
		wp_set_current_user( $this->user_id );

		$user_a = $this->factory()->user->create( [ 'role' => 'editor' ] );
		$user_b = $this->factory()->user->create( [ 'role' => 'editor' ] );

		// User A: 1000 total cals.
		$this->create_workout( [ 'fp_calories_burned' => 600 ], $user_a );
		$this->create_workout( [ 'fp_calories_burned' => 400 ], $user_a );

		// User B: 300 total cals.
		$this->create_workout( [ 'fp_calories_burned' => 300 ], $user_b );

		$request = new WP_REST_Request( 'GET', '/fitpress/v1/leaderboard' );
		$request->set_param( 'limit', 10 );

		$response = $this->server->dispatch( $request );
		$data     = $response->get_data();

		$this->assertEquals( 200, $response->get_status() );
		$this->assertGreaterThanOrEqual( 2, count( $data['leaderboard'] ) );

		// First entry should have the highest calories.
		$this->assertGreaterThanOrEqual(
			$data['leaderboard'][1]['total_calories'],
			$data['leaderboard'][0]['total_calories']
		);
	}

	// ─── POST /fitpress/v1/workouts/:id/complete ────────────────

	public function test_complete_workout_sets_meta(): void {
		wp_set_current_user( $this->user_id );

		$post_id = $this->create_workout();

		$request  = new WP_REST_Request( 'POST', "/fitpress/v1/workouts/{$post_id}/complete" );
		$response = $this->server->dispatch( $request );
		$data     = $response->get_data();

		$this->assertEquals( 200, $response->get_status() );
		$this->assertEquals( $post_id, $data['id'] );
		$this->assertNotEmpty( $data['completed_at'] );

		// Verify meta was actually saved.
		$saved = get_post_meta( $post_id, 'fp_completed_at', true );
		$this->assertNotEmpty( $saved );
	}

	public function test_complete_workout_returns_404_for_invalid_id(): void {
		wp_set_current_user( $this->user_id );

		$request  = new WP_REST_Request( 'POST', '/fitpress/v1/workouts/99999/complete' );
		$response = $this->server->dispatch( $request );

		$this->assertEquals( 404, $response->get_status() );
	}

	public function test_complete_workout_prevents_other_users(): void {
		$other_user = $this->factory()->user->create( [ 'role' => 'subscriber' ] );
		wp_set_current_user( $other_user );

		$post_id = $this->create_workout(); // Owned by $this->user_id.

		$request  = new WP_REST_Request( 'POST', "/fitpress/v1/workouts/{$post_id}/complete" );
		$response = $this->server->dispatch( $request );

		$this->assertEquals( 403, $response->get_status() );
	}

	// ─── Meta sanitization ──────────────────────────────────────

	public function test_difficulty_meta_rejects_invalid_values(): void {
		$post_id = $this->create_workout( [
			'fp_difficulty' => 'extreme', // Not in allowed list.
		] );

		$saved = get_post_meta( $post_id, 'fp_difficulty', true );
		$this->assertEquals( 'moderate', $saved ); // Falls back to default.
	}

	public function test_exercises_meta_rejects_invalid_json(): void {
		$post_id = $this->create_workout( [
			'fp_exercises' => 'not-valid-json{{{',
		] );

		$saved = get_post_meta( $post_id, 'fp_exercises', true );
		$this->assertEquals( '[]', $saved ); // Falls back to empty array.
	}
}

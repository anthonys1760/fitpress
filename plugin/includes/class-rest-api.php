<?php
/**
 * Custom REST API endpoints for workout statistics and summaries.
 *
 * While WordPress automatically provides CRUD endpoints for the CPT via show_in_rest,
 * these custom endpoints demonstrate building purpose-built API routes for
 * aggregated data the frontend needs.
 *
 * @package FitPress
 */

namespace FitPress;

defined( 'ABSPATH' ) || exit;

class REST_API {

	/** REST namespace. */
	public const NAMESPACE = 'fitpress/v1';

	/**
	 * Hook into WordPress.
	 */
	public function register(): void {
		add_action( 'rest_api_init', [ $this, 'register_routes' ] );
	}

	/**
	 * Register custom REST routes.
	 */
	public function register_routes(): void {
		// GET /fitpress/v1/stats — Aggregated workout statistics.
		register_rest_route( self::NAMESPACE, '/stats', [
			'methods'             => \WP_REST_Server::READABLE,
			'callback'            => [ $this, 'get_stats' ],
			'permission_callback' => [ $this, 'check_read_permission' ],
			'args'                => [
				'period' => [
					'type'              => 'string',
					'enum'              => [ 'week', 'month', 'year', 'all' ],
					'default'           => 'month',
					'sanitize_callback' => 'sanitize_text_field',
				],
				'user_id' => [
					'type'              => 'integer',
					'default'           => 0,
					'sanitize_callback' => 'absint',
				],
			],
		] );

		// GET /fitpress/v1/stats/weekly — Day-by-day breakdown for charts.
		register_rest_route( self::NAMESPACE, '/stats/weekly', [
			'methods'             => \WP_REST_Server::READABLE,
			'callback'            => [ $this, 'get_weekly_breakdown' ],
			'permission_callback' => [ $this, 'check_read_permission' ],
		] );

		// GET /fitpress/v1/leaderboard — Top users by total calories burned.
		register_rest_route( self::NAMESPACE, '/leaderboard', [
			'methods'             => \WP_REST_Server::READABLE,
			'callback'            => [ $this, 'get_leaderboard' ],
			'permission_callback' => [ $this, 'check_read_permission' ],
			'args'                => [
				'limit' => [
					'type'              => 'integer',
					'default'           => 10,
					'minimum'           => 1,
					'maximum'           => 50,
					'sanitize_callback' => 'absint',
				],
			],
		] );

		// POST /fitpress/v1/workouts/:id/complete — Mark a workout as completed.
		register_rest_route( self::NAMESPACE, '/workouts/(?P<id>\d+)/complete', [
			'methods'             => \WP_REST_Server::CREATABLE,
			'callback'            => [ $this, 'complete_workout' ],
			'permission_callback' => [ $this, 'check_write_permission' ],
			'args'                => [
				'id' => [
					'type'              => 'integer',
					'required'          => true,
					'sanitize_callback' => 'absint',
				],
			],
		] );
	}

	/**
	 * Permission check for read endpoints.
	 *
	 * Returns true for all requests so the decoupled Next.js frontend
	 * can fetch stats without requiring authentication. Write endpoints
	 * (like completing a workout) still require auth via check_write_permission.
	 *
	 * @param \WP_REST_Request $request The incoming request.
	 * @return bool
	 */
	public function check_read_permission( \WP_REST_Request $request ): bool {
		return true;
	}

	/**
	 * Permission check — must be able to edit posts.
	 *
	 * @param \WP_REST_Request $request The incoming request.
	 * @return bool|\WP_Error
	 */
	public function check_write_permission( \WP_REST_Request $request ) {
		if ( ! current_user_can( 'edit_posts' ) ) {
			return new \WP_Error(
				'fitpress_forbidden',
				__( 'You do not have permission to perform this action.', 'fitpress' ),
				[ 'status' => 403 ]
			);
		}
		return true;
	}

	/**
	 * GET /stats — Return aggregated workout statistics for the given period.
	 *
	 * @param \WP_REST_Request $request The incoming request.
	 * @return \WP_REST_Response
	 */
	public function get_stats( \WP_REST_Request $request ): \WP_REST_Response {
		$period  = $request->get_param( 'period' );
		$user_id = $request->get_param( 'user_id' ) ?: get_current_user_id();

		$date_query = $this->build_date_query( $period );

		$query_args = [
			'post_type'      => Post_Type::SLUG,
			'post_status'    => 'publish',
			'posts_per_page' => -1,
			'author'         => $user_id,
			'fields'         => 'ids',
		];

		if ( $date_query ) {
			$query_args['date_query'] = $date_query;
		}

		$posts = get_posts( $query_args );

		$total_duration = 0;
		$total_calories = 0;
		$total_heart_rate = 0;
		$difficulty_counts = [ 'easy' => 0, 'moderate' => 0, 'hard' => 0 ];

		foreach ( $posts as $post_id ) {
			$total_duration   += (int) get_post_meta( $post_id, 'fp_duration_minutes', true );
			$total_calories   += (int) get_post_meta( $post_id, 'fp_calories_burned', true );
			$total_heart_rate += (int) get_post_meta( $post_id, 'fp_heart_rate_avg', true );

			$difficulty = get_post_meta( $post_id, 'fp_difficulty', true ) ?: 'moderate';
			if ( isset( $difficulty_counts[ $difficulty ] ) ) {
				$difficulty_counts[ $difficulty ]++;
			}
		}

		$workout_count = count( $posts );

		return rest_ensure_response( [
			'period'             => $period,
			'total_workouts'     => $workout_count,
			'total_duration_min' => $total_duration,
			'total_calories'     => $total_calories,
			'avg_duration_min'   => $workout_count > 0 ? round( $total_duration / $workout_count ) : 0,
			'avg_calories'       => $workout_count > 0 ? round( $total_calories / $workout_count ) : 0,
			'avg_heart_rate'     => $workout_count > 0 ? round( $total_heart_rate / $workout_count ) : 0,
			'difficulty_breakdown' => $difficulty_counts,
		] );
	}

	/**
	 * GET /stats/weekly — Return a day-by-day breakdown of workouts for the current week.
	 *
	 * Useful for rendering bar charts or sparklines in the Gutenberg block.
	 *
	 * @param \WP_REST_Request $request The incoming request.
	 * @return \WP_REST_Response
	 */
	public function get_weekly_breakdown( \WP_REST_Request $request ): \WP_REST_Response {
		$user_id = get_current_user_id();
		$today   = new \DateTimeImmutable( 'now', wp_timezone() );
		$start   = $today->modify( 'monday this week' );
		$days    = [];

		for ( $i = 0; $i < 7; $i++ ) {
			$day       = $start->modify( "+{$i} days" );
			$day_label = $day->format( 'D' );
			$day_date  = $day->format( 'Y-m-d' );

			$posts = get_posts( [
				'post_type'      => Post_Type::SLUG,
				'post_status'    => 'publish',
				'author'         => $user_id,
				'posts_per_page' => -1,
				'fields'         => 'ids',
				'meta_query'     => [
					[
						'key'     => 'fp_workout_date',
						'value'   => $day_date,
						'compare' => '=',
					],
				],
			] );

			$calories = 0;
			$duration = 0;
			foreach ( $posts as $post_id ) {
				$calories += (int) get_post_meta( $post_id, 'fp_calories_burned', true );
				$duration += (int) get_post_meta( $post_id, 'fp_duration_minutes', true );
			}

			$days[] = [
				'day'      => $day_label,
				'date'     => $day_date,
				'workouts' => count( $posts ),
				'calories' => $calories,
				'duration' => $duration,
			];
		}

		return rest_ensure_response( [
			'week_of' => $start->format( 'Y-m-d' ),
			'days'    => $days,
		] );
	}

	/**
	 * GET /leaderboard — Top users ranked by total calories burned.
	 *
	 * @param \WP_REST_Request $request The incoming request.
	 * @return \WP_REST_Response
	 */
	public function get_leaderboard( \WP_REST_Request $request ): \WP_REST_Response {
		global $wpdb;

		$limit = $request->get_param( 'limit' );

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery
		$results = $wpdb->get_results(
			$wpdb->prepare(
				"SELECT p.post_author AS user_id,
				        SUM( CAST( pm.meta_value AS UNSIGNED ) ) AS total_calories,
				        COUNT( DISTINCT p.ID ) AS workout_count
				 FROM {$wpdb->posts} p
				 INNER JOIN {$wpdb->postmeta} pm ON p.ID = pm.post_id
				 WHERE p.post_type = %s
				   AND p.post_status = 'publish'
				   AND pm.meta_key = 'fp_calories_burned'
				 GROUP BY p.post_author
				 ORDER BY total_calories DESC
				 LIMIT %d",
				Post_Type::SLUG,
				$limit
			)
		);

		$leaderboard = array_map( function ( $row ) {
			$user = get_userdata( (int) $row->user_id );
			return [
				'user_id'        => (int) $row->user_id,
				'display_name'   => $user ? $user->display_name : __( 'Unknown', 'fitpress' ),
				'avatar_url'     => get_avatar_url( (int) $row->user_id, [ 'size' => 96 ] ),
				'total_calories' => (int) $row->total_calories,
				'workout_count'  => (int) $row->workout_count,
			];
		}, $results ?: [] );

		return rest_ensure_response( [
			'leaderboard' => $leaderboard,
		] );
	}

	/**
	 * POST /workouts/:id/complete — Mark a workout as completed with a timestamp.
	 *
	 * @param \WP_REST_Request $request The incoming request.
	 * @return \WP_REST_Response|\WP_Error
	 */
	public function complete_workout( \WP_REST_Request $request ) {
		$post_id = $request->get_param( 'id' );
		$post    = get_post( $post_id );

		if ( ! $post || Post_Type::SLUG !== $post->post_type ) {
			return new \WP_Error(
				'fitpress_not_found',
				__( 'Workout not found.', 'fitpress' ),
				[ 'status' => 404 ]
			);
		}

		if ( (int) $post->post_author !== get_current_user_id() && ! current_user_can( 'edit_others_posts' ) ) {
			return new \WP_Error(
				'fitpress_forbidden',
				__( 'You can only complete your own workouts.', 'fitpress' ),
				[ 'status' => 403 ]
			);
		}

		$completed_at = current_time( 'mysql' );
		update_post_meta( $post_id, 'fp_completed_at', $completed_at );

		/**
		 * Fires when a workout is marked as completed.
		 *
		 * Useful for integrations — e.g., sending a Slack notification or
		 * awarding achievements.
		 *
		 * @param int    $post_id      The workout post ID.
		 * @param string $completed_at MySQL datetime string.
		 */
		do_action( 'fitpress_workout_completed', $post_id, $completed_at );

		return rest_ensure_response( [
			'id'           => $post_id,
			'completed_at' => $completed_at,
			'message'      => __( 'Workout marked as complete!', 'fitpress' ),
		] );
	}

	/**
	 * Build a WP_Query-compatible date_query array for the given period.
	 *
	 * @param string $period One of 'week', 'month', 'year', 'all'.
	 * @return array|null
	 */
	private function build_date_query( string $period ): ?array {
		$now = new \DateTimeImmutable( 'now', wp_timezone() );

		switch ( $period ) {
			case 'week':
				$after = $now->modify( '-7 days' )->format( 'Y-m-d' );
				break;
			case 'month':
				$after = $now->modify( '-30 days' )->format( 'Y-m-d' );
				break;
			case 'year':
				$after = $now->modify( '-1 year' )->format( 'Y-m-d' );
				break;
			default:
				return null;
		}

		return [
			[
				'after'     => $after,
				'inclusive' => true,
			],
		];
	}
}

<?php
/**
 * Registers the fp_workout custom post type and associated taxonomies.
 *
 * @package FitPress
 */

namespace FitPress;

defined( 'ABSPATH' ) || exit;

class Post_Type {

	/** Custom post type slug. */
	public const SLUG = 'fp_workout';

	/** Taxonomy slug. */
	public const TAXONOMY = 'fp_exercise_type';

	/**
	 * Hook into WordPress.
	 */
	public function register(): void {
		add_action( 'init', [ $this, 'register_post_type' ] );
		add_action( 'init', [ $this, 'register_taxonomy' ] );
		add_action( 'init', [ $this, 'register_meta_fields' ] );
	}

	/**
	 * Register the Workout custom post type.
	 */
	public function register_post_type(): void {
		$labels = [
			'name'                  => __( 'Workouts', 'fitpress' ),
			'singular_name'         => __( 'Workout', 'fitpress' ),
			'add_new'               => __( 'Add New Workout', 'fitpress' ),
			'add_new_item'          => __( 'Add New Workout', 'fitpress' ),
			'edit_item'             => __( 'Edit Workout', 'fitpress' ),
			'new_item'              => __( 'New Workout', 'fitpress' ),
			'view_item'             => __( 'View Workout', 'fitpress' ),
			'search_items'          => __( 'Search Workouts', 'fitpress' ),
			'not_found'             => __( 'No workouts found', 'fitpress' ),
			'not_found_in_trash'    => __( 'No workouts found in trash', 'fitpress' ),
			'all_items'             => __( 'All Workouts', 'fitpress' ),
			'menu_name'             => __( 'FitPress', 'fitpress' ),
		];

		$args = [
			'labels'              => $labels,
			'public'              => true,
			'publicly_queryable'  => true,
			'show_ui'             => true,
			'show_in_menu'        => true,
			'show_in_rest'        => true, // Required for Gutenberg & REST API.
			'rest_base'           => 'workouts',
			'menu_icon'           => 'dashicons-heart',
			'capability_type'     => 'post',
			'has_archive'         => true,
			'rewrite'             => [ 'slug' => 'workouts' ],
			'supports'            => [ 'title', 'editor', 'thumbnail', 'excerpt', 'custom-fields' ],
			'taxonomies'          => [ self::TAXONOMY ],
		];

		register_post_type( self::SLUG, $args );
	}

	/**
	 * Register the Exercise Type taxonomy (e.g., Cardio, Strength, Flexibility).
	 */
	public function register_taxonomy(): void {
		$labels = [
			'name'              => __( 'Exercise Types', 'fitpress' ),
			'singular_name'     => __( 'Exercise Type', 'fitpress' ),
			'search_items'      => __( 'Search Exercise Types', 'fitpress' ),
			'all_items'         => __( 'All Exercise Types', 'fitpress' ),
			'parent_item'       => __( 'Parent Exercise Type', 'fitpress' ),
			'parent_item_colon' => __( 'Parent Exercise Type:', 'fitpress' ),
			'edit_item'         => __( 'Edit Exercise Type', 'fitpress' ),
			'update_item'       => __( 'Update Exercise Type', 'fitpress' ),
			'add_new_item'      => __( 'Add New Exercise Type', 'fitpress' ),
			'new_item_name'     => __( 'New Exercise Type Name', 'fitpress' ),
			'menu_name'         => __( 'Exercise Types', 'fitpress' ),
		];

		register_taxonomy( self::TAXONOMY, self::SLUG, [
			'hierarchical'      => true,
			'labels'            => $labels,
			'show_ui'           => true,
			'show_in_rest'      => true,
			'show_admin_column' => true,
			'rewrite'           => [ 'slug' => 'exercise-type' ],
		] );
	}

	/**
	 * Register post meta fields so they are available in REST and Gutenberg.
	 *
	 * Each field uses `show_in_rest` so the block editor sidebar can read/write them,
	 * and the REST API exposes them for the Next.js frontend.
	 */
	public function register_meta_fields(): void {
		$meta_fields = [
			'fp_duration_minutes' => [
				'type'        => 'integer',
				'description' => __( 'Workout duration in minutes', 'fitpress' ),
				'default'     => 0,
			],
			'fp_calories_burned'  => [
				'type'        => 'integer',
				'description' => __( 'Estimated calories burned', 'fitpress' ),
				'default'     => 0,
			],
			'fp_heart_rate_avg'   => [
				'type'        => 'integer',
				'description' => __( 'Average heart rate in BPM', 'fitpress' ),
				'default'     => 0,
			],
			'fp_difficulty'       => [
				'type'        => 'string',
				'description' => __( 'Difficulty level: easy, moderate, hard', 'fitpress' ),
				'default'     => 'moderate',
			],
			'fp_exercises'        => [
				'type'        => 'string', // JSON-encoded array of exercise objects.
				'description' => __( 'JSON array of exercises performed', 'fitpress' ),
				'default'     => '[]',
			],
			'fp_workout_date'     => [
				'type'        => 'string',
				'description' => __( 'Date the workout was performed (ISO 8601)', 'fitpress' ),
				'default'     => '',
			],
		];

		foreach ( $meta_fields as $key => $config ) {
			register_post_meta( self::SLUG, $key, [
				'show_in_rest'      => true,
				'single'            => true,
				'type'              => $config['type'],
				'description'       => $config['description'],
				'default'           => $config['default'],
				'sanitize_callback' => $this->get_sanitize_callback( $config['type'], $key ),
				'auth_callback'     => function () {
					return current_user_can( 'edit_posts' );
				},
			] );
		}
	}

	/**
	 * Return the appropriate sanitization callback based on field type and key.
	 *
	 * @param string $type Field type.
	 * @param string $key  Meta key.
	 * @return callable
	 */
	private function get_sanitize_callback( string $type, string $key ): callable {
		if ( 'integer' === $type ) {
			return 'absint';
		}

		if ( 'fp_difficulty' === $key ) {
			return function ( $value ) {
				$allowed = [ 'easy', 'moderate', 'hard' ];
				return in_array( $value, $allowed, true ) ? $value : 'moderate';
			};
		}

		if ( 'fp_exercises' === $key ) {
			return function ( $value ) {
				// Validate that it's proper JSON.
				$decoded = json_decode( $value, true );
				return is_array( $decoded ) ? wp_json_encode( $decoded ) : '[]';
			};
		}

		return 'sanitize_text_field';
	}
}

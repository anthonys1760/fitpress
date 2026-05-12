<?php
/**
 * Plugin Name: FitPress — Fitness Tracker
 * Plugin URI:  https://github.com/anthonysmith/fitpress
 * Description: A headless WordPress fitness tracking plugin with custom post types, REST API
 *              endpoints, and a React-based Gutenberg block. Designed to power a decoupled
 *              Next.js frontend while also providing a native WordPress editing experience.
 * Version:     1.0.0
 * Author:      Anthony Smith
 * Author URI:  https://anthonysmith.dev
 * License:     GPL-2.0-or-later
 * Text Domain: fitpress
 *
 * @package FitPress
 */

defined( 'ABSPATH' ) || exit;

define( 'FITPRESS_VERSION', '1.0.0' );
define( 'FITPRESS_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'FITPRESS_PLUGIN_URL', plugin_dir_url( __FILE__ ) );

/**
 * Autoload plugin classes using PSR-4–style mapping.
 */
spl_autoload_register( function ( string $class_name ): void {
	$prefix   = 'FitPress\\';
	$base_dir = FITPRESS_PLUGIN_DIR . 'includes/';

	if ( strpos( $class_name, $prefix ) !== 0 ) {
		return;
	}

	$relative_class = substr( $class_name, strlen( $prefix ) );
	$file           = $base_dir . 'class-' . strtolower( str_replace( '_', '-', $relative_class ) ) . '.php';

	if ( file_exists( $file ) ) {
		require_once $file;
	}
} );

/**
 * Initialize the plugin.
 */
add_action( 'plugins_loaded', function (): void {
	( new FitPress\Post_Type() )->register();
	( new FitPress\REST_API() )->register();
	( new FitPress\Block_Registrar() )->register();
	( new FitPress\Meta_Sidebar() )->register();
	( new FitPress\CORS() )->register();
} );

/**
 * Activation — flush rewrite rules so CPT permalinks work immediately.
 */
register_activation_hook( __FILE__, function (): void {
	( new FitPress\Post_Type() )->register_post_type();
	flush_rewrite_rules();
} );

/**
 * Deactivation — clean up rewrite rules.
 */
register_deactivation_hook( __FILE__, function (): void {
	unregister_post_type( 'fp_workout' );
	flush_rewrite_rules();
} );

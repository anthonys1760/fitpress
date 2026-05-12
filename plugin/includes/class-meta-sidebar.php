<?php
/**
 * Enqueues the Gutenberg sidebar plugin for workout meta fields.
 *
 * This loads a small script in the block editor that registers a
 * PluginDocumentSettingPanel. The panel renders form inputs for every
 * fp_* meta field so content editors can fill them in without leaving
 * the Gutenberg UI.
 *
 * @package FitPress
 */

namespace FitPress;

defined( 'ABSPATH' ) || exit;

class Meta_Sidebar {

	/**
	 * Hook into WordPress.
	 */
	public function register(): void {
		add_action( 'enqueue_block_editor_assets', [ $this, 'enqueue_sidebar_script' ] );
	}

	/**
	 * Enqueue the sidebar plugin script when editing fp_workout posts.
	 *
	 * Dependencies mirror what the script uses at runtime:
	 *   - wp-plugins          → registerPlugin
	 *   - wp-edit-post        → PluginDocumentSettingPanel
	 *   - wp-data             → useSelect
	 *   - wp-core-data        → useEntityProp
	 *   - wp-components       → TextControl, SelectControl, etc.
	 *   - wp-element          → createElement, Fragment
	 */
	public function enqueue_sidebar_script(): void {
		$screen = get_current_screen();

		// Only load on the post editor for our CPT (or fallback to always load
		// since the JS itself guards with a postType check).
		wp_enqueue_script(
			'fitpress-meta-sidebar',
			FITPRESS_PLUGIN_URL . 'src/meta-sidebar.js',
			[
				'wp-plugins',
				'wp-edit-post',
				'wp-data',
				'wp-core-data',
				'wp-components',
				'wp-element',
			],
			FITPRESS_VERSION,
			true
		);
	}
}

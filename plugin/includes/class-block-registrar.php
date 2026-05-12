<?php
/**
 * Registers the Gutenberg blocks bundled with FitPress.
 *
 * @package FitPress
 */

namespace FitPress;

defined( 'ABSPATH' ) || exit;

class Block_Registrar {

	/**
	 * Hook into WordPress.
	 */
	public function register(): void {
		add_action( 'init', [ $this, 'register_blocks' ] );
		add_action( 'enqueue_block_editor_assets', [ $this, 'enqueue_block_editor_scripts' ] );
	}

	/**
	 * Enqueue block editor scripts that use wp.* globals (no build step).
	 *
	 * The fitness-stats block JS uses wp.blocks.registerBlockType and
	 * other wp.* packages directly, so we enqueue it with proper deps.
	 */
	public function enqueue_block_editor_scripts(): void {
		$script_path = FITPRESS_PLUGIN_DIR . 'blocks/fitness-stats/src/index.js';

		if ( ! file_exists( $script_path ) ) {
			return;
		}

		wp_enqueue_script(
			'fitpress-fitness-stats-editor',
			FITPRESS_PLUGIN_URL . 'blocks/fitness-stats/src/index.js',
			[
				'wp-blocks',
				'wp-block-editor',
				'wp-components',
				'wp-element',
				'wp-i18n',
				'wp-api-fetch',
			],
			FITPRESS_VERSION,
			true
		);
	}

	/**
	 * Register all FitPress Gutenberg blocks.
	 *
	 * Uses the block.json metadata approach recommended since WordPress 5.8+.
	 * Each block lives in its own directory under /blocks/ with a block.json manifest.
	 */
	public function register_blocks(): void {
		$blocks_dir = FITPRESS_PLUGIN_DIR . 'blocks/';
		$block_dirs = glob( $blocks_dir . '*', GLOB_ONLYDIR );

		if ( ! $block_dirs ) {
			return;
		}

		foreach ( $block_dirs as $block_dir ) {
			$block_json = $block_dir . '/block.json';

			if ( ! file_exists( $block_json ) ) {
				continue;
			}

			$result = register_block_type( $block_dir );

			if ( is_wp_error( $result ) ) {
				// phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log
				error_log(
					sprintf(
						'[FitPress] Failed to register block in %s: %s',
						$block_dir,
						$result->get_error_message()
					)
				);
			}
		}
	}
}

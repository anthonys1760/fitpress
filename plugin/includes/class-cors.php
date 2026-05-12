<?php
/**
 * Handles CORS headers so the decoupled Next.js frontend can call the WP REST API.
 *
 * In production you'd lock the allowed origin to your deployed frontend URL.
 * For local dev, we allow the Next.js dev server on port 3000.
 *
 * @package FitPress
 */

namespace FitPress;

defined( 'ABSPATH' ) || exit;

class CORS {

	/**
	 * Allowed origins for CORS requests.
	 * In production, replace with your actual frontend domain.
	 *
	 * @var string[]
	 */
	private const ALLOWED_ORIGINS = [
		'http://localhost:3000',
		'http://127.0.0.1:3000',
	];

	/**
	 * Hook into WordPress.
	 */
	public function register(): void {
		add_action( 'rest_api_init', [ $this, 'add_cors_headers' ] );
		add_filter( 'rest_pre_serve_request', [ $this, 'handle_preflight' ], 10, 4 );
	}

	/**
	 * Add CORS headers to all REST API responses.
	 */
	public function add_cors_headers(): void {
		$origin = $_SERVER['HTTP_ORIGIN'] ?? '';

		if ( in_array( $origin, self::ALLOWED_ORIGINS, true ) ) {
			header( "Access-Control-Allow-Origin: {$origin}" );
			header( 'Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS' );
			header( 'Access-Control-Allow-Headers: Content-Type, Authorization, X-WP-Nonce' );
			header( 'Access-Control-Allow-Credentials: true' );
			header( 'Access-Control-Max-Age: 86400' );
		}
	}

	/**
	 * Handle preflight OPTIONS requests.
	 *
	 * @param bool              $served  Whether the request has been served.
	 * @param \WP_REST_Response $result  Response object.
	 * @param \WP_REST_Request  $request Request object.
	 * @param \WP_REST_Server   $server  Server instance.
	 * @return bool
	 */
	public function handle_preflight( bool $served, $result, $request, $server ): bool {
		if ( 'OPTIONS' === $_SERVER['REQUEST_METHOD'] ) {
			$this->add_cors_headers();
			header( 'Content-Length: 0' );
			header( 'Content-Type: text/plain' );
			exit;
		}

		return $served;
	}
}

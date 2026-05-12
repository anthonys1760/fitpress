<?php
/**
 * Server-side render callback for the fitpress/fitness-stats block.
 *
 * Dynamic blocks in WordPress render on the server so data is always fresh.
 * The block attributes from block.json are available via $attributes.
 *
 * @package FitPress
 *
 * @var array    $attributes Block attributes.
 * @var string   $content    Block inner content (empty for dynamic blocks).
 * @var WP_Block $block      Block instance.
 */

defined( 'ABSPATH' ) || exit;

$period            = $attributes['period'] ?? 'month';
$show_leaderboard  = $attributes['showLeaderboard'] ?? true;
$show_weekly_chart = $attributes['showWeeklyChart'] ?? true;
$leaderboard_limit = $attributes['leaderboardLimit'] ?? 5;
$layout            = $attributes['layout'] ?? 'grid';

$wrapper_attrs = get_block_wrapper_attributes( [
	'class' => "fp-fitness-stats fp-layout--{$layout}",
] );

// Build a unique ID for the container so the frontend JS can hydrate it.
$block_id = 'fp-stats-' . wp_unique_id();

/**
 * We output a lightweight shell and let a small frontend script hydrate it.
 * This avoids duplicating the React rendering logic on the server while still
 * providing a meaningful no-JS fallback with the initial data.
 */
?>
<div <?php echo $wrapper_attrs; ?> id="<?php echo esc_attr( $block_id ); ?>"
	data-period="<?php echo esc_attr( $period ); ?>"
	data-show-leaderboard="<?php echo $show_leaderboard ? 'true' : 'false'; ?>"
	data-show-weekly-chart="<?php echo $show_weekly_chart ? 'true' : 'false'; ?>"
	data-leaderboard-limit="<?php echo esc_attr( $leaderboard_limit ); ?>"
>
	<h3 class="fp-fitness-stats__title">🏋️ <?php esc_html_e( 'Fitness Dashboard', 'fitpress' ); ?></h3>

	<?php
	// Server-side data fetch for no-JS fallback / SEO.
	// Uses WP_Query directly for compatibility with WordPress < 6.5
	// (rest_do_internal_request was introduced in 6.5).
	if ( is_user_logged_in() ) {
		$period_map = [
			'week'  => '-7 days',
			'month' => '-30 days',
			'year'  => '-365 days',
			'all'   => '-100 years',
		];
		$after_date = gmdate( 'Y-m-d', strtotime( $period_map[ $period ] ?? '-30 days' ) );

		$query = new WP_Query( [
			'post_type'      => 'fp_workout',
			'post_status'    => 'publish',
			'posts_per_page' => -1,
			'meta_query'     => [
				[
					'key'     => 'fp_workout_date',
					'value'   => $after_date,
					'compare' => '>=',
					'type'    => 'DATE',
				],
			],
		] );

		$total_workouts = $query->found_posts;
		$total_calories = 0;
		$total_duration = 0;
		$total_hr       = 0;
		$hr_count       = 0;

		if ( $query->have_posts() ) {
			while ( $query->have_posts() ) {
				$query->the_post();
				$pid             = get_the_ID();
				$total_calories += (int) get_post_meta( $pid, 'fp_calories_burned', true );
				$total_duration += (int) get_post_meta( $pid, 'fp_duration_minutes', true );
				$hr              = (int) get_post_meta( $pid, 'fp_heart_rate_avg', true );
				if ( $hr > 0 ) {
					$total_hr += $hr;
					$hr_count++;
				}
			}
			wp_reset_postdata();
		}

		$data = [
			'total_workouts'   => $total_workouts,
			'total_calories'   => $total_calories,
			'avg_duration_min' => $total_workouts > 0 ? round( $total_duration / $total_workouts ) : 0,
			'avg_heart_rate'   => $hr_count > 0 ? round( $total_hr / $hr_count ) : 0,
		];

		if ( $total_workouts > 0 ) {
			?>
			<div class="fp-stat-cards">
				<div class="fp-stat-card" style="border-left-color: #4F46E5;">
					<div class="fp-stat-card__icon">🏃</div>
					<div class="fp-stat-card__content">
						<span class="fp-stat-card__value"><?php echo esc_html( number_format( $data['total_workouts'] ) ); ?></span>
						<span class="fp-stat-card__label"><?php esc_html_e( 'Total Workouts', 'fitpress' ); ?></span>
					</div>
				</div>
				<div class="fp-stat-card" style="border-left-color: #EF4444;">
					<div class="fp-stat-card__icon">🔥</div>
					<div class="fp-stat-card__content">
						<span class="fp-stat-card__value">
							<?php echo esc_html( number_format( $data['total_calories'] ) ); ?>
							<small class="fp-stat-card__unit">cal</small>
						</span>
						<span class="fp-stat-card__label"><?php esc_html_e( 'Calories Burned', 'fitpress' ); ?></span>
					</div>
				</div>
				<div class="fp-stat-card" style="border-left-color: #10B981;">
					<div class="fp-stat-card__icon">⏱️</div>
					<div class="fp-stat-card__content">
						<span class="fp-stat-card__value">
							<?php echo esc_html( $data['avg_duration_min'] ); ?>
							<small class="fp-stat-card__unit">min</small>
						</span>
						<span class="fp-stat-card__label"><?php esc_html_e( 'Avg Duration', 'fitpress' ); ?></span>
					</div>
				</div>
				<div class="fp-stat-card" style="border-left-color: #F59E0B;">
					<div class="fp-stat-card__icon">❤️</div>
					<div class="fp-stat-card__content">
						<span class="fp-stat-card__value">
							<?php echo esc_html( $data['avg_heart_rate'] ); ?>
							<small class="fp-stat-card__unit">bpm</small>
						</span>
						<span class="fp-stat-card__label"><?php esc_html_e( 'Avg Heart Rate', 'fitpress' ); ?></span>
					</div>
				</div>
			</div>

			<?php
			// Weekly chart — group workouts by day of week.
			if ( $show_weekly_chart ) :
				$days_of_week = [ 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun' ];
				$weekly       = array_fill_keys( $days_of_week, 0 );

				$weekly_query = new WP_Query( [
					'post_type'      => 'fp_workout',
					'post_status'    => 'publish',
					'posts_per_page' => -1,
					'meta_query'     => [
						[
							'key'     => 'fp_workout_date',
							'value'   => gmdate( 'Y-m-d', strtotime( '-7 days' ) ),
							'compare' => '>=',
							'type'    => 'DATE',
						],
					],
				] );

				if ( $weekly_query->have_posts() ) {
					while ( $weekly_query->have_posts() ) {
						$weekly_query->the_post();
						$w_date = get_post_meta( get_the_ID(), 'fp_workout_date', true );
						if ( $w_date ) {
							$day_name = gmdate( 'D', strtotime( $w_date ) );
							if ( isset( $weekly[ $day_name ] ) ) {
								$weekly[ $day_name ] += (int) get_post_meta( get_the_ID(), 'fp_calories_burned', true );
							}
						}
					}
					wp_reset_postdata();
				}

				$max_cal   = max( max( array_values( $weekly ) ), 1 );
				$bar_width = 32;
				$gap       = 8;
				$chart_h   = 120;
				$chart_w   = count( $days_of_week ) * ( $bar_width + $gap ) - $gap;
				?>
				<div class="fp-chart-section">
					<h4><?php esc_html_e( 'This Week', 'fitpress' ); ?></h4>
					<svg class="fp-mini-chart"
						viewBox="0 0 <?php echo $chart_w; ?> <?php echo $chart_h + 24; ?>"
						width="<?php echo $chart_w; ?>"
						height="<?php echo $chart_h + 24; ?>"
						role="img"
						aria-label="<?php esc_attr_e( 'Weekly workout chart', 'fitpress' ); ?>">
						<?php
						$i = 0;
						foreach ( $weekly as $day => $cals ) :
							$bar_h = $max_cal > 0 ? ( $cals / $max_cal ) * $chart_h : 0;
							$x     = $i * ( $bar_width + $gap );
							$y     = $chart_h - $bar_h;
							?>
							<g>
								<rect x="<?php echo $x; ?>" y="<?php echo $y; ?>"
									width="<?php echo $bar_width; ?>" height="<?php echo $bar_h; ?>"
									rx="4" fill="#4F46E5" opacity="0.85">
									<title><?php echo esc_html( "$day: $cals" ); ?></title>
								</rect>
								<text x="<?php echo $x + $bar_width / 2; ?>" y="<?php echo $chart_h + 16; ?>"
									text-anchor="middle" class="fp-mini-chart__label">
									<?php echo esc_html( $day ); ?>
								</text>
							</g>
							<?php
							$i++;
						endforeach;
						?>
					</svg>
				</div>
			<?php endif; ?>

			<?php
			// Leaderboard.
			if ( $show_leaderboard ) :
				global $wpdb;
				// phpcs:ignore WordPress.DB.DirectDatabaseQuery
				$leaders = $wpdb->get_results( $wpdb->prepare(
					"SELECT p.post_author AS user_id,
							SUM( CAST( pm.meta_value AS UNSIGNED ) ) AS total_calories
					 FROM {$wpdb->posts} p
					 INNER JOIN {$wpdb->postmeta} pm ON p.ID = pm.post_id AND pm.meta_key = 'fp_calories_burned'
					 WHERE p.post_type = 'fp_workout' AND p.post_status = 'publish'
					 GROUP BY p.post_author
					 ORDER BY total_calories DESC
					 LIMIT %d",
					$leaderboard_limit
				) );

				if ( $leaders ) :
					?>
					<div class="fp-leaderboard">
						<h4><?php esc_html_e( 'Leaderboard', 'fitpress' ); ?></h4>
						<?php foreach ( $leaders as $rank => $leader ) :
							$user = get_userdata( $leader->user_id );
							if ( ! $user ) continue;
							?>
							<div class="fp-leaderboard__row">
								<span class="fp-leaderboard__rank"><?php echo (int) $rank + 1; ?></span>
								<?php echo get_avatar( $leader->user_id, 32, '', '', [ 'class' => 'fp-leaderboard__avatar' ] ); ?>
								<span class="fp-leaderboard__name"><?php echo esc_html( $user->display_name ); ?></span>
								<span class="fp-leaderboard__stat">
									<?php echo esc_html( number_format( $leader->total_calories ) ); ?>
									<small><?php esc_html_e( 'cal', 'fitpress' ); ?></small>
								</span>
							</div>
						<?php endforeach; ?>
					</div>
				<?php endif; ?>
			<?php endif; ?>
			<?php
		} else {
			?>
			<p class="fp-chart__empty"><?php esc_html_e( 'No workout data found for this period.', 'fitpress' ); ?></p>
			<?php
		}
	} else {
		?>
		<p class="fp-chart__empty"><?php esc_html_e( 'Please log in to view your fitness stats.', 'fitpress' ); ?></p>
		<?php
	}
	?>
</div>

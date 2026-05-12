/**
 * FitPress Fitness Stats — Gutenberg Block (No-Build)
 *
 * A dynamic, interactive block that fetches live workout data from the
 * FitPress REST API and renders stat cards, a weekly bar chart, and
 * an optional leaderboard.
 *
 * Key React/Gutenberg patterns demonstrated:
 *   - useBlockProps, InspectorControls for sidebar settings
 *   - useState + useEffect for data fetching inside the editor
 *   - wp.apiFetch for authenticated REST calls
 *   - Conditional rendering based on block attributes
 *   - Custom SVG mini-chart rendered with pure React
 *
 * Uses wp.* globals so no build step is needed.
 */

( function () {
	var el                = wp.element.createElement;
	var Fragment          = wp.element.Fragment;
	var useState          = wp.element.useState;
	var useEffect         = wp.element.useEffect;
	var useCallback       = wp.element.useCallback;
	var registerBlockType = wp.blocks.registerBlockType;
	var useBlockProps      = wp.blockEditor.useBlockProps;
	var InspectorControls  = wp.blockEditor.InspectorControls;
	var PanelBody          = wp.components.PanelBody;
	var SelectControl      = wp.components.SelectControl;
	var ToggleControl      = wp.components.ToggleControl;
	var RangeControl       = wp.components.RangeControl;
	var Spinner            = wp.components.Spinner;
	var Notice             = wp.components.Notice;
	var __                 = wp.i18n.__;
	var apiFetch           = wp.apiFetch;

	/**
	 * StatCard — Reusable card component for a single metric.
	 */
	function StatCard( props ) {
		return el( 'div', { className: 'fp-stat-card', style: { borderLeftColor: props.color } },
			el( 'div', { className: 'fp-stat-card__icon', 'aria-hidden': 'true' }, props.icon ),
			el( 'div', { className: 'fp-stat-card__content' },
				el( 'span', { className: 'fp-stat-card__value' },
					props.value != null ? props.value.toLocaleString() : '—',
					props.unit ? el( 'small', { className: 'fp-stat-card__unit' }, props.unit ) : null
				),
				el( 'span', { className: 'fp-stat-card__label' }, props.label )
			)
		);
	}

	/**
	 * MiniBarChart — Lightweight SVG bar chart for weekly data.
	 */
	function MiniBarChart( props ) {
		var data    = props.data;
		var dataKey = props.dataKey;
		var color   = props.color || '#4F46E5';

		if ( ! data || ! data.length ) {
			return el( 'p', { className: 'fp-chart__empty' }, __( 'No data this week', 'fitpress' ) );
		}

		var maxValue    = Math.max.apply( null, data.map( function ( d ) { return d[ dataKey ] || 0; } ).concat( [ 1 ] ) );
		var barWidth    = 32;
		var gap         = 8;
		var chartHeight = 120;
		var chartWidth  = data.length * ( barWidth + gap ) - gap;

		return el( 'svg', {
			className: 'fp-mini-chart',
			viewBox: '0 0 ' + chartWidth + ' ' + ( chartHeight + 24 ),
			width: chartWidth,
			height: chartHeight + 24,
			role: 'img',
			'aria-label': __( 'Weekly workout chart', 'fitpress' ),
		},
			data.map( function ( d, i ) {
				var barHeight = maxValue > 0 ? ( d[ dataKey ] / maxValue ) * chartHeight : 0;
				var x         = i * ( barWidth + gap );
				var y         = chartHeight - barHeight;

				return el( 'g', { key: d.day },
					el( 'rect', {
						x: x, y: y, width: barWidth, height: barHeight,
						rx: 4, fill: color, opacity: 0.85,
					},
						el( 'title', null, d.day + ': ' + d[ dataKey ] )
					),
					el( 'text', {
						x: x + barWidth / 2, y: chartHeight + 16,
						textAnchor: 'middle', className: 'fp-mini-chart__label',
					}, d.day )
				);
			} )
		);
	}

	/**
	 * LeaderboardRow — Individual leaderboard entry.
	 */
	function LeaderboardRow( props ) {
		var user = props.user;
		return el( 'div', { className: 'fp-leaderboard__row' },
			el( 'span', { className: 'fp-leaderboard__rank' }, props.rank ),
			el( 'img', {
				className: 'fp-leaderboard__avatar',
				src: user.avatar_url, alt: '', width: 32, height: 32,
			} ),
			el( 'span', { className: 'fp-leaderboard__name' }, user.display_name ),
			el( 'span', { className: 'fp-leaderboard__stat' },
				user.total_calories.toLocaleString(),
				el( 'small', null, __( 'cal', 'fitpress' ) )
			)
		);
	}

	/**
	 * Edit component — The block as it appears in the Gutenberg editor.
	 */
	function Edit( props ) {
		var attributes    = props.attributes;
		var setAttributes = props.setAttributes;
		var period           = attributes.period;
		var showLeaderboard  = attributes.showLeaderboard;
		var showWeeklyChart  = attributes.showWeeklyChart;
		var leaderboardLimit = attributes.leaderboardLimit;
		var layout           = attributes.layout;

		var blockProps = useBlockProps( {
			className: 'fp-fitness-stats fp-layout--' + layout,
		} );

		var statsState       = useState( null );
		var stats            = statsState[0];
		var setStats         = statsState[1];
		var weeklyState      = useState( null );
		var weeklyData       = weeklyState[0];
		var setWeeklyData    = weeklyState[1];
		var lbState          = useState( null );
		var leaderboard      = lbState[0];
		var setLeaderboard   = lbState[1];
		var loadingState     = useState( true );
		var isLoading        = loadingState[0];
		var setIsLoading     = loadingState[1];
		var errorState       = useState( null );
		var error            = errorState[0];
		var setError         = errorState[1];

		var fetchData = useCallback( function () {
			setIsLoading( true );
			setError( null );

			var promises = [
				apiFetch( { path: '/fitpress/v1/stats?period=' + period } ),
				showWeeklyChart
					? apiFetch( { path: '/fitpress/v1/stats/weekly' } )
					: Promise.resolve( null ),
				showLeaderboard
					? apiFetch( { path: '/fitpress/v1/leaderboard?limit=' + leaderboardLimit } )
					: Promise.resolve( null ),
			];

			Promise.all( promises ).then( function ( results ) {
				setStats( results[0] );
				setWeeklyData( results[1] );
				setLeaderboard( results[2] );
				setIsLoading( false );
			} ).catch( function ( err ) {
				setError( err.message || __( 'Failed to fetch fitness data.', 'fitpress' ) );
				setIsLoading( false );
			} );
		}, [ period, showLeaderboard, showWeeklyChart, leaderboardLimit ] );

		useEffect( function () {
			fetchData();
		}, [ fetchData ] );

		return el( Fragment, null,
			// Sidebar controls
			el( InspectorControls, null,
				el( PanelBody, { title: __( 'Display Settings', 'fitpress' ), initialOpen: true },
					el( SelectControl, {
						label: __( 'Time Period', 'fitpress' ),
						value: period,
						options: [
							{ label: __( 'This Week', 'fitpress' ), value: 'week' },
							{ label: __( 'This Month', 'fitpress' ), value: 'month' },
							{ label: __( 'This Year', 'fitpress' ), value: 'year' },
							{ label: __( 'All Time', 'fitpress' ), value: 'all' },
						],
						onChange: function ( val ) { setAttributes( { period: val } ); },
					} ),
					el( SelectControl, {
						label: __( 'Layout', 'fitpress' ),
						value: layout,
						options: [
							{ label: __( 'Grid', 'fitpress' ), value: 'grid' },
							{ label: __( 'Compact', 'fitpress' ), value: 'compact' },
						],
						onChange: function ( val ) { setAttributes( { layout: val } ); },
					} )
				),
				el( PanelBody, { title: __( 'Components', 'fitpress' ) },
					el( ToggleControl, {
						label: __( 'Show Weekly Chart', 'fitpress' ),
						checked: showWeeklyChart,
						onChange: function ( val ) { setAttributes( { showWeeklyChart: val } ); },
					} ),
					el( ToggleControl, {
						label: __( 'Show Leaderboard', 'fitpress' ),
						checked: showLeaderboard,
						onChange: function ( val ) { setAttributes( { showLeaderboard: val } ); },
					} ),
					showLeaderboard ? el( RangeControl, {
						label: __( 'Leaderboard Entries', 'fitpress' ),
						value: leaderboardLimit,
						onChange: function ( val ) { setAttributes( { leaderboardLimit: val } ); },
						min: 1, max: 20,
					} ) : null
				)
			),

			// Block content
			el( 'div', blockProps,
				el( 'h3', { className: 'fp-fitness-stats__title' },
					__( '🏋️ Fitness Dashboard', 'fitpress' )
				),

				isLoading ? el( 'div', { className: 'fp-fitness-stats__loading' },
					el( Spinner, null ),
					el( 'span', null, __( 'Loading your fitness data…', 'fitpress' ) )
				) : null,

				error ? el( Notice, { status: 'error', isDismissible: false }, error ) : null,

				! isLoading && stats ? el( Fragment, null,
					// Stat cards
					el( 'div', { className: 'fp-stat-cards' },
						el( StatCard, {
							label: __( 'Total Workouts', 'fitpress' ),
							value: stats.total_workouts, icon: '🏃', color: '#4F46E5',
						} ),
						el( StatCard, {
							label: __( 'Calories Burned', 'fitpress' ),
							value: stats.total_calories, unit: 'cal', icon: '🔥', color: '#EF4444',
						} ),
						el( StatCard, {
							label: __( 'Avg Duration', 'fitpress' ),
							value: stats.avg_duration_min, unit: 'min', icon: '⏱️', color: '#10B981',
						} ),
						el( StatCard, {
							label: __( 'Avg Heart Rate', 'fitpress' ),
							value: stats.avg_heart_rate, unit: 'bpm', icon: '❤️', color: '#F59E0B',
						} )
					),

					// Weekly chart
					showWeeklyChart && weeklyData && weeklyData.days
						? el( 'div', { className: 'fp-chart-section' },
							el( 'h4', null, __( 'This Week', 'fitpress' ) ),
							el( MiniBarChart, { data: weeklyData.days, dataKey: 'calories', color: '#4F46E5' } )
						) : null,

					// Leaderboard
					showLeaderboard && leaderboard && leaderboard.leaderboard && leaderboard.leaderboard.length > 0
						? el( 'div', { className: 'fp-leaderboard' },
							el( 'h4', null, __( 'Leaderboard', 'fitpress' ) ),
							leaderboard.leaderboard.map( function ( user, idx ) {
								return el( LeaderboardRow, { key: user.user_id, rank: idx + 1, user: user } );
							} )
						) : null
				) : null
			)
		);
	}

	/**
	 * Register the block.
	 * save returns null — this is a dynamic block rendered server-side by render.php.
	 */
	registerBlockType( 'fitpress/fitness-stats', {
		edit: Edit,
		save: function () { return null; },
	} );
} )();

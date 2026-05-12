/**
 * FitPress — Workout Meta Sidebar Panel
 *
 * Adds a custom panel to the Gutenberg document sidebar that exposes
 * all registered fp_* meta fields as editable inputs. Uses the
 * @wordpress/core-data `useEntityProp` hook so changes flow through
 * the standard editor save pipeline — no separate AJAX required.
 *
 * @package FitPress
 */

( function () {
	const { registerPlugin }            = wp.plugins;
	const { PluginDocumentSettingPanel } = wp.editPost;
	const { useSelect }                 = wp.data;
	const { useEntityProp }             = wp.coreData;
	const { TextControl, SelectControl, TextareaControl, PanelRow } = wp.components;
	const { createElement: el, Fragment } = wp.element;

	/**
	 * Workout Details panel — renders inside the document sidebar
	 * only when the current post type is `fp_workout`.
	 */
	function WorkoutMetaPanel() {
		// Only show for our CPT.
		const postType = useSelect( function ( select ) {
			return select( 'core/editor' ).getCurrentPostType();
		}, [] );

		if ( postType !== 'fp_workout' ) {
			return null;
		}

		// Each useEntityProp call returns [value, setter] for the given meta key.
		const [ meta, setMeta ] = useEntityProp( 'postType', 'fp_workout', 'meta' );

		// Helper to update a single meta key within the meta object.
		function updateMeta( key, value ) {
			setMeta( Object.assign( {}, meta, { [ key ]: value } ) );
		}

		return el(
			PluginDocumentSettingPanel,
			{
				name:      'fitpress-workout-details',
				title:     'Workout Details',
				className: 'fitpress-workout-meta-panel',
			},
			el( PanelRow, {},
				el( TextControl, {
					label:    'Duration (minutes)',
					type:     'number',
					value:    String( meta.fp_duration_minutes || '' ),
					onChange: function ( val ) {
						updateMeta( 'fp_duration_minutes', parseInt( val, 10 ) || 0 );
					},
				})
			),
			el( PanelRow, {},
				el( TextControl, {
					label:    'Calories Burned',
					type:     'number',
					value:    String( meta.fp_calories_burned || '' ),
					onChange: function ( val ) {
						updateMeta( 'fp_calories_burned', parseInt( val, 10 ) || 0 );
					},
				})
			),
			el( PanelRow, {},
				el( TextControl, {
					label:    'Avg Heart Rate (BPM)',
					type:     'number',
					value:    String( meta.fp_heart_rate_avg || '' ),
					onChange: function ( val ) {
						updateMeta( 'fp_heart_rate_avg', parseInt( val, 10 ) || 0 );
					},
				})
			),
			el( PanelRow, {},
				el( SelectControl, {
					label:    'Difficulty',
					value:    meta.fp_difficulty || 'moderate',
					options:  [
						{ label: 'Easy',     value: 'easy' },
						{ label: 'Moderate', value: 'moderate' },
						{ label: 'Hard',     value: 'hard' },
					],
					onChange: function ( val ) {
						updateMeta( 'fp_difficulty', val );
					},
				})
			),
			el( PanelRow, {},
				el( TextControl, {
					label:    'Workout Date',
					type:     'date',
					value:    meta.fp_workout_date || '',
					onChange: function ( val ) {
						updateMeta( 'fp_workout_date', val );
					},
				})
			),
			el( PanelRow, {},
				el( TextareaControl, {
					label:    'Exercises (JSON)',
					help:     'JSON array, e.g. [{"name":"Squats","sets":3,"reps":12}]',
					value:    meta.fp_exercises || '[]',
					rows:     4,
					onChange: function ( val ) {
						updateMeta( 'fp_exercises', val );
					},
				})
			)
		);
	}

	registerPlugin( 'fitpress-workout-meta', {
		render: WorkoutMetaPanel,
		icon:   'heart',
	} );
} )();

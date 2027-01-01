<?php
/**
 * Plugin Name:       A-Destek Support
 * Plugin URI:        https://adestek.atlasyazilim.org
 * Description:       Connect your WordPress site to a self-hosted A-Destek ticket and support server with HMAC user verification and [a_destek_portal] shortcode.
 * Version:           0.1.0
 * Requires at least: 6.0
 * Requires PHP:      8.0
 * Author:            Atlas Software
 * Author URI:        https://atlasyazilim.org
 * License:           GPLv2 or later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       a-destek-support
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class ADestek_Support_Plugin {

	private const VERSION       = '0.1.0';
	private const OPTION_KEY    = 'adestek_support_settings';
	private const SCRIPT_HANDLE = 'adestek-support-widget';
	private const STYLE_HANDLE  = 'adestek-support-admin';

	public static function boot(): void {
		add_action( 'admin_menu', array( self::class, 'register_settings_page' ) );
		add_action( 'admin_init', array( self::class, 'register_settings' ) );
		add_action( 'admin_enqueue_scripts', array( self::class, 'enqueue_admin_assets' ) );
		add_action( 'wp_enqueue_scripts', array( self::class, 'enqueue_frontend_assets' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), array( self::class, 'add_plugin_action_links' ) );
		add_shortcode( 'a_destek_portal', array( self::class, 'render_portal_shortcode' ) );
	}

	public static function get_defaults(): array {
		return array(
			'api_url'         => '',
			'project_key'     => '',
			'hmac_secret'     => '',
			'position'        => 'bottom-right',
			'locale'          => 'auto',
			'enable_floating' => '1',
			'show_powered_by' => '0',
		);
	}

	public static function get_settings(): array {
		$saved = get_option( self::OPTION_KEY, array() );
		if ( ! is_array( $saved ) ) {
			$saved = array();
		}
		return array_merge( self::get_defaults(), $saved );
	}

	public static function add_plugin_action_links( array $links ): array {
		$settings_url  = admin_url( 'options-general.php?page=a-destek-support' );
		$settings_link = sprintf(
			'<a href="%s">%s</a>',
			esc_url( $settings_url ),
			esc_html__( 'Settings', 'a-destek-support' )
		);
		array_unshift( $links, $settings_link );
		return $links;
	}

	public static function register_settings_page(): void {
		add_options_page(
			__( 'A-Destek Support', 'a-destek-support' ),
			__( 'A-Destek', 'a-destek-support' ),
			'manage_options',
			'a-destek-support',
			array( self::class, 'render_settings_page' )
		);
	}

	public static function register_settings(): void {
		register_setting(
			'adestek_support_group',
			self::OPTION_KEY,
			array(
				'type'              => 'array',
				'sanitize_callback' => array( self::class, 'sanitize_settings' ),
				'default'           => self::get_defaults(),
			)
		);
	}

	public static function sanitize_settings( $input ): array {
		if ( ! is_array( $input ) ) {
			return self::get_settings();
		}

		$position   = ( isset( $input['position'] ) && 'bottom-left' === $input['position'] )
			? 'bottom-left'
			: 'bottom-right';
		$raw_locale = isset( $input['locale'] ) ? sanitize_key( (string) $input['locale'] ) : 'auto';
		$locale     = in_array( $raw_locale, array( 'auto', 'tr', 'en' ), true ) ? $raw_locale : 'auto';

		$api_url = isset( $input['api_url'] )
			? untrailingslashit( esc_url_raw( trim( (string) $input['api_url'] ), array( 'http', 'https' ) ) )
			: '';

		return array(
			'api_url'         => $api_url,
			'project_key'     => isset( $input['project_key'] ) ? sanitize_text_field( trim( (string) $input['project_key'] ) ) : '',
			'hmac_secret'     => isset( $input['hmac_secret'] ) ? sanitize_text_field( trim( (string) $input['hmac_secret'] ) ) : '',
			'position'        => $position,
			'locale'          => $locale,
			'enable_floating' => ! empty( $input['enable_floating'] ) ? '1' : '0',
			'show_powered_by' => ! empty( $input['show_powered_by'] ) ? '1' : '0',
		);
	}

	public static function enqueue_admin_assets( string $hook_suffix ): void {
		if ( 'settings_page_a-destek-support' !== $hook_suffix ) {
			return;
		}

		wp_enqueue_style(
			self::STYLE_HANDLE,
			plugins_url( 'assets/css/admin.css', __FILE__ ),
			array(),
			self::VERSION
		);
	}

	public static function render_settings_page(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		$settings   = self::get_settings();
		$logo_url   = plugins_url( 'assets/img/adestek.png', __FILE__ );
		$atlas_logo = plugins_url( 'assets/img/atlas-software.png', __FILE__ );
		?>
		<div class="wrap adestek-wrap">
			<div class="adestek-card">
				<div class="adestek-header">
					<img
						src="<?php echo esc_url( $logo_url ); ?>"
						alt="<?php echo esc_attr__( 'A-Destek', 'a-destek-support' ); ?>"
						class="adestek-logo"
					/>
					<span class="adestek-version">v<?php echo esc_html( self::VERSION ); ?></span>
				</div>

				<p class="adestek-sub">
					<?php esc_html_e( 'Connect your WordPress installation to your self-hosted A-Destek Core API server.', 'a-destek-support' ); ?>
				</p>

				<form method="post" action="options.php">
					<?php settings_fields( 'adestek_support_group' ); ?>

					<div class="adestek-field">
						<label for="adestek_api_url">
							<?php esc_html_e( 'A-Destek API Base URL', 'a-destek-support' ); ?>
						</label>
						<input
							id="adestek_api_url"
							name="<?php echo esc_attr( self::OPTION_KEY ); ?>[api_url]"
							type="url"
							value="<?php echo esc_attr( $settings['api_url'] ); ?>"
							placeholder="https://support-api.yourdomain.com"
							required
						/>
					</div>

					<div class="adestek-field">
						<label for="adestek_project_key">
							<?php esc_html_e( 'Public Project Key (X-ADestek-Key)', 'a-destek-support' ); ?>
						</label>
						<input
							id="adestek_project_key"
							name="<?php echo esc_attr( self::OPTION_KEY ); ?>[project_key]"
							type="text"
							value="<?php echo esc_attr( $settings['project_key'] ); ?>"
							placeholder="adk_live_..."
							required
						/>
					</div>

					<div class="adestek-field">
						<label for="adestek_hmac_secret">
							<?php esc_html_e( 'HMAC Identity Secret (Optional — Logged-In User Verification)', 'a-destek-support' ); ?>
						</label>
						<input
							id="adestek_hmac_secret"
							name="<?php echo esc_attr( self::OPTION_KEY ); ?>[hmac_secret]"
							type="password"
							value="<?php echo esc_attr( $settings['hmac_secret'] ); ?>"
							placeholder="adk_hmac_..."
							autocomplete="off"
						/>
					</div>

					<div class="adestek-grid">
						<div class="adestek-field">
							<label for="adestek_position">
								<?php esc_html_e( 'Floating Widget Position', 'a-destek-support' ); ?>
							</label>
							<select id="adestek_position" name="<?php echo esc_attr( self::OPTION_KEY ); ?>[position]">
								<option value="bottom-right" <?php selected( $settings['position'], 'bottom-right' ); ?>>
									<?php esc_html_e( 'Bottom Right', 'a-destek-support' ); ?>
								</option>
								<option value="bottom-left" <?php selected( $settings['position'], 'bottom-left' ); ?>>
									<?php esc_html_e( 'Bottom Left', 'a-destek-support' ); ?>
								</option>
							</select>
						</div>

						<div class="adestek-field">
							<label for="adestek_locale">
								<?php esc_html_e( 'Widget Language', 'a-destek-support' ); ?>
							</label>
							<select id="adestek_locale" name="<?php echo esc_attr( self::OPTION_KEY ); ?>[locale]">
								<option value="auto" <?php selected( $settings['locale'], 'auto' ); ?>>
									<?php esc_html_e( 'Project Default (Auto)', 'a-destek-support' ); ?>
								</option>
								<option value="tr" <?php selected( $settings['locale'], 'tr' ); ?>>
									<?php esc_html_e( 'Türkçe (TR)', 'a-destek-support' ); ?>
								</option>
								<option value="en" <?php selected( $settings['locale'], 'en' ); ?>>
									<?php esc_html_e( 'English (EN)', 'a-destek-support' ); ?>
								</option>
							</select>
						</div>
					</div>

					<div class="adestek-field">
						<label class="adestek-checkbox">
							<input
								type="checkbox"
								name="<?php echo esc_attr( self::OPTION_KEY ); ?>[enable_floating]"
								value="1"
								<?php checked( $settings['enable_floating'], '1' ); ?>
							/>
							<span><?php esc_html_e( 'Enable floating support widget site-wide', 'a-destek-support' ); ?></span>
						</label>
					</div>

					<div class="adestek-field">
						<label class="adestek-checkbox">
							<input
								type="checkbox"
								name="<?php echo esc_attr( self::OPTION_KEY ); ?>[show_powered_by]"
								value="1"
								<?php checked( $settings['show_powered_by'], '1' ); ?>
							/>
							<span><?php esc_html_e( 'Show "Powered by Atlas Software" credit in the public support widget (optional)', 'a-destek-support' ); ?></span>
						</label>
					</div>

					<?php submit_button( __( 'Save Integration Settings', 'a-destek-support' ), 'primary adestek-submit' ); ?>
				</form>

				<div class="adestek-shortcode-box">
					<p class="adestek-section-title">
						<?php esc_html_e( 'Inline Customer Portal Shortcode', 'a-destek-support' ); ?>
					</p>
					<p class="adestek-section-desc">
						<?php esc_html_e( 'Embed the full monochrome ticket portal directly into any WordPress page or post:', 'a-destek-support' ); ?>
					</p>
					<div class="adestek-code">[a_destek_portal]</div>
				</div>

				<div class="adestek-footer">
					<span>A-Destek v<?php echo esc_html( self::VERSION ); ?></span>
					<a href="https://adestek.atlasyazilim.org" target="_blank" rel="noopener noreferrer" class="adestek-powered">
						<span><?php esc_html_e( 'Powered by', 'a-destek-support' ); ?></span>
						<img
							src="<?php echo esc_url( $atlas_logo ); ?>"
							alt="<?php echo esc_attr__( 'Atlas Software', 'a-destek-support' ); ?>"
							class="adestek-atlas-logo"
						/>
					</a>
				</div>
			</div>
		</div>
		<?php
	}

	private static function register_widget_script(): void {
		if ( wp_script_is( self::SCRIPT_HANDLE, 'registered' ) ) {
			return;
		}

		wp_register_script(
			self::SCRIPT_HANDLE,
			plugins_url( 'assets/js/a-destek.js', __FILE__ ),
			array(),
			self::VERSION,
			array(
				'in_footer' => true,
				'strategy'  => 'defer',
			)
		);
	}

	private static function build_widget_config( array $settings, array $overrides = array() ): array {
		$config = array(
			'apiUrl'       => $settings['api_url'],
			'projectKey'   => $settings['project_key'],
			'position'     => $settings['position'],
			'mode'         => 'floating',
			'hideBranding' => ( '1' !== $settings['show_powered_by'] ),
		);

		if ( ! empty( $settings['locale'] ) && 'auto' !== $settings['locale'] ) {
			$config['locale'] = $settings['locale'];
		}

		if ( is_user_logged_in() ) {
			$user = wp_get_current_user();
			if ( $user && ! empty( $user->user_email ) ) {
				$email    = strtolower( trim( (string) $user->user_email ) );
				$customer = array(
					'email'      => $email,
					'name'       => $user->display_name ? (string) $user->display_name : (string) $user->user_login,
					'externalId' => 'wp_' . (string) $user->ID,
				);
				if ( '' !== (string) $settings['hmac_secret'] ) {
					$customer['identityHash'] = hash_hmac( 'sha256', $email, (string) $settings['hmac_secret'] );
				}
				$config['customer'] = $customer;
			}
		}

		return array_merge( $config, $overrides );
	}

	private static function enqueue_init_script( array $config ): void {
		self::register_widget_script();
		wp_enqueue_script( self::SCRIPT_HANDLE );

		$json_config = wp_json_encode( $config );
		if ( false === $json_config ) {
			return;
		}

		$inline_js = sprintf(
			'(function(){var boot=function(){if(window.ADestek&&typeof window.ADestek.init==="function"){window.ADestek.init(%s);}};if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",boot,{once:true});}else{boot();}})();',
			$json_config
		);

		wp_add_inline_script( self::SCRIPT_HANDLE, $inline_js, 'after' );
	}

	public static function enqueue_frontend_assets(): void {
		self::register_widget_script();

		$settings = self::get_settings();
		if ( '1' !== $settings['enable_floating'] ) {
			return;
		}
		if ( empty( $settings['api_url'] ) || empty( $settings['project_key'] ) ) {
			return;
		}

		self::enqueue_init_script(
			self::build_widget_config( $settings, array( 'mode' => 'floating' ) )
		);
	}

	public static function render_portal_shortcode(): string {
		$settings = self::get_settings();
		if ( empty( $settings['api_url'] ) || empty( $settings['project_key'] ) ) {
			return sprintf(
				'<div class="adestek-portal-notice">%s</div>',
				esc_html__( 'A-Destek is not configured yet. Set API URL and Project Key in WordPress Settings -> A-Destek.', 'a-destek-support' )
			);
		}

		$mount_id = 'adestek-portal-' . wp_generate_uuid4();
		self::enqueue_init_script(
			self::build_widget_config(
				$settings,
				array(
					'mode'  => 'inline',
					'mount' => '#' . $mount_id,
				)
			)
		);

		return sprintf( '<div id="%s"></div>', esc_attr( $mount_id ) );
	}
}

ADestek_Support_Plugin::boot();

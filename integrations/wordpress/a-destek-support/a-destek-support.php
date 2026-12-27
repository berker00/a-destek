<?php
/**
 * Plugin Name:       A-Destek Support
 * Plugin URI:        https://github.com/berker00/a-destek
 * Description:       Connect your WordPress site to a self-hosted A-Destek ticket and customer support server with automatic HMAC user verification and [a_destek_portal] shortcode.
 * Version:           0.1.0
 * Requires at least: 6.0
 * Requires PHP:      8.0
 * Author:            A-Destek Contributors
 * License:           MIT
 * Text Domain:       a-destek-support
 */

if (!defined('ABSPATH')) {
    exit;
}

final class ADestek_Support_Plugin
{
    private const OPTION_KEY = 'adestek_support_settings';

    public static function boot(): void
    {
        add_action('admin_menu', [self::class, 'register_settings_page']);
        add_action('admin_init', [self::class, 'register_settings']);
        add_action('wp_footer', [self::class, 'render_floating_widget']);
        add_shortcode('a_destek_portal', [self::class, 'render_portal_shortcode']);
    }

    public static function get_settings(): array
    {
        $defaults = [
            'api_url'         => '',
            'project_key'     => '',
            'hmac_secret'     => '',
            'position'        => 'bottom-right',
            'locale'          => 'auto',
            'enable_floating' => '1',
        ];
        $saved = get_option(self::OPTION_KEY, []);
        if (!is_array($saved)) {
            $saved = [];
        }
        return array_merge($defaults, $saved);
    }

    public static function register_settings_page(): void
    {
        add_options_page(
            'A-Destek Support',
            'A-Destek',
            'manage_options',
            'a-destek-support',
            [self::class, 'render_settings_page']
        );
    }

    public static function register_settings(): void
    {
        register_setting(
            'adestek_support_group',
            self::OPTION_KEY,
            [self::class, 'sanitize_settings']
        );
    }

    public static function sanitize_settings($input): array
    {
        if (!is_array($input)) {
            return self::get_settings();
        }
        $position = ($input['position'] ?? 'bottom-right') === 'bottom-left'
            ? 'bottom-left'
            : 'bottom-right';
        $raw_locale = (string) ($input['locale'] ?? 'auto');
        $locale = in_array($raw_locale, ['auto', 'tr', 'en'], true) ? $raw_locale : 'auto';

        return [
            'api_url'         => untrailingslashit(esc_url_raw(trim((string) ($input['api_url'] ?? '')))),
            'project_key'     => sanitize_text_field(trim((string) ($input['project_key'] ?? ''))),
            'hmac_secret'     => sanitize_text_field(trim((string) ($input['hmac_secret'] ?? ''))),
            'position'        => $position,
            'locale'          => $locale,
            'enable_floating' => !empty($input['enable_floating']) ? '1' : '0',
        ];
    }

    public static function render_settings_page(): void
    {
        if (!current_user_can('manage_options')) {
            return;
        }
        $settings = self::get_settings();
        ?>
        <div class="wrap" style="max-width:760px;">
            <style>
                .adestek-card {
                    background: #ffffff;
                    border: 1px solid #e4e4e7;
                    padding: 24px;
                    margin-top: 16px;
                }
                .adestek-header {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    padding-bottom: 16px;
                    border-bottom: 1px solid #f4f4f5;
                    margin-bottom: 20px;
                }
                .adestek-title {
                    margin: 0;
                    font-size: 18px;
                    font-weight: 600;
                    color: #09090b;
                }
                .adestek-sub {
                    margin: 2px 0 0;
                    font-size: 12px;
                    color: #71717a;
                }
                .adestek-field {
                    margin-bottom: 16px;
                }
                .adestek-field label {
                    display: block;
                    font-size: 11px;
                    font-weight: 600;
                    text-transform: uppercase;
                    letter-spacing: 0.05em;
                    color: #52525b;
                    margin-bottom: 6px;
                }
                .adestek-field input[type="text"],
                .adestek-field input[type="url"],
                .adestek-field input[type="password"],
                .adestek-field select {
                    width: 100%;
                    max-width: 100%;
                    padding: 8px 10px;
                    border: 1px solid #d4d4d8;
                    border-radius: 4px;
                    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                    font-size: 13px;
                    color: #09090b;
                }
                .adestek-submit {
                    background: #09090b !important;
                    border-color: #09090b !important;
                    color: #ffffff !important;
                    border-radius: 4px !important;
                    padding: 6px 16px !important;
                    font-weight: 500 !important;
                }
                .adestek-code {
                    background: #09090b;
                    color: #f4f4f5;
                    padding: 12px 14px;
                    border-radius: 4px;
                    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                    font-size: 12px;
                }
            </style>

            <div class="adestek-card">
                <div class="adestek-header">
                    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true">
                        <rect x="2" y="2" width="20" height="20" rx="4" fill="#09090b"/>
                        <path d="M7.5 16.5L12 7L16.5 16.5M9.2 13.4H14.8" stroke="#ffffff" stroke-width="1.9" stroke-linecap="square"/>
                    </svg>
                    <div>
                        <h1 class="adestek-title">A-Destek Support Integration</h1>
                        <p class="adestek-sub">Connect your WordPress installation to your self-hosted A-Destek Core API.</p>
                    </div>
                </div>

                <form method="post" action="options.php">
                    <?php settings_fields('adestek_support_group'); ?>

                    <div class="adestek-field">
                        <label for="adestek_api_url">A-Destek API Base URL</label>
                        <input
                            id="adestek_api_url"
                            name="<?php echo esc_attr(self::OPTION_KEY); ?>[api_url]"
                            type="url"
                            value="<?php echo esc_attr($settings['api_url']); ?>"
                            placeholder="https://support-api.yourdomain.com"
                            required
                        />
                    </div>

                    <div class="adestek-field">
                        <label for="adestek_project_key">Public Project Key (X-ADestek-Key)</label>
                        <input
                            id="adestek_project_key"
                            name="<?php echo esc_attr(self::OPTION_KEY); ?>[project_key]"
                            type="text"
                            value="<?php echo esc_attr($settings['project_key']); ?>"
                            placeholder="adk_live_..."
                            required
                        />
                    </div>

                    <div class="adestek-field">
                        <label for="adestek_hmac_secret">HMAC Identity Secret (For Automatic Logged-In User Verification)</label>
                        <input
                            id="adestek_hmac_secret"
                            name="<?php echo esc_attr(self::OPTION_KEY); ?>[hmac_secret]"
                            type="password"
                            value="<?php echo esc_attr($settings['hmac_secret']); ?>"
                            placeholder="adk_hmac_..."
                        />
                    </div>

                    <div class="adestek-field">
                        <label for="adestek_position">Floating Widget Position</label>
                        <select id="adestek_position" name="<?php echo esc_attr(self::OPTION_KEY); ?>[position]">
                            <option value="bottom-right" <?php selected($settings['position'], 'bottom-right'); ?>>Bottom Right</option>
                            <option value="bottom-left" <?php selected($settings['position'], 'bottom-left'); ?>>Bottom Left</option>
                        </select>
                    </div>

                    <div class="adestek-field">
                        <label for="adestek_locale">Widget Language</label>
                        <select id="adestek_locale" name="<?php echo esc_attr(self::OPTION_KEY); ?>[locale]">
                            <option value="auto" <?php selected($settings['locale'], 'auto'); ?>>Project Default (Auto)</option>
                            <option value="tr" <?php selected($settings['locale'], 'tr'); ?>>Türkçe (TR)</option>
                            <option value="en" <?php selected($settings['locale'], 'en'); ?>>English (EN)</option>
                        </select>
                    </div>

                    <div class="adestek-field">
                        <label style="display:flex;align-items:center;gap:8px;text-transform:none;letter-spacing:0;font-size:13px;color:#09090b;">
                            <input
                                type="checkbox"
                                name="<?php echo esc_attr(self::OPTION_KEY); ?>[enable_floating]"
                                value="1"
                                <?php checked($settings['enable_floating'], '1'); ?>
                            />
                            Enable floating support widget site-wide
                        </label>
                    </div>

                    <?php submit_button('Save Integration Settings', 'primary adestek-submit'); ?>
                </form>

                <div style="margin-top:24px;padding-top:16px;border-top:1px solid #f4f4f5;">
                    <p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#09090b;">Inline Customer Portal Shortcode</p>
                    <p style="margin:0 0 8px;font-size:12px;color:#71717a;">Embed the full monochrome ticket portal directly into any WordPress page:</p>
                    <div class="adestek-code">[a_destek_portal]</div>
                </div>
            </div>
        </div>
        <?php
    }

    private static function build_user_attributes(string $hmac_secret): array
    {
        if (!is_user_logged_in()) {
            return [];
        }
        $user = wp_get_current_user();
        if (!$user || empty($user->user_email)) {
            return [];
        }
        $email = strtolower(trim((string) $user->user_email));
        $attrs = [
            'data-user-email' => $email,
            'data-user-name'  => $user->display_name ?: $user->user_login,
            'data-user-id'    => 'wp_' . (string) $user->ID,
        ];
        if ($hmac_secret !== '') {
            $attrs['data-user-hash'] = hash_hmac('sha256', $email, $hmac_secret);
        }
        return $attrs;
    }

    private static function render_script_tag(array $settings, array $extra_attrs = []): string
    {
        if (empty($settings['api_url']) || empty($settings['project_key'])) {
            return '';
        }

        $widget_src = untrailingslashit($settings['api_url']) . '/widget/a-destek.js';
        $attrs = array_merge(
            [
                'src'              => $widget_src,
                'data-api-url'     => $settings['api_url'],
                'data-project-key' => $settings['project_key'],
                'data-position'    => $settings['position'],
                'data-locale'      => ($settings['locale'] ?? 'auto') !== 'auto' ? $settings['locale'] : '',
            ],
            self::build_user_attributes((string) $settings['hmac_secret']),
            $extra_attrs
        );

        $html_attrs = [];
        foreach ($attrs as $key => $value) {
            if ($value === '') {
                continue;
            }
            $html_attrs[] = sprintf('%s="%s"', esc_attr($key), esc_attr((string) $value));
        }

        return '<script ' . implode(' ', $html_attrs) . ' defer></script>';
    }

    public static function render_floating_widget(): void
    {
        $settings = self::get_settings();
        if ($settings['enable_floating'] !== '1') {
            return;
        }
        echo self::render_script_tag($settings, ['data-mode' => 'floating']); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
    }

    public static function render_portal_shortcode(): string
    {
        $settings = self::get_settings();
        if (empty($settings['api_url']) || empty($settings['project_key'])) {
            return '<div style="border:1px solid #d4d4d8;padding:16px;font-size:13px;color:#52525b;">A-Destek is not configured yet. Set API URL and Project Key in WordPress Settings &rarr; A-Destek.</div>';
        }
        $mount_id = 'adestek-portal-' . wp_generate_uuid4();
        $container = sprintf('<div id="%s"></div>', esc_attr($mount_id));
        $script = self::render_script_tag($settings, [
            'data-mode'  => 'inline',
            'data-mount' => '#' . $mount_id,
        ]);
        return $container . $script;
    }
}

ADestek_Support_Plugin::boot();

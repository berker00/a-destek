<?php
/**
 * Fired when the plugin is uninstalled.
 *
 * @package A-Destek Support
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

delete_option( 'adestek_support_settings' );
delete_site_option( 'adestek_support_settings' );

=== A-Destek Support ===
Contributors: adestek
Tags: support, helpdesk, ticket, customer-support, self-hosted
Requires at least: 6.0
Tested up to: 6.7
Requires PHP: 8.0
Stable tag: 0.1.0
License: MIT
License URI: https://opensource.org/licenses/MIT

Connect WordPress to a self-hosted A-Destek open-core ticket and support server with automatic HMAC user verification.

== Description ==

A-Destek Support connects your WordPress site to any self-hosted A-Destek Core API instance:

* Zero-dependency Shadow DOM monochrome support widget
* Automatic HMAC-SHA256 identity verification for logged-in WordPress users
* Inline customer ticket portal via [a_destek_portal] shortcode
* Lightweight footprint with zero extra database tables inside WordPress

== Installation ==

1. Upload the `a-destek-support` folder to `/wp-content/plugins/`.
2. Activate the plugin through the Plugins screen in WordPress.
3. Navigate to Settings -> A-Destek and enter your A-Destek API URL, Project Key, and HMAC Identity Secret.
4. Optionally place `[a_destek_portal]` on your Support or My Account page.

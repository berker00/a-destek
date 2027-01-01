=== A-Destek Support ===
Contributors: atlasyazilim
Tags: support, helpdesk, ticket, customer-support, self-hosted
Requires at least: 6.0
Tested up to: 7.2
Requires PHP: 8.0
Stable tag: 0.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Official WordPress connector for self-hosted A-Destek servers with Shadow DOM isolation, zero extra WP tables, and automatic HMAC-SHA256 SSO.

== Description ==

**A-Destek Support** is the official WordPress integration connector for the open-source, self-hosted [A-Destek](https://adestek.atlasyazilim.org) support and ticketing platform. Unlike traditional WordPress helpdesk plugins that store tickets inside your WordPress database, A-Destek Support bridges your WordPress site directly to your own A-Destek Core API server with **zero custom WordPress database tables**, **Shadow DOM CSS isolation**, and **automatic HMAC-SHA256 identity verification** for logged-in WordPress users.

= Key Features =

* **Shadow DOM Monochrome Widget:** Ships locally bundled inside the plugin with complete style isolation from your WordPress theme.
* **Automatic HMAC-SHA256 Identity Verification:** Logged-in WordPress users are verified automatically when your project HMAC secret is configured.
* **Inline Customer Support Portal:** Place `[a_destek_portal]` on any page or post to render a full inline support experience.
* **Bilingual Support (TR & EN):** Supports Turkish and English out of the box with per-site or automatic project language selection.
* **Real-Time Two-Way Messaging:** Instant Server-Sent Events (SSE) agent replies, typing indicators, automated A-Destek Bot welcome messages, and random Ticket IDs (`TK-XXXX-XXXX`).
* **Secure File Attachments:** Supports magic-byte validated uploads and in-app file inspection when enabled on your A-Destek server.
* **Lightweight & Clean Public Output:** Stores only a single WordPress option (`adestek_support_settings`), cleanly removed upon uninstall. Public widget credit badges are disabled by default and strictly opt-in from plugin settings.

Learn more and self-host A-Destek at [adestek.atlasyazilim.org](https://adestek.atlasyazilim.org) or inspect the open-source repository on [GitHub](https://github.com/berker00/a-destek).

== External Services ==

This plugin connects your WordPress site to your own self-hosted **A-Destek Core API** server (the URL you configure in Settings -> A-Destek). No data is sent to any third-party cloud unless you explicitly configure a hosted API URL.

When a visitor opens the widget, creates a ticket, sends a reply, or uploads a file, the following data is transmitted directly to your configured A-Destek API server:

* Customer email address, display name, ticket subject, priority, message content, and optional file attachments.
* For logged-in WordPress users (when configured): WordPress user ID, display name, email address, and an HMAC-SHA256 verification digest.
* Basic client diagnostics for support and IP abuse protection: client IP address, browser/OS summary, screen resolution, timezone, language, and originating page URL.

Project documentation and security policy: [https://adestek.atlasyazilim.org](https://adestek.atlasyazilim.org) and [https://github.com/berker00/a-destek](https://github.com/berker00/a-destek).

== Source Code & Build Information ==

The compiled widget bundle `assets/js/a-destek.js` included in this plugin is built directly from the open-source TypeScript codebase hosted at:

[https://github.com/berker00/a-destek/tree/main/packages/widget](https://github.com/berker00/a-destek/tree/main/packages/widget)

To reproduce the build from source:

1. Clone `https://github.com/berker00/a-destek.git`
2. Run `pnpm install`
3. Run `pnpm --filter @a-destek/widget build`
4. The output file is generated at `packages/widget/dist/a-destek.js`.

== Installation ==

1. Upload the `a-destek-support` folder to `/wp-content/plugins/`, or upload `a-destek-support.zip` via **Plugins -> Add New -> Upload Plugin**.
2. Activate **A-Destek Support** from the Plugins screen.
3. Go to **Settings -> A-Destek** and enter your self-hosted A-Destek API Base URL, Public Project Key (`adk_live_...`), and optional HMAC Identity Secret (`adk_hmac_...`).
4. Choose your preferred widget position and language (`Auto`, `TR`, or `EN`) and click **Save Integration Settings**.
5. Optionally insert the `[a_destek_portal]` shortcode into any Support or Account page for inline portal mode.

== Frequently Asked Questions ==

= Do I need an A-Destek server to use this plugin? =

Yes. This plugin connects WordPress to your self-hosted A-Destek Core API instance. You can deploy A-Destek in under a minute using Docker Compose from [https://github.com/berker00/a-destek](https://github.com/berker00/a-destek).

= Does this plugin add extra database tables to WordPress? =

No. All tickets, messages, archives, and attachments are stored in your A-Destek PostgreSQL database. WordPress only stores one lightweight settings option (`adestek_support_settings`), which is automatically deleted if you uninstall the plugin.

= Will the widget CSS conflict with my WordPress theme? =

No. The widget renders inside an isolated Shadow DOM Web Component (`<a-destek-widget>`), keeping host theme CSS and widget CSS completely separate.

= How does HMAC user verification work? =

When you enter your project's HMAC Identity Secret in Settings -> A-Destek, the plugin computes an HMAC-SHA256 digest of the logged-in WordPress user's email address server-side. Your A-Destek server verifies this digest and marks the customer as verified in the support queue.

== Screenshots ==

1. Monochrome A-Destek Support settings page inside WordPress Admin.
2. Floating Shadow DOM customer support widget with random Ticket ID and bottom-docked reply box.
3. Inline customer support portal rendered via the [a_destek_portal] shortcode.

== Changelog ==

= 0.1.0 =
* Initial release for WordPress.org Plugin Directory.
* Locally bundled Shadow DOM support widget (`a-destek.js`) enqueued via standard WordPress script APIs.
* Automatic HMAC-SHA256 identity verification for logged-in WordPress users.
* `[a_destek_portal]` inline portal shortcode.
* Bilingual Turkish (`TR`) and English (`EN`) widget localization support.
* Clean `uninstall.php` option cleanup.

== Upgrade Notice ==

= 0.1.0 =
Initial public release of A-Destek Support.

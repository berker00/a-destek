<p align="center">
  <img src="./logo/adestekwithslogan.png" alt="A-Destek — Open Source Ticket & Support" width="420" />
</p>

<p align="center">
  <strong>Next-Generation Self-Hosted, Platform-Agnostic Open-Core Ticket &amp; Customer Support Infrastructure</strong>
</p>

<p align="center">
  <strong>English</strong> &nbsp;|&nbsp; <a href="./README.tr.md">Türkçe</a>
</p>

<p align="center">
  <a href="https://adestek.atlasyazilim.org">Website (adestek.atlasyazilim.org)</a>
  &nbsp;&middot;&nbsp;
  <a href="#quick-start-self-hosted-docker">Quick Start</a>
  &nbsp;&middot;&nbsp;
  <a href="#complete-feature-guide">Features &amp; Usage</a>
  &nbsp;&middot;&nbsp;
  <a href="#universal-integration-examples">Integrations</a>
  &nbsp;&middot;&nbsp;
  <a href="#security-architecture">Security</a>
  &nbsp;&middot;&nbsp;
  <a href="#licensing-open-core-model">Licensing</a>
</p>

---

## Overview

**A-Destek** is a self-hosted, open-core customer support and internal helpdesk platform built to connect seamlessly with **any programming language, framework, mobile app, or website** — including a zero-dependency Shadow DOM widget, a native WordPress plugin, a TypeScript/JavaScript SDK, and an OpenAPI-documented REST API.

Designed with a strictly monochrome corporate aesthetic and engineered for security from day one, A-Destek gives teams complete data ownership on their own infrastructure while offering optional perpetual lifetime upgrades for advanced enterprise capabilities.

- **Official Website:** [https://adestek.atlasyazilim.org](https://adestek.atlasyazilim.org)
- **License Model:** Open-Core (MIT Core + Optional Perpetual Pro/Agency Lifetime Keys)
- **Languages:** Native Turkish (`TR`) and English (`EN`) across the Admin Console and Customer Widget

---

## Architecture & Monorepo Map

| Package / App | Path | Responsibility |
| :--- | :--- | :--- |
| **Core API** | [`apps/api`](./apps/api) | Fastify + TypeScript + Drizzle ORM + PostgreSQL + SSE real-time streams + OpenAPI (`/docs`) + GZIP archival + security guards |
| **Admin Console** | [`apps/web`](./apps/web) | Monochrome corporate Next.js 15 + Tailwind CSS + Lucide Icons console (mobile, tablet, and desktop responsive) |
| **Universal Widget** | [`packages/widget`](./packages/widget) | Zero-dependency Shadow DOM Web Component (`a-destek.js`), floating widget and inline portal modes |
| **JavaScript / TS SDK** | [`packages/sdk-js`](./packages/sdk-js) | Universal `fetch`-based client (`@a-destek/sdk`) for Node.js, Edge runtimes, and browsers |
| **Licensing Engine** | [`packages/licensing`](./packages/licensing) | Hardened Ed25519 cryptographic signature verifier with domain lock and activation limits |
| **Shared Contracts** | [`packages/shared`](./packages/shared) | Zod validation schemas, role definitions, safe file extension allowlist, and tier metadata |
| **WordPress Plugin** | [`integrations/wordpress/a-destek-support`](./integrations/wordpress/a-destek-support) | Official WordPress plugin with admin settings, HMAC SSO verification, and `[a_destek_portal]` shortcode |
| **HTML Demo** | [`examples/html-demo`](./examples/html-demo) | Pure static HTML examples demonstrating floating widget and inline portal embedding |

---

## Complete Feature Guide

Below is a full breakdown of every A-Destek capability, what it does, and how to use it.

### 1. Universal Embeddable Support Widget (Shadow DOM)
- **What it does:** Embeds a complete support experience into any website with a single `<script>` tag. All CSS lives inside an isolated Shadow DOM so host site styles never collide.
- **Key behavior:**
  - **IP-Scoped Single Active Ticket:** Customers can maintain one active ticket per IP address at a time. Historical email-based ticket lookups are disabled by default to prevent data leakage; once closed, old threads are no longer browsable from the widget.
  - **Random Public Ticket ID (`TK-XXXX-XXXX`):** Customers never see sequential database ticket numbers (`#1`, `#2`). Every ticket receives a cryptographically random public code with a one-click Copy button and a reminder to save it.
  - **Bottom-Anchored Thread & Auto-Scroll:** Opening an active conversation immediately scrolls to the latest message with a pinned bottom reply box and flex-sized message bubbles.
  - **4-Minute Inactivity Countdown & 5-Minute Auto-Close:** If the customer does not send a message for 4 minutes, a live 1-minute countdown banner appears (`00:59` ... `00:00`). At 5 minutes, the server automatically closes and archives the ticket and notifies both sides via SSE.
  - **Real-Time Two-Way Messaging & Typing Indicator:** Agent replies and typing indicators appear instantaneously in the widget without page reloads.
  - **Bilingual (`TR` / `EN`):** Configurable per project or per embed tag, with an instant in-widget language switcher.

### 2. A-Destek Bot Automated Welcome Messages
- **What it does:** Automatically greets customers with a branded `A-Destek Bot` welcome card before submission and inserts an automated bot welcome reply into the ticket conversation the moment a customer connects.
- **How to use:** Open **Tickets** -> click **Welcome Message** in the top bar -> toggle **Enabled / Disabled**, customize the bot sender name (`A-Destek Bot`) and localized Turkish/English welcome messages, inspect the live preview, and save.

### 3. Live Customer Keystroke Preview (Pro / Agency Lifetime)
- **What it does:** Streams what customers are typing in real time — both new ticket drafts before submission and in-progress replies inside existing threads — directly into the Support Panel via SSE.
- **How to use:** Activate a Pro Lifetime or Agency Lifetime license under **License & Plan**. The live stream badge in the Support Queue switches to **Live Stream** automatically.

### 4. Secure Bidirectional File Sharing & 13-Format In-App File Inspector
- **What it does:** Lets customers and agents share files safely while inspecting every supported format directly inside the browser without downloading untrusted files to disk.
- **Supported formats (13 safe types):** `png`, `jpg`, `jpeg`, `webp`, `gif`, `pdf`, `txt`, `md`, `json`, `csv`, `xlsx`, `docx`, `zip`.
- **Security layers:**
  - Magic-byte binary signature validation (rejects spoofed extensions).
  - Path traversal (`../`), Unicode BiDi spoofing, and double-extension (`.php.png`) rejection.
  - Dangerous formats (`.exe`, `.php`, `.sh`, `.js`, `.html`, `.svg`) are permanently blocked.
  - Files are stored on disk under random UUID names and always downloaded with system-generated safe filenames (`adestek-<12hex>.<ext>`) and strict `nosniff` + sandbox CSP headers.
- **How to use:** Administrators configure the master switch, customer/agent permissions, max file size (`1 MB – 25 MB`), and allowed extensions under **Files & Security**. Click the eye icon on any attachment in a ticket or internal consultation to inspect its contents safely in-app.

### 5. Internal Desk & Department Consultations
- **What it does:** Enables support agents to consult back-office departments (e.g., Accounting, Legal, Engineering) inside the same platform without exposing internal discussions to external customers.
- **How to use:**
  1. Administrators create departments and assign users under **Internal Desk -> Departments & Staff**.
  2. From any customer ticket, an agent clicks **Ask Department**, picks a department, and sends a question.
  3. Assigned `Department Staff` users log in to see **only** Internal Desk requests for their departments, along with a read-only view of the linked customer ticket messages and files. They reply strictly to the internal support staff.
  4. Completed internal requests can be moved out of the active queue with **Close & Archive** and viewed or reopened later under **Archived**.

### 6. Role-Based Access Control (RBAC) & Admin Overview Dashboard
- **Four built-in roles:**
  - **System Owner (`owner`) & Administrator (`admin`):** Land on the live **Admin Overview Dashboard** (active/archived ticket metrics, status distribution bar, system health modules, live customer & internal queues, team workload, project traffic) with full access to all configuration screens.
  - **Support Agent (`agent`):** Lands directly on **Tickets** with access to Support Queue, Internal Desk, and Canned Responses (project secrets, webhooks, license, and team deletion are restricted).
  - **Department Staff (`department_staff`):** Strictly isolated to **Internal Desk** for their assigned departments; cannot view the customer inbox or receive customer SSE events.

### 7. Customer Telemetry & One-Click IP Ban System
- **What it does:** Captures customer IP address, browser/OS summary, screen resolution, browser language, timezone, and originating page URL on each ticket.
- **How to use:** Open any ticket to review telemetry in the header bar and click **Ban IP** / **Unban IP** in one click. Manage the full banned IP list or manually add IPs under **Files & Security**. Banned IPs are immediately blocked across all public widget and upload endpoints (`403 IP_BANNED`).

### 8. Automatic Ticket & Internal Request Archival
- **What it does:** When a customer ticket is marked **Resolved** or **Closed** (manually or via 5-minute timeout), or when an internal request is closed, the system automatically compresses the message thread with GZIP Level-9 into an archive table and purges hot message rows to keep active database tables fast and compact.
- **How to use:** Closed items automatically move from **Active** to **Resolved & Archived**. Opening an archived item transparently decompresses the full transcript and attachments in read-only mode; clicking **Reopen** restores it cleanly to active storage.

### 9. Instant Ticket ID Filtering & Search
- **What it does:** Typing or pasting a customer's saved `TK-XXXX-XXXX` Ticket ID into the Support Panel search box searches across both Active and Archived tickets simultaneously and automatically opens the exact matching thread.

### 10. Signed Outgoing Webhooks (HMAC-SHA256)
- **What it does:** Dispatches real-time signed JSON webhooks (`ticket.created`, `ticket.updated`, `ticket.replied`, `ticket.closed`) to Slack, Discord, n8n, or custom backend services using `X-ADestek-Signature: sha256=<hex>`.
- **How to use:** Register endpoints under **Webhooks** and verify incoming payloads with the generated webhook secret.

### 11. WordPress Native Plugin
- **What it does:** Connects any WordPress site to A-Destek with zero manual coding.
- **How to use:** Copy [`integrations/wordpress/a-destek-support`](./integrations/wordpress/a-destek-support) into `wp-content/plugins/`, activate **A-Destek Support**, enter your API URL, Project Key, HMAC Secret, and preferred locale (`tr` or `en`). Logged-in WordPress users are automatically verified via HMAC-SHA256 SSO. Use `[a_destek_portal]` on any page for an inline support portal.

---

## Quick Start (Self-Hosted Docker)

### Prerequisites
- Docker & Docker Compose v2
- A PostgreSQL database (included in `docker-compose.yml`)

### 1. Clone and Configure

```bash
git clone https://github.com/berker00/a-destek.git
cd a-destek
cp .env.example .env
```

Edit `.env` and set a strong random `JWT_SECRET` (minimum 32 characters — required in production):

```bash
openssl rand -hex 48
```

### 2. Start Services

```bash
docker compose up -d --build
```

### 3. Open the Console

- **Admin Console:** `http://localhost:3000` (opens the First-Time Owner Setup wizard automatically on a fresh database)
- **Core API Health:** `http://localhost:4000/health`
- **OpenAPI / Swagger Docs:** `http://localhost:4000/docs`
- **Embeddable Widget Bundle:** `http://localhost:4000/widget/a-destek.js`

---

## Environment Variables Reference

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `JWT_SECRET` | Yes (Prod) | Ephemeral in dev | Strong random string (`>= 32` chars). API refuses to start in production if weak or missing |
| `API_PORT` | No | `4000` | Core API listening port |
| `API_HOST` | No | `0.0.0.0` | Core API bind address |
| `CORS_ORIGINS` | No | `http://localhost:3000,http://localhost:4000` | Allowed origins |
| `TRUST_PROXY` | No | `false` | Set `true` **only** when running behind a trusted reverse proxy (Nginx, Caddy, Cloudflare) |
| `APP_URL` | No | `http://localhost:3000` | Public URL of your A-Destek instance (used for domain-locked licenses) |
| `NEXT_PUBLIC_API_URL` | Yes | `http://localhost:4000` | Public Core API URL used by the Web Console |
| `NEXT_PUBLIC_WIDGET_URL` | No | `${NEXT_PUBLIC_API_URL}/widget/a-destek.js` | Public widget script URL shown in embed snippets |
| `ADESTEK_LICENSE_KEY` | No | — | Optional lifetime license key pre-loaded on startup |
| `TICKET_INACTIVITY_TIMEOUT_MINUTES` | No | `5` | Minutes of customer inactivity before automatic ticket timeout closure |

---

## Local Development

```bash
pnpm install
docker compose up -d postgres
cp .env.example .env
pnpm build
pnpm dev
```

Run automated test suites and typechecks:

```bash
pnpm test
pnpm typecheck
```

---

## Universal Integration Examples

### 1. Any Website (HTML / React / Vue / Next.js / Shopify / Static)

Copy your project key from **Projects & Embed** inside the Admin Console and add a single script tag before `</body>`:

```html
<script
  src="https://your-adestek-api.example.com/widget/a-destek.js"
  data-api-url="https://your-adestek-api.example.com"
  data-project-key="adk_live_YOUR_PROJECT_KEY"
  data-locale="en"
  data-position="bottom-right"
  defer
></script>
```

Programmatic control:

```js
window.ADestek?.open();
window.ADestek?.close();
window.ADestek?.setLocale("tr");
```

### 2. Inline Portal Mode

```html
<div id="support-portal"></div>
<script
  src="https://your-adestek-api.example.com/widget/a-destek.js"
  data-api-url="https://your-adestek-api.example.com"
  data-project-key="adk_live_YOUR_PROJECT_KEY"
  data-mode="inline"
  data-mount="#support-portal"
  defer
></script>
```

### 3. JavaScript / TypeScript SDK (`@a-destek/sdk`)

```ts
import { ADestekClient } from "@a-destek/sdk";

const client = new ADestekClient({
  apiUrl: "https://your-adestek-api.example.com",
  projectKey: "adk_live_YOUR_PROJECT_KEY",
});

const { ticket } = await client.createTicket({
  subject: "Invoice question",
  body: "Could you verify payment for order #4021?",
  priority: "normal",
  customer: { email: "customer@example.com", name: "Alex Rivera" },
});
```

### 4. Any Backend Language (Python / Go / PHP / Java / C# / cURL)

```bash
curl -X POST https://your-adestek-api.example.com/v1/public/tickets \
  -H "Content-Type: application/json" \
  -H "X-ADestek-Key: adk_live_YOUR_PROJECT_KEY" \
  -d '{
    "subject": "API integration inquiry",
    "body": "Testing ticket creation from backend service.",
    "priority": "normal",
    "customer": { "email": "ops@company.com", "name": "Ops Team" }
  }'
```

---

## Security Architecture

A-Destek ships with defense-in-depth protections enabled by default:

- **Authentication & Password Hashing:** `scrypt` password hashing with random per-user salts, constant-time comparison (`crypto.timingSafeEqual`), and JWT session tokens (strong `JWT_SECRET` enforced in production).
- **Strict RBAC & Secret Redaction:** Admin-only endpoints (`requireAdmin`), support-agent isolation (`requireSupportAgent`), `department_staff` SSE & inbox isolation, and automatic redaction of project `hmacSecret` / `apiKey` for non-admin users.
- **Rate Limiting:** Sliding-window IP/account rate limiting on authentication, license activation, ticket creation, replies, file uploads, and live typing streams.
- **Proxy Spoofing Defense:** `X-Forwarded-For` / `X-Real-IP` headers are ignored unless `TRUST_PROXY=true` is explicitly configured.
- **Webhook SSRF & DNS Rebinding Protection:** Blocks non-HTTP(S) protocols, loopback, RFC1918 private networks, cloud metadata IPs (`169.254.169.254`), and HTTP redirects on both registration and dispatch.
- **Hardened File Uploads:** Magic-byte verification, extension allowlisting, filename sanitization, UUID disk isolation, sandbox CSP, and `X-Content-Type-Options: nosniff`.
- **Shadow DOM & CSS Sanitization:** Custom widget CSS is sanitized server-side and client-side to prevent `<style>` breakout and XSS vectors.

See [SECURITY.md](./SECURITY.md) for responsible disclosure instructions.

---

## Licensing (Open-Core Model)

A-Destek uses a dual-license open-core model combining **MIT Open Source** with optional perpetual **Lifetime License Keys** verified via Ed25519 cryptographic signatures and the official Atlas Software License Authority.

| Capability | Community (MIT) | Pro Lifetime | Agency Lifetime |
| :--- | :---: | :---: | :---: |
| Core Ticket Engine, REST API, OpenAPI, SDK | Included | Included | Included |
| Embeddable Shadow DOM Widget & WordPress Plugin | Included | Included | Included |
| A-Destek Bot Welcome Messages & IP Bans | Included | Included | Included |
| Secure File Sharing & 13-Format Inspector | Included | Included | Included |
| Connected Projects | 1 | 5 | Unlimited |
| Support Agents & Staff Seats | 3 | Unlimited | Unlimited |
| Internal Departments | 1 | 10 | Unlimited |
| Signed Outgoing Webhooks | 1 | Unlimited | Unlimited |
| White-Label Widget (Remove Branding) | — | Included | Included |
| Live Customer Keystroke Preview (SSE) | — | Included | Included |
| Custom Widget CSS Injection | — | — | Included |
| Compliance & Enterprise Modules | — | — | Included |

- **Community Edition:** Licensed under the [MIT License](./LICENSE).
- **Pro & Agency Lifetime Modules:** Licensed under the [A-Destek Commercial Enterprise License](./LICENSE-EE).
- **Official Product Page & Licensing:** [https://adestek.atlasyazilim.org](https://adestek.atlasyazilim.org)

---

## Contributing

Contributions, bug reports, and pull requests for the open-source core are welcome. Please run `pnpm test && pnpm typecheck && pnpm build` before opening a pull request and follow the monochrome corporate UI guidelines (Lucide icons only, no default emojis).

---

<p align="center">
  <br />
  <a href="https://adestek.atlasyazilim.org">
    <img src="./logo/atlas-software.png" alt="Atlas Software" width="130" />
  </a>
  <br />
  <sub>A-Destek v0.1.0 &middot; Powered by Atlas Software &middot; <a href="https://adestek.atlasyazilim.org">adestek.atlasyazilim.org</a></sub>
</p>

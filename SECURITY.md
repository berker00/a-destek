# Security Policy

## Supported Versions

Security updates are provided for the latest release on the `main` branch of **A-Destek**.

| Version | Supported |
| :--- | :--- |
| `0.1.x` | Yes |

## Built-In Security Controls

- **Authentication:** `scrypt` password hashing with random salts, constant-time verification, JWT signing with mandatory strong `JWT_SECRET` in production (`>= 32` characters).
- **Authorization:** Role-based access control (`owner`, `admin`, `agent`, `department_staff`) with strict SSE and API secret isolation.
- **Upload Protection:** Magic-byte validation, double-extension/path-traversal/BiDi rejection, strict safe extension allowlist, UUID disk storage, system-renamed downloads, and sandbox CSP headers.
- **Network Protection:** Built-in rate limiting on public and authentication routes, opt-in `TRUST_PROXY` IP extraction, and DNS-resolving SSRF + redirect protection on outgoing webhooks.
- **License Integrity:** Compiled-in Ed25519 public key verification combined with online activation and revocation checks.

## Reporting a Vulnerability

If you discover a security vulnerability in A-Destek, please **do not** open a public GitHub issue.

Instead, report it privately via the security contact channel listed on our official website:

- **Website:** [https://adestek.atlasyazilim.org](https://adestek.atlasyazilim.org)

Please include:
1. A clear description of the vulnerability and affected component.
2. Steps to reproduce or a minimal proof of concept.
3. Any suggested mitigation if known.

We aim to acknowledge reports within 48 hours and release verified fixes promptly.

import test from "node:test";
import assert from "node:assert/strict";
import {
  checkRateLimit,
  isPrivateOrReservedIp,
  sanitizeCustomCss,
  validateWebhookTargetUrl,
} from "./security-guards.js";

test("rate limiter enforces threshold and resets after window", () => {
  const baseTime = 1_700_000_000_000;
  const r1 = checkRateLimit("unit_test_bucket:1.2.3.4", 2, 10_000, baseTime);
  const r2 = checkRateLimit("unit_test_bucket:1.2.3.4", 2, 10_000, baseTime + 100);
  const r3 = checkRateLimit("unit_test_bucket:1.2.3.4", 2, 10_000, baseTime + 200);
  const r4 = checkRateLimit("unit_test_bucket:1.2.3.4", 2, 10_000, baseTime + 10_001);

  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 1);
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 0);
  assert.equal(r3.allowed, false);
  assert.equal(r4.allowed, true);
});

test("SSRF guard blocks private, loopback, metadata, and non-HTTP webhook targets", async () => {
  assert.equal(isPrivateOrReservedIp("127.0.0.1"), true);
  assert.equal(isPrivateOrReservedIp("169.254.169.254"), true);
  assert.equal(isPrivateOrReservedIp("10.0.0.5"), true);
  assert.equal(isPrivateOrReservedIp("172.16.0.1"), true);
  assert.equal(isPrivateOrReservedIp("192.168.1.10"), true);
  assert.equal(isPrivateOrReservedIp("::1"), true);
  assert.equal(isPrivateOrReservedIp("fe80::1"), true);
  assert.equal(isPrivateOrReservedIp("93.184.216.34"), false);

  const blockedCases = [
    "http://127.0.0.1:4000/v1/auth/status",
    "http://169.254.169.254/latest/meta-data/",
    "http://localhost:3000/hook",
    "http://metadata.google.internal/computeMetadata/v1/",
    "file:///etc/passwd",
    "https://user:pass@example.com/hook",
  ];
  for (const url of blockedCases) {
    const res = await validateWebhookTargetUrl(url);
    assert.equal(res.ok, false, `Expected ${url} to be blocked`);
  }

  const publicIpOk = await validateWebhookTargetUrl("https://93.184.216.34/webhook");
  assert.equal(publicIpOk.ok, true);
});

test("sanitizeCustomCss neutralizes style breakout and XSS vectors", () => {
  const malicious =
    `:host { --bg: #fff; } </style><script>alert(1)</script> @import url("https://evil.test/x.css"); background: url(javascript:alert(1)); width: expression(alert(2));`;
  const safe = sanitizeCustomCss(malicious);
  assert.ok(safe);
  assert.equal(safe.toLowerCase().includes("</style"), false);
  assert.equal(safe.toLowerCase().includes("<script"), false);
  assert.equal(safe.toLowerCase().includes("@import"), false);
  assert.equal(safe.toLowerCase().includes("javascript:"), false);
  assert.equal(safe.toLowerCase().includes("expression("), false);
});

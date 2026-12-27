import test from "node:test";
import assert from "node:assert/strict";
import {
  checkResourceLimit,
  generateLicenseKeyPair,
  getCommunityLicenseState,
  hasFeature,
  signLicense,
  verifyLicense,
} from "./index.js";

test("defaults to community edition when license key is missing", () => {
  const res = verifyLicense(null);
  assert.equal(res.valid, false);
  assert.equal(res.state.tier, "community");
  assert.equal(res.state.isLicensed, false);
  assert.equal(hasFeature(res.state, "white_label"), false);
  assert.equal(hasFeature(res.state, "live_typing_preview"), false);
  assert.equal(checkResourceLimit(res.state, "maxProjects", 0).allowed, true);
  assert.equal(checkResourceLimit(res.state, "maxProjects", 1).allowed, false);
  assert.equal(checkResourceLimit(res.state, "maxDepartments", 0).allowed, true);
  assert.equal(checkResourceLimit(res.state, "maxDepartments", 1).allowed, false);
});

test("signs and verifies a valid Pro Lifetime license offline", () => {
  const { publicKeyPem, privateKeyPem } = generateLicenseKeyPair();
  const key = signLicense(
    {
      id: "LIC-PRO-0001",
      tier: "pro_lifetime",
      licensee: "Atlas Software",
      email: "billing@atlas.dev",
      issuedAt: new Date().toISOString(),
      expiresAt: null,
    },
    privateKeyPem
  );

  const res = verifyLicense(key, publicKeyPem);
  assert.equal(res.valid, true);
  assert.equal(res.state.tier, "pro_lifetime");
  assert.equal(res.state.isLifetime, true);
  assert.equal(hasFeature(res.state, "white_label"), true);
  assert.equal(hasFeature(res.state, "live_typing_preview"), true);
  assert.equal(hasFeature(res.state, "ai_assistant"), true);
  assert.equal(hasFeature(res.state, "sso_saml"), false);
  assert.equal(checkResourceLimit(res.state, "maxProjects", 4).allowed, true);
  assert.equal(checkResourceLimit(res.state, "maxProjects", 5).allowed, false);
  assert.equal(checkResourceLimit(res.state, "maxAgents", 100).allowed, true);
  assert.equal(checkResourceLimit(res.state, "maxDepartments", 9).allowed, true);
  assert.equal(checkResourceLimit(res.state, "maxDepartments", 10).allowed, false);
});

test("signs and verifies an Agency Lifetime license with unlimited limits", () => {
  const { publicKeyPem, privateKeyPem } = generateLicenseKeyPair();
  const key = signLicense(
    {
      id: "LIC-AGY-0042",
      tier: "agency_lifetime",
      licensee: "Acme Agency",
      email: "ops@acme.io",
      issuedAt: new Date().toISOString(),
      expiresAt: null,
    },
    privateKeyPem
  );

  const res = verifyLicense(key, publicKeyPem);
  assert.equal(res.valid, true);
  assert.equal(res.state.tier, "agency_lifetime");
  assert.equal(hasFeature(res.state, "sso_saml"), true);
  assert.equal(hasFeature(res.state, "woocommerce_pro"), true);
  assert.equal(checkResourceLimit(res.state, "maxProjects", 999).allowed, true);
});

test("rejects tampered payload or wrong signature", () => {
  const { publicKeyPem, privateKeyPem } = generateLicenseKeyPair();
  const key = signLicense(
    {
      id: "LIC-PRO-0002",
      tier: "pro_lifetime",
      licensee: "Valid Corp",
      email: "valid@corp.com",
      issuedAt: new Date().toISOString(),
      expiresAt: null,
    },
    privateKeyPem
  );

  const parts = key.split(".");
  const tamperedPayload = Buffer.from(
    JSON.stringify({
      id: "LIC-PRO-0002",
      tier: "agency_lifetime",
      licensee: "Valid Corp",
      email: "valid@corp.com",
      issuedAt: new Date().toISOString(),
      expiresAt: null,
    })
  ).toString("base64url");

  const forgedKey = `${parts[0]}.${tamperedPayload}.${parts[2]}`;
  const res = verifyLicense(forgedKey, publicKeyPem);
  assert.equal(res.valid, false);
  assert.equal(res.reason, "INVALID_SIGNATURE");
  assert.deepEqual(res.state, getCommunityLicenseState());
});

test("rejects expired time-limited license", () => {
  const { publicKeyPem, privateKeyPem } = generateLicenseKeyPair();
  const key = signLicense(
    {
      id: "LIC-TRIAL-01",
      tier: "pro_lifetime",
      licensee: "Trial Org",
      email: "trial@org.com",
      issuedAt: "2024-01-01T00:00:00.000Z",
      expiresAt: "2024-02-01T00:00:00.000Z",
    },
    privateKeyPem
  );

  const res = verifyLicense(key, publicKeyPem);
  assert.equal(res.valid, false);
  assert.equal(res.reason, "LICENSE_EXPIRED");
});

test("enforces allowedDomains and ignores process.env public key spoofing", () => {
  const { publicKeyPem, privateKeyPem } = generateLicenseKeyPair();
  const key = signLicense(
    {
      id: "LIC-DOM-01",
      tier: "pro_lifetime",
      licensee: "Domain Locked Co",
      email: "ops@domainlocked.com",
      issuedAt: new Date().toISOString(),
      expiresAt: null,
      allowedDomains: ["support.domainlocked.com", "*.staging.domainlocked.com"],
      maxActivations: 2,
    },
    privateKeyPem
  );

  // Valid matching domain
  const ok1 = verifyLicense(key, publicKeyPem, "https://support.domainlocked.com:443");
  assert.equal(ok1.valid, true);
  assert.equal(ok1.state.maxActivations, 2);

  // Valid wildcard subdomain
  const ok2 = verifyLicense(key, publicKeyPem, "app.staging.domainlocked.com");
  assert.equal(ok2.valid, true);

  // Mismatched domain rejected
  const badDomain = verifyLicense(key, publicKeyPem, "evil-copy.example.com");
  assert.equal(badDomain.valid, false);
  assert.equal(badDomain.reason, "DOMAIN_MISMATCH");

  // Spoofed env var MUST NOT override compiled-in public key
  const prevEnv = process.env.ADESTEK_LICENSE_PUBLIC_KEY;
  process.env.ADESTEK_LICENSE_PUBLIC_KEY = publicKeyPem;
  try {
    const spoofAttempt = verifyLicense(key);
    assert.equal(spoofAttempt.valid, false);
    assert.equal(spoofAttempt.reason, "INVALID_SIGNATURE");
  } finally {
    if (prevEnv === undefined) delete process.env.ADESTEK_LICENSE_PUBLIC_KEY;
    else process.env.ADESTEK_LICENSE_PUBLIC_KEY = prevEnv;
  }
});

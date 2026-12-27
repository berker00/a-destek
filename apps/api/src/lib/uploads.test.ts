import test from "node:test";
import assert from "node:assert/strict";
import {
  UploadSecurityError,
  sanitizeAndValidateFileName,
  verifyFileMagicBytes,
} from "./uploads.js";

test("sanitizes safe filenames and strips path traversal", () => {
  const res = sanitizeAndValidateFileName("../../my invoice (2026)!.PDF");
  assert.equal(res.extension, "pdf");
  assert.equal(res.safeDisplayName, "my_invoice_2026.pdf");
});

test("blocks dangerous extensions, SVG XSS, and double extensions", () => {
  for (const bad of [
    "shell.php",
    "invoice.php.png",
    "payload.exe.pdf",
    "vector.svg",
    "page.html",
    "script.js",
    ".htaccess",
    "invoice_\u202Egpj.pdf",
  ]) {
    assert.throws(
      () => sanitizeAndValidateFileName(bad),
      UploadSecurityError,
      `Expected ${bad} to be rejected`
    );
  }
});

test("verifies real magic bytes and rejects spoofed binaries", () => {
  const validPng = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
  ]);
  assert.equal(verifyFileMagicBytes(validPng, "png"), "image/png");

  const fakePng = Buffer.from("<script>alert(1)</script>", "utf8");
  assert.throws(
    () => verifyFileMagicBytes(fakePng, "png"),
    UploadSecurityError
  );

  const validPdf = Buffer.from("%PDF-1.7\n1 0 obj", "ascii");
  assert.equal(verifyFileMagicBytes(validPdf, "pdf"), "application/pdf");

  const fakePdf = Buffer.from("MZ\x90\x00not a pdf", "binary");
  assert.throws(
    () => verifyFileMagicBytes(fakePdf, "pdf"),
    UploadSecurityError
  );

  const nulInTxt = Buffer.from([0x68, 0x69, 0x00, 0x21]);
  assert.throws(
    () => verifyFileMagicBytes(nulInTxt, "txt"),
    UploadSecurityError
  );
});

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  generateLicenseKeyPair,
  signLicense,
  verifyLicense,
} from "@a-destek/licensing";
import type { LicenseTier } from "@a-destek/shared";

function parseArgs(argv: string[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        result[key] = next;
        i++;
      } else {
        result[key] = "true";
      }
    }
  }
  return result;
}

function resolveDefaultKeyPath(filename: string): string {
  return path.resolve(process.cwd(), "../../keys", filename);
}

function main() {
  const rawArgs = process.argv.slice(2);
  const normalizedArgs = rawArgs[0] === "--" ? rawArgs.slice(1) : rawArgs;
  const [command, ...rest] = normalizedArgs;
  const args = parseArgs(rest);

  if (command === "init") {
    const outDir = args.out
      ? path.resolve(args.out)
      : path.resolve(process.cwd(), "../../keys");
    fs.mkdirSync(outDir, { recursive: true });
    const { publicKeyPem, privateKeyPem } = generateLicenseKeyPair();
    const privPath = path.join(outDir, "license-private.pem");
    const pubPath = path.join(outDir, "license-public.pem");
    fs.writeFileSync(privPath, privateKeyPem, { mode: 0o600 });
    fs.writeFileSync(pubPath, publicKeyPem, { mode: 0o644 });
    console.log("Generated Ed25519 keypair:");
    console.log(`  Private key (KEEP SECRET): ${privPath}`);
    console.log(`  Public key (embed in app): ${pubPath}`);
    console.log("\nPublic Key PEM:\n" + publicKeyPem);
    return;
  }

  if (command === "issue") {
    const tier = (args.tier || "pro_lifetime") as LicenseTier;
    const licensee = args.licensee || args.name;
    const email = args.email;
    if (!licensee || !email) {
      console.error(
        'Usage: pnpm license:keygen -- issue --tier pro_lifetime|agency_lifetime --licensee "Company Name" --email "buyer@company.com" [--key path/to/license-private.pem]'
      );
      process.exit(1);
    }

    const privKeyPath = args.key
      ? path.resolve(args.key)
      : resolveDefaultKeyPath("license-private.pem");

    if (!fs.existsSync(privKeyPath)) {
      console.error(`Private key not found at: ${privKeyPath}`);
      console.error("Run 'pnpm license:keygen -- init' first.");
      process.exit(1);
    }

    const privateKeyPem = fs.readFileSync(privKeyPath, "utf8");
    const id = `LIC-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const licenseKey = signLicense(
      {
        id,
        tier,
        licensee,
        email,
        issuedAt: new Date().toISOString(),
        expiresAt: args.expires ? new Date(args.expires).toISOString() : null,
      },
      privateKeyPem
    );

    console.log("Issued A-Destek License:");
    console.log(`  ID       : ${id}`);
    console.log(`  Tier     : ${tier}`);
    console.log(`  Licensee : ${licensee} <${email}>`);
    console.log(`  Expiry   : ${args.expires ?? "LIFETIME"}`);
    console.log("\nLicense Key:\n");
    console.log(licenseKey);
    return;
  }

  if (command === "verify") {
    const key = args.key;
    if (!key) {
      console.error("Usage: pnpm license:keygen -- verify --key ADESTEK....");
      process.exit(1);
    }
    const pubPath = args.pub
      ? path.resolve(args.pub)
      : resolveDefaultKeyPath("license-public.pem");
    const pubPem = fs.existsSync(pubPath)
      ? fs.readFileSync(pubPath, "utf8")
      : undefined;
    const res = verifyLicense(key, pubPem);
    console.log(JSON.stringify(res, null, 2));
    process.exit(res.valid ? 0 : 1);
  }

  console.log("A-Destek License Keygen CLI");
  console.log("Commands:");
  console.log("  init    Generate a new Ed25519 private/public keypair");
  console.log(
    '  issue   Sign a lifetime license key (--tier pro_lifetime|agency_lifetime --licensee "..." --email "...")'
  );
  console.log("  verify  Verify a license key (--key ADESTEK....)");
}

main();

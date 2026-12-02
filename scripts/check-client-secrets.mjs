#!/usr/bin/env node
/**
 * Verifies that no secret value from the environment ended up in the client bundle (.next/static).
 * Run after `npm run build` with the production env loaded:  npm run check:secrets
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SECRET_VARS = [
  "BROKER_CLIENT_SECRET",
  "PARTNER_API_KEY",
  "DEVELOPER_ACCESS_PASSWORD",
  "SESSION_SECRET",
  "TOKEN_ENCRYPTION_KEY",
  "DATABASE_URL",
];

const secrets = SECRET_VARS.map((name) => [name, process.env[name]]).filter(([, v]) => v && v.length >= 8);
if (!secrets.length) {
  console.log("No secret env values set — nothing to compare (set them to run a real check).");
  process.exit(0);
}

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(js|css|html|json|map)$/.test(p)) yield p;
  }
}

let leaks = 0;
try {
  for (const file of walk(".next/static")) {
    const text = readFileSync(file, "utf8");
    for (const [name, value] of secrets) {
      if (text.includes(value)) {
        console.error(`LEAK: ${name} found in ${file}`);
        leaks++;
      }
    }
  }
} catch (e) {
  console.error("Run `npm run build` first (.next/static not found).");
  process.exit(2);
}
if (leaks) process.exit(1);
console.log(`OK: none of ${secrets.length} secret values appear in the client bundle.`);

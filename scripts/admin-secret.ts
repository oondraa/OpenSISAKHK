// Makes the admin panel sign-in (src/worker/admin.ts): a random password, its PBKDF2 hash and a TOTP secret.
//   npx tsx scripts/admin-secret.ts [out-file]
// Prints nothing secret; writes everything to the out file (default .scratch/admin-credentials.local.txt, git-ignored).
// Then: wrangler secret put ADMIN_PASSWORD_HASH / ADMIN_TOTP_SECRET with the two values from the file.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { webcrypto as crypto } from "node:crypto";

const out = process.argv[2] ?? ".scratch/admin-credentials.local.txt";
const ITER = 100_000; // the most Workers' PBKDF2 allows

const pick = (alphabet: string, n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => alphabet[b % alphabet.length]).join("");
// No look-alikes (0/O, 1/l/I), grouped so it can be typed from a phone.
const password = [0, 1, 2, 3].map(() => pick("abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789", 5)).join("-");

const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITER }, key, 256));
const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");
const hash = `pbkdf2$${ITER}$${b64(salt)}$${b64(bits)}`;

const totp = pick("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", 32);
const uri = `otpauth://totp/openKYBERNA:admin?secret=${totp}&issuer=openKYBERNA&algorithm=SHA1&digits=6&period=30`;

mkdirSync(dirname(out), { recursive: true });
writeFileSync(
  out,
  [
    "openKYBERNA admin panel – keep private",
    "",
    `Heslo:               ${password}`,
    `TOTP klíč (ručně):   ${totp}`,
    `TOTP odkaz:          ${uri}`,
    "",
    "Worker secrets (wrangler secret put …):",
    `ADMIN_PASSWORD_HASH=${hash}`,
    `ADMIN_TOTP_SECRET=${totp}`,
    "",
  ].join("\n"),
);
console.log(`written ${out}`);

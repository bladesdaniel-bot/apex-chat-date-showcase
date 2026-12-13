// Makes a new pair of push-alert (VAPID) keys for Apex Chat Date.
// - The PUBLIC key is written into src/lib/push.ts (safe to put on GitHub).
// - The PRIVATE key is copied to your clipboard and shown in this window after you press Enter. It is never saved to a file.
//   Paste it into Cloudflare as the secret VAPID_PRIVATE_JWK.
import { webcrypto } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const { subtle } = webcrypto;
const pair = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const privateJwk = await subtle.exportKey("jwk", pair.privateKey);
const rawPublic = Buffer.from(await subtle.exportKey("raw", pair.publicKey));
const publicKey = rawPublic.toString("base64url");

// Put the new public key into the site code.
const pushFile = new URL("../src/lib/push.ts", import.meta.url);
const before = readFileSync(pushFile, "utf8");
const after = before.replace(/VAPID_PUBLIC_KEY = "[^"]*"/, `VAPID_PUBLIC_KEY = "${publicKey}"`);
if (after === before) { console.error("Could not find VAPID_PUBLIC_KEY in src/lib/push.ts. Nothing was changed."); process.exit(1); }
writeFileSync(pushFile, after);

// Show the private key only after you press Enter, so nobody watching the screen sees it by accident.
const secret = JSON.stringify({ kty: privateJwk.kty, crv: privateJwk.crv, x: privateJwk.x, y: privateJwk.y, d: privateJwk.d });
spawnSync("clip", { input: secret });
console.log("Done! New public key saved in src/lib/push.ts");
console.log("");
console.log("Press Enter to show your PRIVATE key (for Cloudflare's VAPID_PRIVATE_JWK).");
await new Promise((r) => process.stdin.once("data", r));
console.log("");
console.log("===== COPY EVERYTHING ON THE NEXT LINE (starts with { and ends with }) =====");
console.log(secret);
console.log("=============================================================================");
console.log("");
console.log("It is also on your clipboard. Close this window once it's pasted into Cloudflare.");
console.log("If anything goes wrong, just run this again - it makes a fresh pair.");
process.stdin.pause();

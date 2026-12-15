import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const local = await readFile(new URL("../dist/v4.js", import.meta.url));
const url = "https://loophole.network/l/v4.js";
const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15000) });
if (!response.ok) throw new Error(`Could not fetch ${url} (HTTP ${response.status})`);
const hosted = Buffer.from(await response.arrayBuffer());
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");

console.log("Built  ", sha256(local));
console.log("Hosted ", sha256(hosted));
if (!local.equals(hosted)) throw new Error("The hosted v4 plugin differs from this build.");
console.log(`Identical files (${local.length} bytes)`);

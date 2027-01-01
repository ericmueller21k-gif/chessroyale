// Opens the scored results: node read.mjs <your key.pem> <out folder> [a1|c1|c1b]   (Node 22, nothing to install; the out folder outside the repo)
// Writes one file a part, `<part>.jsonl`: one line a side of a game, in the order of the parts' numbers.
import { appendFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { constants, createDecipheriv, createHash, createPrivateKey, privateDecrypt } from "node:crypto";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
const here = fileURLToPath(new URL(".", import.meta.url));
const [keyFile, out, only] = process.argv.slice(2);
if (!keyFile || !out) throw new Error("node read.mjs <your key.pem> <out folder> [a1|c1|c1b]");
for (const l of readFileSync(here + "SHA256SUMS", "utf8").trim().split("\n")) {
  const [sum, f] = l.split("  ");
  if (createHash("sha256").update(readFileSync(here + f)).digest("hex") !== sum) throw new Error("damaged: " + f);
}
const key = createPrivateKey(readFileSync(keyFile));
const open = (b64) => { try { const k = privateDecrypt({ key, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(b64, "base64")); return k.length === 32 ? k : null; } catch { return null; } };
let locks = null;
for (const f of readdirSync(here + "unlock")) {
  const m = new Map(readFileSync(here + "unlock/" + f, "utf8").trim().split("\n").map((l) => l.split(" ")));
  if (open(m.get("people-a1-0"))) { locks = m; console.log("your unlock file:", f); break; }
}
if (!locks) throw new Error("no unlock file here fits this key");
mkdirSync(out, { recursive: true });
const count = {};
const num = (n) => Number(n.split("-")[2]);
for (const name of [...locks.keys()].sort((a, b) => num(a) - num(b))) {
  const part = name.split("-")[1];
  if (only && part !== only) continue;
  const k = open(locks.get(name));
  const file = `${out}/${part}.jsonl`;
  if (!(part in count)) { writeFileSync(file, ""); count[part] = [0, 0]; }
  const text = gunzipSync(readFileSync(`${here}sealed/${name}.sealed.gz`)).toString("utf8").trim().split("\n").slice(1).map((l) => {
    const b = Buffer.from(l, "base64");
    const d = createDecipheriv("aes-256-gcm", k, b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return gunzipSync(Buffer.concat([d.update(b.subarray(28)), d.final()])).toString("utf8");
  });
  appendFileSync(file, text.join("\n") + "\n");
  count[part][0] += text.length;
  count[part][1] += text.filter((l) => "error" in JSON.parse(l)).length;
}
for (const [p, [n, e]] of Object.entries(count)) console.log(`${p}: ${n} sides, ${n - e} good, ${e} errors`);

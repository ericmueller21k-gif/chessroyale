/**
 * The honest edge without the machine that chose it, small enough to send by message: the run's private key (its two primes), each person's
 * kind in the order of the plans' random numbers, and the two facts their level needs. No name. Sealed for somebody else's public key; the
 * games come back from the plan files the batch read.
 *
 *   TO_PUB=<base64> npx tsx packages/sim/scripts/anticheat-edge/backup.ts seal <work dir> <plan.json.gz> [more plans]     # prints the text
 *   npx tsx packages/sim/scripts/anticheat-edge/backup.ts open <file with the text> <their key.pem> <new work dir> <the same plans>
 *   npx tsx packages/sim/scripts/anticheat-edge/backup.ts people <work dir> <plans>     # chosen.json from people.json alone; the key goes in key/key.pem
 * `open` writes key/key.pem and chosen.json: all read-edge.ts needs beside the sealed output and FITS.
 */
import { constants, createCipheriv, createDecipheriv, createHash, createPrivateKey, createPublicKey, privateDecrypt, publicEncrypt, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { KINDS, type Chosen } from "./kinds.ts";
import type { EdgeRow } from "./score-edge.ts";

const E = 65537n;
const big = (b: Buffer) => BigInt("0x" + b.toString("hex"));
const buf = (x: bigint) => { const h = x.toString(16); return Buffer.from(h.length % 2 ? "0" + h : h, "hex"); };
function inverse(a: bigint, m: bigint): bigint {
  let [r0, r1, s0, s1] = [m, a % m, 0n, 1n];
  while (r1) { const q = r0 / r1; [r0, r1, s0, s1] = [r1, r0 - q * r1, s1, s0 - q * s1]; }
  return ((s0 % m) + m) % m;
}
const PAD = { padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" };
const rowsOf = (plans: string[]) => plans.flatMap((f) => JSON.parse(gunzipSync(readFileSync(f)).toString("utf8")) as EdgeRow[]);
const numbers = (rows: EdgeRow[]) => [...new Set(rows.map((r) => r[0].p))].sort((a, b) => a - b);

const gamesOf = (rows: EdgeRow[], n: number) => rows.filter((r) => r[0].p === n).sort((y, z) => y[0].n - z[0].n).map(([s, , san, clk]) => ({ n: s.n, side: s.side === "b" ? 1 : 0, rating: s.rating, opp: s.opp, score: s.score, ts: Math.round(s.day * 86_400), tc: s.tc, speed: s.speed, then: s.then, san, clk }));

const [mode, ...a] = process.argv.slice(2) as [string, ...string[]];
if (mode === "seal") {
  const [dir, ...plans] = a as [string, ...string[]];
  const jwk = createPrivateKey(readFileSync(`${dir}/key/key.pem`, "utf8")).export({ format: "jwk" });
  const [p, q] = [jwk.p!, jwk.q!].map((x) => Buffer.from(x, "base64url")) as [Buffer, Buffer];
  const by = new Map((JSON.parse(readFileSync(`${dir}/chosen.json`, "utf8")) as Chosen[]).map((x) => [x.p, x]));
  const who = numbers(rowsOf(plans)).map((n) => by.get(n)!);
  const facts = who.flatMap((x) => (x.as !== undefined ? [Math.round(x.as)] : x.idle !== undefined ? [x.idle] : []));
  const two = Buffer.alloc(2 * facts.length);
  facts.forEach((v, i) => two.writeUInt16BE(v, 2 * i));
  const kinds = Buffer.alloc(Math.ceil(who.length / 2));
  who.forEach((x, i) => (kinds[i >> 1]! |= KINDS.indexOf(x.kind) << (i % 2 ? 0 : 4)));
  const [key, iv] = [randomBytes(32), randomBytes(12)];
  const c = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([c.update(Buffer.concat([Buffer.from([p.length, q.length]), p, q, kinds, two])), c.final()]);
  const text = Buffer.concat([publicEncrypt({ key: createPublicKey({ key: Buffer.from(process.env.TO_PUB!, "base64"), format: "der", type: "spki" }), ...PAD }, key), iv, c.getAuthTag(), ct]).toString("base64");
  console.log(text);
  console.error(`${who.length} people, ${text.length} characters, sha256 ${createHash("sha256").update(text).digest("hex").slice(0, 16)}`);
} else if (mode === "people") {
  const [dir, ...plans] = a as [string, ...string[]];
  const rows = rowsOf(plans);
  const people = JSON.parse(readFileSync(new URL("people.json", import.meta.url), "utf8")) as [number, string, number | null, number | null][];
  const chosen = people.map(([p, kind, as, idle]) => ({ p, k: "", kind, also: [], ...(as === null ? {} : { as }), ...(idle === null ? {} : { idle }), games: gamesOf(rows, p) })).filter((x) => x.games.length);
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/chosen.json`, JSON.stringify(chosen));
  console.log(`${chosen.length} people, ${chosen.reduce((t, y) => t + y.games.length, 0)} games`);
} else {
  const [file, pem, dir, ...plans] = a as [string, string, string, ...string[]];
  const b = Buffer.from(readFileSync(file, "utf8").replace(/\s/g, ""), "base64");
  const d = createDecipheriv("aes-256-gcm", privateDecrypt({ key: createPrivateKey(readFileSync(pem, "utf8")), ...PAD }, b.subarray(0, 384)), b.subarray(384, 396));
  d.setAuthTag(b.subarray(396, 412));
  const x = Buffer.concat([d.update(b.subarray(412)), d.final()]);
  const p = big(x.subarray(2, 2 + x[0]!));
  const q = big(x.subarray(2 + x[0]!, 2 + x[0]! + x[1]!));
  const rest = x.subarray(2 + x[0]! + x[1]!);
  const D = inverse(E, (p - 1n) * (q - 1n));
  const u = (v: bigint) => buf(v).toString("base64url");
  const key = createPrivateKey({ format: "jwk", key: { kty: "RSA", n: u(p * q), e: u(E), d: u(D), p: u(p), q: u(q), dp: u(D % (p - 1n)), dq: u(D % (q - 1n)), qi: u(inverse(q, p)) } });
  const rows = rowsOf(plans);
  const who = numbers(rows);
  let at = Math.ceil(who.length / 2);
  const chosen = who.map((n, i) => {
    const kind = KINDS[(rest[i >> 1]! >> (i % 2 ? 0 : 4)) & 15]!;
    const games = gamesOf(rows, n);
    const fact = () => rest.readUInt16BE((at += 2) - 2);
    return { p: n, k: "", kind, also: [], ...(kind === "one speed" ? { as: fact() } : kind === "back" ? { idle: fact() } : {}), games };
  });
  mkdirSync(`${dir}/key`, { recursive: true });
  writeFileSync(`${dir}/key/key.pem`, key.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
  writeFileSync(`${dir}/chosen.json`, JSON.stringify(chosen));
  console.log(`${chosen.length} people, ${chosen.reduce((t, y) => t + y.games.length, 0)} games`);
}

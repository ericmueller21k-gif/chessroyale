/**
 * The honest edge without the machine that chose it: each person's random number, kind and the two facts their level needs (no name), sealed
 * with the run's private key for somebody else's public key; and back again, the games taken from the plan files the batch read.
 *
 *   TO_PUB=<base64> npx tsx packages/sim/scripts/anticheat-edge/backup.ts seal <work dir> <out file>
 *   npx tsx packages/sim/scripts/anticheat-edge/backup.ts open <sealed file> <their key.pem> <new work dir> <plan.json.gz> [more plans]
 * `open` writes key/key.pem and chosen.json, all read-edge.ts needs beside the sealed output and FITS.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Sealed, unseal } from "../anticheat-real/seal.ts";
import type { Chosen } from "./kinds.ts";
import type { EdgeRow } from "./score-edge.ts";

const [mode, ...a] = process.argv.slice(2) as [string, ...string[]];
if (mode === "seal") {
  const [dir, out] = a as [string, string];
  const s = new Sealed(out, process.env.TO_PUB!);
  s.line(JSON.stringify({ key: readFileSync(`${dir}/key/key.pem`, "utf8"), people: (JSON.parse(readFileSync(`${dir}/chosen.json`, "utf8")) as Chosen[]).map((x) => [x.p, x.kind, x.as ?? null, x.idle ?? null]) }));
  console.log(`${statSync(out).size} bytes`);
} else {
  const [file, pem, dir, ...plans] = a as [string, string, string, ...string[]];
  const o = JSON.parse(unseal(file, pem)[0]!) as { key: string; people: [number, string, number | null, number | null][] };
  const rows = plans.flatMap((f) => JSON.parse(gunzipSync(readFileSync(f)).toString("utf8")) as EdgeRow[]);
  const chosen = o.people.flatMap(([p, kind, as, idle]) => {
    const games = rows.filter((r) => r[0].p === p).sort((x, y) => x[0].n - y[0].n).map(([s, , san, clk]) => ({ n: s.n, side: s.side === "b" ? 1 : 0, rating: s.rating, opp: s.opp, score: s.score, ts: Math.round(s.day * 86_400), tc: s.tc, speed: s.speed, then: s.then, san, clk }));
    return games.length ? [{ p, k: "", kind, also: [], ...(as === null ? {} : { as }), ...(idle === null ? {} : { idle }), games }] : [];
  });
  mkdirSync(`${dir}/key`, { recursive: true });
  writeFileSync(`${dir}/key/key.pem`, o.key, { mode: 0o600 });
  writeFileSync(`${dir}/chosen.json`, JSON.stringify(chosen));
  console.log(`${chosen.length} people, ${chosen.reduce((t, x) => t + x.games.length, 0)} games`);
}

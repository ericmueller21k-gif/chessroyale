/**
 * The decoy move (notes/briefs/anticheat-actor.md, "Helper C"), step 1: public games with clocks in hundredths of a second.
 * Names come from a few slices of the month's open database (database.lichess.org, CC0); each player's own games from Lichess's public
 * API, whose clocks are finer than the database's whole seconds. Random players evenly over the rating bands, and accounts Lichess has
 * marked (marks aren't only for engines). One request at a time, a full minute's wait after a refusal.
 * Writes the cache only (packages/sim/data/anticheat-real/<month>/decoy/, gitignored). Prints totals, never a name.
 *
 *   ANTICHEAT_MONTH=2026-08 npx tsx packages/sim/scripts/anticheat-decoy/find.ts names | games
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { zstdDecompressSync } from "node:zlib";
import { CACHE, MONTH, fnv1a } from "../anticheat-real/common.ts";
import { download, fileSize } from "../anticheat-real/scan.ts";

export const DIR = CACHE + "decoy/";
const num = (k: string, d: number) => Number(process.env[k] ?? d);
const PER_BAND = num("PER_BAND", 100);
const MARKED = num("MARKED", 250);
const MAX = num("MAX", 80);
const MIN = num("MIN", 20);
export const BANDS = [600, 1200, 1500, 1800, 2100, 2400];
export const SPEEDS = ["bullet", "blitz", "rapid"] as const;
export type Sp = (typeof SPEEDS)[number];
/** Lichess's own families, with the clocks near ours (1+0 up to 15+10). */
export function family(tc: string): Sp | null {
  const m = /^(\d+)\+(\d+)$/.exec(tc);
  if (!m) return null;
  const est = Number(m[1]) + 40 * Number(m[2]);
  return Number(m[1]) < 60 || est >= 1500 ? null : est < 180 ? "bullet" : est < 480 ? "blitz" : "rapid";
}
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
type Name = { r: number; tc: Partial<Record<Sp, number>> };
type Mark = { tos: boolean; closed: boolean; seen: number | null };
/** One player as kept: a random number in place of the name for everything printed, and their games. */
export interface Kept {
  key: string;
  set: "random" | "marked";
  band: number;
  sp: Sp;
  seen: number | null;
  games: { tc: string; side: "w" | "b"; rating: number; opp: number; oppMarked?: boolean; san: string; clk: number[]; at: number; res: number }[];
}

async function names(): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  const size = fileSize();
  const found: Record<string, Name> = {};
  const slices = num("SLICES", 10);
  const head = Buffer.from([0x50, 0x2a, 0x4d, 0x18, 4, 0, 0, 0]);
  for (let i = 0; i < slices; i++) {
    const from = Math.floor((size * (i + 0.37)) / slices);
    await download(from, from + 14 * 1024 * 1024, DIR + "slice.zst");
    const buf = readFileSync(DIR + "slice.zst");
    for (let at = buf.indexOf(head); at >= 0 && at + 12 <= buf.length; ) {
      const n = buf.readUInt32LE(at + 8);
      if (at + 12 + n > buf.length) break;
      const text = zstdDecompressSync(buf.subarray(at + 12, at + 12 + n)).toString("utf8");
      for (const g of text.split("\n\n[Event ")) {
        const h = (k: string) => new RegExp(`\\[${k} "([^"]*)"\\]`).exec(g)?.[1] ?? "";
        const sp = family(h("TimeControl"));
        if (!sp || h("WhiteTitle") === "BOT" || h("BlackTitle") === "BOT") continue;
        for (const s of ["White", "Black"]) {
          const p = (found[Buffer.from(h(s).toLowerCase()).toString()] ??= { r: Number(h(s + "Elo")), tc: {} });
          p.tc[sp] = (p.tc[sp] ?? 0) + 1;
        }
      }
      at = buf.indexOf(head, at + 12 + n);
    }
    console.log(`slice ${i}: ${Object.keys(found).length} players`);
  }
  writeFileSync(DIR + "names.json", JSON.stringify(found));
}

function curl(args: string[], input?: string): { status: number; body: string } {
  const r = spawnSync("curl", ["-sS", "-A", "research-script", "-w", "\n%{http_code}", ...args], { input, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  const i = (r.stdout ?? "").lastIndexOf("\n");
  return { status: Number(r.stdout.slice(i + 1)) || 0, body: r.stdout.slice(0, i) };
}

async function games(): Promise<void> {
  const all = JSON.parse(readFileSync(DIR + "names.json", "utf8")) as Record<string, Name>;
  const order = Object.keys(all).sort((a, b) => fnv1a(a + "#decoy") - fnv1a(b + "#decoy"));
  const marksFile = DIR + "marks.json";
  const marks: Record<string, Mark> = existsSync(marksFile) ? JSON.parse(readFileSync(marksFile, "utf8")) : {};
  const asked = new Set(existsSync(DIR + "asked.txt") ? readFileSync(DIR + "asked.txt", "utf8").split("\n") : []);
  const count = BANDS.map(() => SPEEDS.map(() => 0));
  let marked = 0;
  let sides = 0;
  if (existsSync(DIR + "kept.jsonl"))
    for (const l of readFileSync(DIR + "kept.jsonl", "utf8").split("\n").filter(Boolean)) {
      const k = JSON.parse(l) as Kept;
      sides += k.games.length;
      k.set === "marked" ? marked++ : count[k.band]![SPEEDS.indexOf(k.sp)]!++;
    }
  const bandOf = (r: number) => BANDS.filter((b) => r >= b).length - 1;
  const speedFor = (n: Name) => SPEEDS.reduce((a, b) => ((n.tc[b] ?? 0) > (n.tc[a] ?? 0) ? b : a));
  let at = 0;
  let lastAsk = 0;
  const fetchOne = async (name: string, set: Kept["set"]) => {
    asked.add(name);
    appendFileSync(DIR + "asked.txt", name + "\n");
    const sp = speedFor(all[name]!);
    const from = Date.parse(`${MONTH}-01T00:00:00Z`);
    const url = `https://lichess.org/api/games/user/${encodeURIComponent(name)}?rated=true&perfType=${sp}&since=${from}&until=${from + 31 * 86400_000}&clocks=true&sort=dateAsc&max=${MAX}`;
    let r = curl(["-H", "Accept: application/x-ndjson", url]);
    if (r.status === 429) {
      console.log("refused: waiting a minute");
      await sleep(65);
      r = curl(["-H", "Accept: application/x-ndjson", url]);
    }
    if (r.status !== 200) return;
    const out: Kept["games"] = [];
    for (const l of r.body.split("\n").filter(Boolean)) {
      const g = JSON.parse(l);
      if (g.variant !== "standard" || g.initialFen || !g.moves || !g.clocks || !g.clock) continue;
      const side = g.players.white.user?.id === name ? "w" : "b";
      const me = g.players[side === "w" ? "white" : "black"];
      const op = g.players[side === "w" ? "black" : "white"];
      const tc = `${g.clock.initial}+${g.clock.increment}`;
      if (!me.rating || !op.rating || op.user?.title === "BOT" || me.user?.title === "BOT" || family(tc) !== sp || g.moves.split(" ").length < 16) continue;
      out.push({ tc, side, rating: me.rating, opp: op.rating, san: g.moves, clk: g.clocks.map((c: number) => c / 100), at: g.createdAt / 1000, res: !g.winner ? 0.5 : (g.winner === "white") === (side === "w") ? 1 : 0 });
    }
    if (out.length < MIN) return;
    const band = bandOf(out[0]!.rating);
    if (band < 0) return;
    const c = count[band]!;
    const s = SPEEDS.indexOf(sp);
    if (set === "random" && c[s]! >= PER_BAND / 3) return;
    set === "marked" ? marked++ : c[s]!++;
    sides += out.length;
    appendFileSync(DIR + "kept.jsonl", JSON.stringify({ key: name, set, band, sp, seen: marks[name]!.seen, games: out } satisfies Kept) + "\n");
  };
  for (;;) {
    // Who's marked: 300 names a request, one every 20 s.
    if (marked < MARKED && Date.now() - lastAsk > 20_000) {
      const ids: string[] = [];
      while (at < order.length && ids.length < 300) {
        const n = order[at++]!;
        if (!marks[n] && Object.values(all[n]!.tc).reduce((a, b) => a + b, 0) >= 2) ids.push(n);
      }
      if (ids.length) {
        const r = curl(["-X", "POST", "-H", "Content-Type: text/plain", "--data-binary", "@-", "https://lichess.org/api/users?profile=false"], ids.join(","));
        lastAsk = Date.now() + (r.status === 429 ? 65_000 : 0);
        if (r.status === 200) {
          for (const u of JSON.parse(r.body)) marks[u.id] = { tos: !!u.tosViolation, closed: !!(u.disabled || u.closed), seen: u.seenAt ?? null };
          writeFileSync(marksFile, JSON.stringify(marks));
        } else if (r.status === 429) await sleep(65);
      }
    }
    const known = order.filter((n) => marks[n] && !asked.has(n));
    // (One marked account to every two random players, while there are any.)
    const m = marked < MARKED && asked.size % 3 === 0 ? known.find((n) => marks[n]!.tos) : undefined;
    const room = (n: string) => {
      const b = bandOf(all[n]!.r);
      return b >= 0 && count[b]![SPEEDS.indexOf(speedFor(all[n]!))]! < PER_BAND / 3;
    };
    // (From the emptiest rating band that has somebody waiting, so strong players, who are few, aren't left for last.)
    const fill = (n: string) => count[bandOf(all[n]!.r)]!.reduce((a, b) => a + b, 0);
    const c = m ?? known.filter((n) => !marks[n]!.tos && !marks[n]!.closed && room(n)).reduce<string | undefined>((a, b) => (a === undefined || fill(b) < fill(a) ? b : a), undefined);
    if (c) await fetchOne(c, m ? "marked" : "random");
    else if (at >= order.length) break;
    else await sleep(3);
    if (asked.size % 20 === 0) console.log(`${new Date().toISOString().slice(11, 16)} asked ${asked.size}, names checked ${Object.keys(marks).length} (${Object.values(marks).filter((x) => x.tos).length} marked): random ${count.map((x) => x.join("/")).join("  ")}, marked ${marked}, ${sides} games`);
    if (marked >= MARKED && count.every((b) => b.every((x) => x >= PER_BAND / 3))) break;
  }
  console.log("done");
}
if (process.argv[1]?.endsWith("anticheat-decoy/find.ts")) process.argv[2] === "names" ? await names() : await games();

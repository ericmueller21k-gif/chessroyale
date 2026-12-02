/**
 * Step 2 of fair play on real games (common.ts): which of the month's sampled players Lichess later marked for a violation of its terms
 * (its public account data: `tosViolation`, `disabled`, `seenAt`). Lichess's API terms (lichess.org/api, "Get users by ID"): up to 300
 * ids a request, one request at a time, a full minute's wait after a 429, no bulk export of users (10,000 users per 10 minutes when
 * authenticated, fewer when anonymous). This asks anonymously for at most `LABEL_MAX` players, 300 every `GAP_S` seconds (about 4,000 per
 * 10 minutes), and doubles the wait after any 429. Resumable: `labels.json` is kept as it goes.
 *
 *   npx tsx packages/sim/scripts/anticheat-real/labels.ts merge     # players-*.json → players.json (counts only)
 *   npx tsx packages/sim/scripts/anticheat-real/labels.ts fetch     # labels.json
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { CACHE, fnv1a } from "./common.ts";

/** Players labeled at most, the fewest games in the month to be labeled, the wait between requests (s). */
const LABEL_MAX = Number(process.env.LABEL_MAX ?? 40_000);
const MIN_GAMES = 10;
let GAP_S = 45;

export interface PlayerTotals {
  games: number;
  evalGames: number;
  rmin: number;
  rmax: number;
  title: string;
  speed: { bullet: number; blitz: number; rapid: number };
  first: number;
  last: number;
}

export interface Label {
  /** Marked for a violation of Lichess's terms (most are fair play), closed, last seen and created (ms), and the title. */
  tos: boolean;
  disabled: boolean;
  seen: number | null;
  created: number | null;
  title: string;
  /** Their ratings now and deviations by speed (null: none). */
  perfs: Record<string, { rating: number; rd: number; games: number }>;
  /** Not returned by the API (an account gone for good). */
  missing?: boolean;
}

function merge(): void {
  const all: Record<string, PlayerTotals> = {};
  const files = readdirSync(CACHE).filter((f) => /^players-\d+\.json$/.test(f));
  for (const f of files) {
    const part = JSON.parse(readFileSync(CACHE + f, "utf8")) as Record<
      string,
      PlayerTotals
    >;
    for (const [k, p] of Object.entries(part)) {
      const a = all[k];
      if (!a) {
        all[k] = p;
        continue;
      }
      a.games += p.games;
      a.evalGames += p.evalGames;
      a.rmin = Math.min(a.rmin, p.rmin);
      a.rmax = Math.max(a.rmax, p.rmax);
      a.title ||= p.title;
      for (const s of ["bullet", "blitz", "rapid"] as const)
        a.speed[s] += p.speed[s];
      a.first = Math.min(a.first, p.first);
      a.last = Math.max(a.last, p.last);
    }
  }
  writeFileSync(CACHE + "players.json", JSON.stringify(all));
  const n = Object.values(all);
  const at = (m: number) => n.filter((p) => p.games >= m).length;
  console.log(
    `${files.length} ranges, ${n.length} players kept; with 10+ games ${at(10)}, 30+ ${at(30)}, 60+ ${at(60)}; titled ${n.filter((p) => p.title).length} (10+ games ${n.filter((p) => p.title && p.games >= 10).length})`,
  );
}

/**
 * The players asked about: those already picked for judging (sample.json, judge.ts), every titled player with 10+ games, then the rest
 * with 10+ games in a fixed random order, up to LABEL_MAX.
 */
export function labelOrder(players: Record<string, PlayerTotals>): string[] {
  const picked: string[] = existsSync(CACHE + "sample.json")
    ? (
        JSON.parse(readFileSync(CACHE + "sample.json", "utf8")) as {
          key: string;
        }[]
      ).map((p) => p.key)
    : [];
  const ok = Object.entries(players).filter(([, p]) => p.games >= MIN_GAMES);
  const titled = ok.filter(([, p]) => p.title).map(([k]) => k);
  const rest = ok
    .filter(([, p]) => !p.title)
    .map(([k]) => k)
    .sort((a, b) => fnv1a(a + "#order") - fnv1a(b + "#order"));
  return [...new Set([...picked, ...titled, ...rest])].slice(0, LABEL_MAX);
}

function ask(ids: string[]): { status: number; body: string } {
  const r = spawnSync(
    "curl",
    [
      "-sS",
      "-X",
      "POST",
      "-H",
      "Content-Type: text/plain",
      "-H",
      "Accept: application/json",
      "-A",
      "research-script",
      "--data-binary",
      "@-",
      "-w",
      "\n%{http_code}",
      "https://lichess.org/api/users?profile=false",
    ],
    { input: ids.join(","), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  const out = r.stdout ?? "";
  const i = out.lastIndexOf("\n");
  return { status: Number(out.slice(i + 1)) || 0, body: out.slice(0, i) };
}

const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

async function fetchLabels(): Promise<void> {
  const players = JSON.parse(
    readFileSync(CACHE + "players.json", "utf8"),
  ) as Record<string, PlayerTotals>;
  const file = CACHE + "labels.json";
  const labels: Record<string, Label> = existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : {};
  const todo = labelOrder(players).filter((k) => !labels[k]);
  console.log(
    `${Object.keys(labels).length} labeled, ${todo.length} to ask about (${Math.ceil(todo.length / 300)} requests, one every ${GAP_S} s)`,
  );
  for (let i = 0; i < todo.length; ) {
    const ids = todo.slice(i, i + 300);
    const r = ask(ids);
    if (r.status === 429) {
      console.log(
        `429: waiting a minute, then one request every ${GAP_S * 2} s`,
      );
      GAP_S = Math.min(300, GAP_S * 2);
      await sleep(60);
      continue;
    }
    if (r.status !== 200) {
      console.log(`status ${r.status}: waiting ${GAP_S} s`);
      await sleep(GAP_S);
      continue;
    }
    const got = JSON.parse(r.body) as {
      id: string;
      tosViolation?: boolean;
      disabled?: boolean;
      closed?: boolean;
      seenAt?: number;
      createdAt?: number;
      title?: string;
      perfs?: Record<string, { rating: number; rd: number; games: number }>;
    }[];
    const seen = new Set<string>();
    for (const u of got) {
      seen.add(u.id);
      const perfs: Label["perfs"] = {};
      for (const s of ["bullet", "blitz", "rapid"]) {
        const p = u.perfs?.[s];
        if (p) perfs[s] = { rating: p.rating, rd: p.rd, games: p.games };
      }
      labels[u.id] = {
        tos: !!u.tosViolation,
        disabled: !!(u.disabled || u.closed),
        seen: u.seenAt ?? null,
        created: u.createdAt ?? null,
        title: u.title ?? "",
        perfs,
      };
    }
    for (const id of ids)
      if (!seen.has(id))
        labels[id] = {
          tos: false,
          disabled: false,
          seen: null,
          created: null,
          title: "",
          perfs: {},
          missing: true,
        };
    i += ids.length;
    writeFileSync(file, JSON.stringify(labels));
    const v = Object.values(labels);
    console.log(
      `${v.length} labeled: marked ${v.filter((l) => l.tos).length}, closed ${v.filter((l) => l.disabled).length}, missing ${v.filter((l) => l.missing).length}`,
    );
    if (i < todo.length) await sleep(GAP_S);
  }
}

if (process.argv[1]?.endsWith("labels.ts")) {
  const cmd = process.argv[2];
  if (cmd === "merge") merge();
  else if (cmd === "fetch") await fetchLabels();
  else console.log("merge | fetch");
}

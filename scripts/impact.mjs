// The impact map (Dec 6, docs/decisions/2026-12-06-impact-map.md): given the files a change will touch, everything a helper
// should know before touching them and before pushing, in a few seconds, from the repo alone (no AI, no network but an
// optional `git fetch`). Deterministic: the same tree and refs give the same map.
//
//   node scripts/impact.mjs <paths...>        the files you plan to change (folders count as every file in them)
//   node scripts/impact.mjs --diff [base]     the files changed since where your branch left origin/main (or since <base>),
//                                             committed or not, new files included (not untracked copies of main's files,
//                                             nor this script's own files when they're untracked copies)
//   node scripts/impact.mjs --since [sha]     the same, since your branch's last push (origin/<branch>) or since <sha>: a fix
//                                             round's own changes, not the whole PR's
// Options: --json (the map as JSON, for scripts), --all (every test and page, uncut), --fetch / --no-fetch (the remote
// claude/* branches are updated first when the last update is more than a day old: about 30 s the first time).
//
// It prints, grouped:
//   1. the area pages (docs/areas/*.md) that name each path, with the line: from the pages' backticked paths, by file,
//      then folder; a small table (FALLBACK, below) for paths no page names;
//   2. the code to check that the import graph doesn't show: readers (files in packages/*/src naming an export your diff
//      changes) and siblings (files in the same folder whose names share a changed file's stem: TowerItemChip, TowerItem);
//   3. the tests that cover it: e2e specs from e2e/ci-select.mjs and e2e/areas.json (what a pull request would run), and
//      the unit tests (packages/*/test) that import a changed module, directly or through one local module; the ones to
//      run locally are starred (the changed tests and the direct ones named for a changed module, at most 10: CI runs the rest);
//   4. Eric's standing rules (docs/rules/eric.md) whose guard test is among those tests, or whose text names the path or
//      its area: editing a guard test needs Eric's OK;
//   5. the lessons (.claude/LESSONS.md, and the area page's "Rules for this area") that name the path or its folder;
//   6. other remote claude/* branches, updated in the last 3 days and not merged into origin/main, that change the same files;
//   7. a lane hint (CLAUDE.md, "Test lanes"): full, boss, targeted or light, with the path and the reason. The director decides.
// Its test: packages/server/test/impact.test.ts. Docs: docs/areas/ops.md, "The impact map".
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { globToRegExp, gitRepo, importsOf, isTraced, readAreas, readModule, resolveImport, select, specFiles, unmapped } from "../e2e/ci-select.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
/** A branch this many commits ahead of main is likely built on history main never took (a squashed PR's): said so. */
export const STALE_AHEAD = 40;
/** How far back a branch counts as open work (days). */
export const BRANCH_DAYS = 3;
/**
 * Planning a change to a traced module (every core module but index.ts) that exports more than this many names: CI
 * follows only what the diff changes, and following every name (settings.ts: hundreds) takes most of a minute, so the map
 * leaves its e2e to `--diff`.
 */
export const TRACE_PLAN_MAX = 40;
/** A module more unit tests import directly than this is everywhere (settings.ts): CI runs those, not you. */
export const WIDE_TESTS = 20;
/** How many entries a list shows before "and N more" (--all shows every one). */
const CUT = 12;
/** How many tests are starred to run locally at most (the rest go to CI). */
export const STAR_MAX = 10;
/** A changed name more files than this read is everywhere (`id`, `state`): its readers are counted, not listed. */
export const READERS_MAX = 12;
/** A changed field (`travel`) is a common word more often: more files than this read it, and they're counted, not listed. */
export const FIELD_READERS_MAX = 4;
/** How old the remote branch list may be before the map fetches it (ms). */
export const FETCH_AGE = 86400e3;
/** The script's own files: an untracked copy of them (put there to run the map) isn't part of a change. */
export const OWN_FILES = ["scripts/impact.mjs", "scripts/impact.d.mts", "packages/server/test/impact.test.ts"];

const CODE = /\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
const UNIT_TEST = /^packages\/[^/]+\/test\/.*\.test\.tsx?$/;
const E2E_SPEC = /^e2e\/[^/]+\.spec\.ts$/;
const isTest = (p) => UNIT_TEST.test(p) || E2E_SPEC.test(p);
/** Docs and notes (Markdown anywhere, docs/, reports/, .claude/). */
const isDoc = (p) => /\.md$|^docs\/|^reports\/|^\.claude\//.test(p);
/** Code a player's game runs (not a test, a doc or a dev script): what decides an area's rules and lessons. */
const isGameCode = (p) => !isTest(p) && !isDoc(p) && /^packages\/[^/]+\/(?:src|public|internal|index\.html)/.test(p);

// ---------------------------------------------------------------------------------------------------------------------
// Small helpers

function git(args, root = ROOT, quiet = true) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 256 << 20, stdio: ["ignore", "pipe", quiet ? "ignore" : "inherit"] });
}
const tryGit = (args, root) => {
  try {
    return git(args, root);
  } catch {
    return null;
  }
};
const read = (root, p) => {
  try {
    return readFileSync(join(root, p), "utf8");
  } catch {
    return null;
  }
};
const clip = (s, n = 150) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const plain = (s) => s.replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " ").trim();

/** Every tracked file, plus new files not yet added (so a path you just created is known). */
export function listFiles(root = ROOT) {
  const out = new Set((tryGit(["-c", "core.quotepath=off", "ls-files"], root) ?? "").split("\n").filter(Boolean));
  for (const f of (tryGit(["-c", "core.quotepath=off", "ls-files", "--others", "--exclude-standard"], root) ?? "").split("\n")) if (f) out.add(f);
  return out;
}

/** The paths as given, from the repo's root; a folder stands for every file in it. */
export function expandPaths(paths, files, root = ROOT, cwd = process.cwd()) {
  const out = new Set();
  for (let p of paths) {
    p = relative(root, join(cwd, p)).replace(/\\/g, "/").replace(/\/$/, "");
    if (p.startsWith("..")) throw new Error(`${p} is outside the repo`);
    const inside = [...files].filter((f) => f.startsWith(p + "/"));
    if (inside.length) inside.forEach((f) => out.add(f));
    else out.add(p);
  }
  return [...out].sort();
}

/** Where the branch left origin/main (HEAD when that isn't known). */
function mergeBase(root) {
  return tryGit(["merge-base", "HEAD", "origin/main"], root)?.trim() || "HEAD";
}

/**
 * The files changed since `base` (default: where the branch left origin/main): committed, staged, unstaged and new. New
 * (untracked) files are left out when they're the same as origin/main's (copied in from main), and the map's own files when
 * they're untracked or changed only in the working tree (copied in to run it).
 * `untracked`: the new files kept.
 */
export function diffPaths(base = null, root = ROOT) {
  const b = base ?? mergeBase(root);
  const changed = git(["-c", "core.quotepath=off", "diff", "--name-only", "--no-renames", b], root).split("\n").filter(Boolean);
  const added = (tryGit(["-c", "core.quotepath=off", "ls-files", "--others", "--exclude-standard"], root) ?? "").split("\n").filter(Boolean);
  const left = [];
  // (The map's own files changed only in the working tree: a copy put there to run it, not the branch's work.)
  const committed = new Set((tryGit(["-c", "core.quotepath=off", "diff", "--name-only", "--no-renames", b, "HEAD"], root) ?? "").split("\n").filter(Boolean));
  const mine = changed.filter((f) => OWN_FILES.includes(f) && !committed.has(f));
  left.push(...mine);
  const kept = added.filter((f) => {
    if (OWN_FILES.includes(f)) return left.push(f), false;
    const main = tryGit(["rev-parse", "-q", "--verify", `origin/main:${f}`], root)?.trim();
    if (main && tryGit(["hash-object", "--", f], root)?.trim() === main) return left.push(f), false;
    return true;
  });
  return { base: b, paths: [...new Set([...changed.filter((f) => !mine.includes(f)), ...kept])].sort(), untracked: kept.filter((f) => !changed.includes(f)).sort(), leftOut: left.sort() };
}

/** Where the branch was last pushed (origin/<branch>, or its upstream): `--since`'s default base. */
export function lastPush(root = ROOT) {
  const up = tryGit(["rev-parse", "-q", "--verify", "@{upstream}"], root)?.trim();
  if (up) return up;
  const me = tryGit(["rev-parse", "--abbrev-ref", "HEAD"], root)?.trim();
  return (me && me !== "HEAD" && tryGit(["rev-parse", "-q", "--verify", `refs/remotes/origin/${me}`], root)?.trim()) || null;
}

/** Whether the remote claude/* branches were last fetched (by the map, or any fetch of them) more than `age` ago. */
export function branchesStale(root = ROOT, now = Date.now(), age = FETCH_AGE) {
  const stamp = stampPath(root);
  try {
    return now - statSync(stamp).mtimeMs > age;
  } catch {
    return true;
  }
}
const stampPath = (root) => {
  const common = tryGit(["rev-parse", "--git-common-dir"], root)?.trim() ?? ".git";
  return common.startsWith("/") ? join(common, "impact-fetched") : join(root, common, "impact-fetched");
};
/** Updates the remote claude/* branches and main, and notes when. */
export function fetchBranches(root = ROOT) {
  git(["fetch", "-q", "origin", "+refs/heads/claude/*:refs/remotes/origin/claude/*", "+refs/heads/main:refs/remotes/origin/main"], root, false);
  writeFileSync(stampPath(root), new Date().toISOString() + "\n");
}

// ---------------------------------------------------------------------------------------------------------------------
// 1. Area pages: the backticked paths on docs/areas/*.md

/** A backticked token that looks like a path: { kind: "file" | "folder" | "glob", t }; null for anything else. */
export function pathToken(raw) {
  let t = raw.trim().replace(/^(?:\.\.?\/)+/, "").replace(/[),.;:]+$/, "").replace(/:\d+(?:-\d+)?$/, "");
  if (!t || /\s/.test(t) || /[<>{}"'=|]/.test(t) || t.startsWith("/") || t.startsWith("http") || t.startsWith("-")) return null;
  if (t.includes("*")) return /[/.]/.test(t) ? { kind: "glob", t, re: globToRegExp(t) } : null;
  if (t.endsWith("/")) return t.length > 1 ? { kind: "folder", t: t.slice(0, -1) } : null;
  if (/\.[a-z0-9]{1,6}$/i.test(t) && !/^\d/.test(t) && !/\(\)$/.test(t)) {
    // (A dotted name like `state.boss` or `BATTLE_TOWER.apart` isn't a file: a file's extension is one we keep.)
    if (!/\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs|json|jsonc|css|md|html|svg|png|webp|gif|mp3|ogg|wav|txt|gz|yml|yaml|sh|toml|sql|webmanifest)$/i.test(t)) return null;
    return { kind: "file", t };
  }
  if (t.includes("/") && /^[\w@.-]+(?:\/[\w@.-]+)+$/.test(t) && !t.startsWith("api/") && !/^\d/.test(t)) return { kind: "folder", t };
  return null;
}

/** A folder with more files than this names none of them in particular. */
const BIG_FOLDER = 30;
/** A file named (in full or by its ending) on more pages than this is shared (settings.ts, styles.css): no one page is its. */
export const SHARED_PAGES = 5;

/** Package roots and their src/test folders name everything in them: too broad to say a page is about a file. */
const BROAD = /^(?:packages(?:\/[\w-]+(?:\/(?:src|test))?)?|e2e|scripts|docs|src|test)$/;

/**
 * How strongly a token names `path`: 3 the file itself, 2 by a path ending (`town/TowerDesk.tsx`) or a folder or glob
 * that holds it, 1 its file name alone (`TowerBar.tsx`) or a short folder (`town/`), 0 not at all.
 */
export function tokenScore(tok, path, folderSize = null) {
  // (Pages shorten a package's path: `core/streak.ts`, `server/test/streak.test.ts`, `app/tower.ts`.)
  const short = /^(core|chess|server|app|anticheat|sim|maia-worker)\/(.+)$/.exec(tok.t);
  if (short && tok.kind !== "glob") {
    const [, pkg, rest] = short;
    const full = Math.max(tokenScore({ ...tok, t: `packages/${pkg}/${rest}` }, path, folderSize), tokenScore({ ...tok, t: `packages/${pkg}/src/${rest}` }, path, folderSize));
    if (full) return Math.max(full, 2);
  }
  const { kind, t } = tok;
  if (kind === "file") {
    if (path === t) return 3;
    if (path.endsWith("/" + t)) return t.includes("/") ? 2 : 1;
    return 0;
  }
  if (kind === "glob") {
    if (tok.re.test(path)) return 2;
    // (A relative glob, `characters/alfil*.ts`: against the path's endings.)
    const parts = path.split("/");
    for (let i = 1; i < parts.length; i++) if (tok.re.test(parts.slice(i).join("/"))) return t.includes("/") ? 2 : 1;
    return 0;
  }
  if (BROAD.test(t)) return 0;
  // (A big folder, `packages/app/src/screens/`, says little about one file in it.)
  if (path.startsWith(t + "/")) return t.split("/").length >= 3 && !(folderSize?.(t) > BIG_FOLDER) ? 2 : 1;
  if (path.includes("/" + t + "/")) return t.includes("/") ? 2 : 1;
  return 0;
}

/** Every area page's lines and the path tokens on each: [{ page, lines: [{ n, text, toks }], rules: { line, items } }]. */
export function readPages(root = ROOT) {
  const dir = join(root, "docs/areas");
  const pages = [];
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".md") && f !== "README.md").sort()) {
    const page = `docs/areas/${f}`;
    const text = readFileSync(join(dir, f), "utf8").split("\n");
    const title = plain((text.find((l) => l.startsWith("# ")) ?? f).replace(/^# /, ""));
    const lines = [];
    let rules = null;
    let section = "";
    text.forEach((l, i) => {
      if (l.startsWith("## ")) {
        section = l;
        if (/^## Rules for this area/.test(l)) rules = { line: i + 1, items: [] };
      } else if (rules && section.startsWith("## Rules for this area") && /^- /.test(l)) rules.items.push({ n: i + 1, text: plain(l.slice(2)) });
      const toks = [...l.matchAll(/`([^`\n]+)`/g)].map((m) => pathToken(m[1])).filter(Boolean);
      if (toks.length) lines.push({ n: i + 1, text: l, toks });
    });
    pages.push({ page, title, lines, rules });
  }
  return pages;
}

/**
 * Paths no page names: the page to read anyway, by folder or name (first match wins). Checked only when no page names
 * a path or its folder.
 */
export const FALLBACK = [
  [/^e2e\/ci-|^\.github\/|^scripts\/(?:impact|key-sizes|batch)|^wrangler\.jsonc$|^playwright\.config\.ts$/, "docs/areas/ops.md", "CI, deploys and the tools around them"],
  [/^packages\/app\/src\/world\//, "docs/areas/world-engine.md", "the world engine's folder"],
  [/^packages\/app\/src\/town\//, "docs/areas/town-square.md", "the town's folder"],
  [/^packages\/app\/src\/colosseum\//, "docs/areas/colosseum.md", "the Colosseum's folder"],
  [/^packages\/(?:app|chess)\/src\/autochess\//, "docs/areas/autochess.md", "auto chess's folders"],
  [/^packages\/app\/src\/(?:characters|board\/pieces)\//, "docs/areas/bosses.md", "the bosses' art"],
  [/^packages\/(?:chess|server)\/src\/bosses\//, "docs/areas/bosses.md", "the bosses' rules"],
  [/^packages\/app\/src\/board\//, "docs/areas/board.md", "the board's folder"],
  [/^packages\/chess\/src\/squads\/|squads/, "docs/areas/squads.md", "Squads"],
  [/^packages\/chess\/src\/duel\/|duel|ranked/, "docs/areas/ranked.md", "Ranked 1 v 1"],
  [/tower/i, "docs/areas/battle-tower.md", "the Battle Tower"],
  [/crate|shop|locker|item|ride/i, "docs/areas/shop.md", "the shop and crates"],
  [/payment|coin|purchase|ledger/i, "docs/areas/payments.md", "coins and payments"],
  [/fairplay|anticheat|ban-/i, "docs/areas/fairplay.md", "fair play"],
  [/chat/i, "docs/areas/chat.md", "chat"],
  [/event|weekly-cup/i, "docs/areas/events.md", "events"],
  [/account|sign-?in|identity|profile|friends/i, "docs/areas/accounts.md", "accounts"],
  [/^packages\/maia-worker\/|judge|engine|uci|stockfish/i, "docs/areas/engine.md", "the engine"],
  [/^packages\/server\//, "docs/areas/ops.md", "the server (no page names this file)"],
];

/** The pages that name `path`, strongest first: [{ page, score, count, line: { n, text }, how }]. */
export function pagesFor(path, pages, folderSize = null) {
  // (An area page is its own page; other docs are read for what they are, not mapped to an area.)
  const own = pages.find((p) => p.page === path);
  if (own) return [{ page: own.page, title: own.title, score: 3, count: 1, line: null, how: "it is the area page" }];
  if (isDoc(path)) return [];
  const hits = [];
  for (const pg of pages) {
    let best = null;
    let count = 0;
    for (const ln of pg.lines)
      for (const tok of ln.toks) {
        const s = tokenScore(tok, path, folderSize);
        if (!s) continue;
        count++;
        if (!best || s > best.score) best = { score: s, n: ln.n, text: ln.text, tok: tok.t };
      }
    if (best) hits.push({ page: pg.page, title: pg.title, score: best.score, count, line: { n: best.n, text: best.text }, how: best.score === 3 ? "names it" : best.score === 2 ? `\`${best.tok}\`` : `\`${best.tok}\` (name only)` });
  }
  hits.sort((a, b) => b.score - a.score || b.count - a.count || a.page.localeCompare(b.page));
  // (A file named on some page in full or by its ending: a page that has only its bare name likely means another file.)
  const top = hits[0]?.score ?? 0;
  const out = top >= 2 ? hits.filter((h) => h.score >= 2) : hits;
  if (out.length > SHARED_PAGES) return [{ page: null, shared: out.map((h) => h.page), score: 0, count: out.length, line: null, how: `named on ${out.length} pages (a shared file): read the page of the part you change` }];
  if (out.length) return out;
  // (A unit test no page names: the pages of the module it's named for, `test/streak.test.ts` → `src/streak.ts`.)
  const t = /^packages\/([^/]+)\/test\/(?:.*\/)?([^/]+)\.test\.tsx?$/.exec(path);
  if (t) {
    for (const ext of ["ts", "tsx"]) {
      const mod = `packages/${t[1]}/src/${t[2]}.${ext}`;
      const hits = pagesFor(mod, pages, folderSize).filter((h) => h.page && h.score >= 2);
      if (hits.length) return hits.map((h) => ({ ...h, how: `by its module, ${mod}` }));
    }
    return [];
  }
  for (const [re, page, why] of FALLBACK) if (re.test(path)) return [{ page, title: pages.find((p) => p.page === page)?.title ?? page, score: 0, count: 0, line: null, how: `no page names it; by the fallback table: ${why}` }];
  return [];
}

// ---------------------------------------------------------------------------------------------------------------------
// 3. Unit tests: an import graph of the packages' code

/**
 * Read access to the code for the import graph: each file's imports resolved to real files, a module's exported names,
 * and the package entries (package.json `exports`).
 */
export function codeGraph(files, root = ROOT) {
  const texts = new Map();
  const text = (p) => {
    if (!texts.has(p)) texts.set(p, read(root, p));
    return texts.get(p);
  };
  const pkgExports = new Map();
  const exportsOf = (pkg) => {
    if (!pkgExports.has(pkg)) {
      try {
        pkgExports.set(pkg, JSON.parse(text(`packages/${pkg}/package.json`) ?? "null")?.exports ?? null);
      } catch {
        pkgExports.set(pkg, null);
      }
    }
    return pkgExports.get(pkg);
  };
  const exists = (p) => files.has(p) || existsSync(join(root, p));
  const resolve = (from, spec) => resolveImport(from, spec, exportsOf).find((c) => CODE.test(c) && exists(c)) ?? null;
  const mods = new Map();
  const mod = (p) => {
    if (!mods.has(p)) {
      const t = text(p);
      mods.set(p, t == null ? null : readModule(t, p));
    }
    return mods.get(p);
  };
  const exportNames = new Map();
  /** The runtime names a module exports (its own and those it passes on). */
  const namesOf = (p, seen = new Set()) => {
    if (exportNames.has(p)) return exportNames.get(p);
    if (seen.has(p)) return new Set();
    seen.add(p);
    const out = new Set();
    for (const s of mod(p) ?? []) {
      if (s.kind === "decl" && s.exported) s.names.forEach((n) => out.add(n));
      if (s.kind === "exportList") s.names.forEach(([n, as = n]) => out.add(as));
      if (s.kind === "reexport") {
        if (s.names) s.names.forEach(([n, as = n]) => out.add(as));
        else {
          const to = resolve(p, s.from);
          if (to) namesOf(to, seen).forEach((n) => out.add(n));
        }
      }
    }
    exportNames.set(p, out);
    return out;
  };
  /**
   * The modules that give `p` the names it takes from `target` (all of them: `null`): `target` itself, and through its
   * re-exports (a package entry, `boss-powers.ts` passing on the board layer) the modules those names come from.
   */
  const through = (target, names, out, seen = new Set()) => {
    if (seen.has(target)) return;
    seen.add(target);
    out.add(target);
    for (const s of mod(target) ?? []) {
      if (s.kind !== "reexport") continue;
      const to = resolve(target, s.from);
      if (!to) continue;
      if (names == null) through(to, null, out, seen);
      else {
        // (Which of the names asked for this re-export passes on, by the names they have where they come from.)
        const pass = s.names ? s.names.filter(([n, as = n]) => names.has(as)).map(([n]) => n) : [...names].filter((n) => namesOf(to).has(n));
        if (pass.length) through(to, new Set(pass), out, seen);
      }
    }
  };
  const deps = new Map();
  /** The real files `p` imports at runtime, a re-exporting module followed to the modules its imported names come from. */
  const depsOf = (p) => {
    if (deps.has(p)) return deps.get(p);
    const out = new Set();
    const t = text(p);
    const m = t == null ? null : mod(p);
    if (m) {
      const named = new Set();
      for (const s of m) {
        if (s.kind === "import") {
          const byFrom = new Map();
          for (const b of s.binds) byFrom.set(b.from, [...(byFrom.get(b.from) ?? []), b]);
          for (const [from, binds] of byFrom) {
            named.add(from);
            const to = resolve(p, from);
            if (!to) continue;
            const all = binds.some((b) => b.name === "*" || b.name === "default");
            through(to, all ? null : new Set(binds.map((b) => b.name)), out);
          }
          if (!s.binds.length) named.add(/(['"])(.*?)\1/.exec(s.text)?.[2]);
        } else if (s.kind === "type") {
          const from = /from\s*(['"])(.*?)\1/.exec(s.text)?.[2];
          if (from) named.add(from);
        } else if (s.kind === "reexport") named.add(s.from); // (What it passes on isn't what it uses.)
      }
      // (Side-effect and dynamic imports: the module itself.)
      for (const spec of importsOf(t)) {
        if (named.has(spec)) continue;
        const to = resolve(p, spec);
        if (to) out.add(to);
      }
    } else if (t != null) {
      // (A file the reader can't take apart: its import lines read by a pattern, the names in their braces.)
      const named = new Set();
      for (const im of t.matchAll(/^import\s+(?!type\s)([^;]*?)\s*from\s*(['"])(.*?)\2/gm)) {
        const [, clause, , from] = im;
        named.add(from);
        const to = resolve(p, from);
        if (!to) continue;
        const braces = /\{([^}]*)\}/.exec(clause);
        const whole = /\*\s*as\s/.test(clause) || /^[\w$]+\s*(?:,|$)/.test(clause.trim());
        const names = braces ? braces[1].split(",").map((x) => x.trim()).filter((x) => x && !/^type\s/.test(x)).map((x) => x.split(/\s+as\s+/)[0].trim()) : [];
        if (whole || names.length) through(to, whole ? null : new Set(names), out);
      }
      for (const spec of importsOf(t)) {
        if (named.has(spec)) continue;
        const to = resolve(p, spec);
        if (to) out.add(to);
      }
    }
    out.delete(p);
    deps.set(p, out);
    return out;
  };
  return { depsOf, namesOf, text, resolve };
}

/**
 * The unit tests (packages/*\/test/**\/*.test.ts) that cover each path: `direct` imports it (or a module that passes it
 * on), `hop` imports a local module that imports it. Map<path, { direct: Set, hop: Map<test, via> }>.
 */
export function unitTestsFor(paths, files, root = ROOT, graph = codeGraph(files, root)) {
  const want = new Set(paths);
  const out = new Map(paths.map((p) => [p, { direct: new Set(), hop: new Map() }]));
  const tests = [...files].filter((f) => UNIT_TEST.test(f) && /\.test\.ts$/.test(f)).sort();
  for (const t of tests) {
    const d = graph.depsOf(t);
    for (const p of d) if (want.has(p)) out.get(p).direct.add(t);
    for (const via of d) {
      if (isTest(via)) continue;
      for (const p of graph.depsOf(via)) if (want.has(p) && !out.get(p).direct.has(t) && !out.get(p).hop.has(t)) out.get(p).hop.set(t, via);
    }
  }
  // (A test that is itself a path covers itself.)
  for (const p of paths) if (UNIT_TEST.test(p)) out.get(p).direct.add(p);
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// 4, 5. Eric's rules and the lessons: top-level entries of a Markdown list

/** A Markdown file's top-level list entries: [{ n, section, title, text, tests, toks }]. */
export function readEntries(file, root = ROOT) {
  const lines = (read(root, file) ?? "").split("\n");
  const out = [];
  let section = "";
  let cur = null;
  const close = () => {
    if (!cur) return;
    const body = cur.lines.join("\n");
    const toks = [...body.matchAll(/`([^`\n]+)`/g)].map((m) => pathToken(m[1])).filter(Boolean);
    const tests = [...new Set(toks.filter((t) => t.kind === "file" && /\.(?:spec|test)\.tsx?$/.test(t.t)).map((t) => t.t))];
    const guards = [...new Set(cur.lines.filter((l) => /\bGuards?\b/.test(l)).flatMap((l) => [...l.matchAll(/`([^`\n]+\.(?:spec|test)\.tsx?)`/g)].map((m) => m[1])))];
    const title = plain(/^- \*\*(.+?)\*\*/.exec(cur.lines[0])?.[1] ?? cur.lines[0].slice(2));
    out.push({ n: cur.n, section, title: clip(title, 140), head: plain(cur.lines.slice(0, 2).join(" ")), text: body, tests, guards, toks });
    cur = null;
  };
  lines.forEach((l, i) => {
    if (/^#{1,3} /.test(l)) {
      close();
      section = plain(l.replace(/^#+ /, ""));
    } else if (/^- /.test(l)) {
      close();
      cur = { n: i + 1, lines: [l] };
    } else if (cur && (/^\s/.test(l) || l === "")) cur.lines.push(l);
    else close();
  });
  close();
  return out;
}

/** Whether a test named in a rule (a path, or a bare `name.spec.ts`) is one of `tests`. */
const testIn = (named, tests) => [...tests].find((t) => t === named || t.endsWith("/" + named)) ?? null;

/**
 * The sections of docs/rules/eric.md that hold an area's rules, by the area pages of the paths (and "Every screen" for
 * anything a player sees). Sections not listed ("Working habits") never match by area.
 */
export const RULE_SECTIONS = {
  "docs/areas/hub.md": ["Home"],
  "docs/areas/crowd.md": ["A match"],
  "docs/areas/board.md": ["A match"],
  "docs/areas/bosses.md": ["A match", "Banners, boss lines and town cards (Eric, Nov 5)", "Hollow (Eric, Nov 5)"],
  "docs/areas/god-king.md": ["A match", "Banners, boss lines and town cards (Eric, Nov 5)"],
  "docs/areas/squads.md": ["A match", "Squads: move replay (Eric, Nov 5)"],
  "docs/areas/ranked.md": ["A match"],
  "docs/areas/battle-tower.md": ["A match"],
  "docs/areas/town-square.md": ["The town square", "Banners, boss lines and town cards (Eric, Nov 5)"],
  "docs/areas/world-engine.md": ["The town square"],
  "docs/areas/colosseum.md": ["The town square"],
  "docs/areas/accounts.md": ["Accounts and fair play"],
  "docs/areas/fairplay.md": ["Accounts and fair play"],
  "docs/areas/payments.md": ["Accounts and fair play"],
};
/**
 * The words that mean an area in a lesson (lessons rarely name files): matched against a lesson's title and first line, for the
 * area pages a change's paths are on.
 */
export const AREA_WORDS = {
  "docs/areas/accounts.md": /\b(?:sign[- ]in|accounts?|guests?|profiles?)\b/i,
  "docs/areas/autochess.md": /\bauto ?chess\b/i,
  "docs/areas/battle-tower.md": /(?<!-)\b(?:battle tower|tower|floors?|climb)\b(?!-)/i,
  "docs/areas/board.md": /\b(?:board|pieces?|drag|taps?)\b/i,
  "docs/areas/bosses.md": /\b(?:boss(?:es)?|sprites?|ultimates?|powers?)\b/i,
  "docs/areas/chat.md": /\bchat\b/i,
  "docs/areas/colosseum.md": /\b(?:colosseum|webgl)\b/i,
  "docs/areas/crowd.md": /\b(?:crowd|50 v 50|votes?|raid)\b/i,
  "docs/areas/engine.md": /\b(?:engine|stockfish|judge|maia)\b/i,
  "docs/areas/events.md": /\b(?:weekly cup|events?)\b/i,
  "docs/areas/fairplay.md": /\b(?:fair play|cheat\w*|bans?)\b/i,
  "docs/areas/god-king.md": /\b(?:god king|banners?|dock)\b/i,
  "docs/areas/hub.md": /\b(?:home|queue|front door)\b/i,
  "docs/areas/matchmaking.md": /\b(?:matchmak\w*|lobb(?:y|ies)|queue)\b/i,
  "docs/areas/ops.md": /\b(?:CI|deploy\w*|Durable Objects?|server|runners?)\b/,
  "docs/areas/payments.md": /\b(?:coins?|payments?|ledger|refunds?)\b/i,
  "docs/areas/ranked.md": /\b(?:ranked|ranks?|rating|1 v 1)\b/i,
  "docs/areas/shop.md": /\b(?:shop|crates?|locker|items?|rides?)\b/i,
  "docs/areas/squads.md": /\bsquads?\b/i,
  "docs/areas/town-square.md": /\b(?:(?:chess |street )?town|shop rooms?|homes?)\b/i,
  "docs/areas/world-engine.md": /\b(?:world engine|three\.js|lightmap|the pen|old renderer)\b/i,
};
/** What a player sees: the app's screens and styles (its tests and dev pages aside). */
export const PLAYER_SEES = /^packages\/app\/(?:src\/(?!dev\/).*\.(?:tsx|css)|index\.html|public\/)/;
/** What a player reads: game text, the Handbook, the legal pages, lines. */
export const PLAYER_READS = /^packages\/app\/src\/(?:handbook\/|.*(?:lines|speech|copy|text)[\w-]*\.tsx?$)|^packages\/app\/internal\//;

// ---------------------------------------------------------------------------------------------------------------------
// 6. Other work on the same files

/** Remote claude/* branches updated in the last `days`, not merged into origin/main, that change any of `paths`. */
export function otherBranches(paths, { root = ROOT, days = BRANCH_DAYS, now = Date.now() } = {}) {
  const want = new Set(paths);
  const me = tryGit(["rev-parse", "--abbrev-ref", "HEAD"], root)?.trim();
  const refs = (tryGit(["for-each-ref", "--format=%(refname:short) %(committerdate:unix) %(objectname)", "refs/remotes/origin/claude/"], root) ?? "")
    .split("\n")
    .filter(Boolean)
    .map((l) => l.split(" "))
    .map(([ref, t, sha]) => ({ ref, branch: ref.replace(/^origin\//, ""), time: Number(t) * 1000, sha }));
  const head = tryGit(["rev-parse", "HEAD"], root)?.trim();
  const recent = refs.filter((r) => now - r.time <= days * 86400e3 && r.branch !== me && r.sha !== head);
  const out = [];
  for (const r of recent) {
    if (tryGit(["merge-base", "--is-ancestor", r.ref, "origin/main"], root) !== null) continue;
    const changed = (tryGit(["-c", "core.quotepath=off", "diff", "--name-only", "--no-renames", `origin/main...${r.ref}`], root) ?? "").split("\n").filter(Boolean);
    let shared = changed.filter((f) => want.has(f));
    // (A file whose branch version is main's now, or was main's once since the branch began (its work landed another way,
    // through a PR it was part of), isn't open work.)
    if (shared.length) {
      const differ = new Set((tryGit(["-c", "core.quotepath=off", "diff", "--name-only", "--no-renames", "origin/main", r.ref, "--", ...shared], root) ?? "").split("\n").filter(Boolean));
      shared = shared.filter((f) => {
        if (!differ.has(f)) return false;
        const blob = tryGit(["rev-parse", `${r.ref}:${f}`], root)?.trim();
        return !blob || !tryGit(["log", "--format=%h", "-1", `--since=${days * 10}.days`, `--find-object=${blob}`, "origin/main", "--", f], root)?.trim();
      });
    }
    if (shared.length) {
      const ahead = Number(tryGit(["rev-list", "--count", `origin/main..${r.ref}`], root) ?? 0);
      out.push({ branch: r.branch, updated: new Date(r.time).toISOString().slice(0, 16).replace("T", " "), ahead, shared });
    }
  }
  return { known: refs.length, recent: recent.length, branches: out.sort((a, b) => (a.ahead > STALE_AHEAD) - (b.ahead > STALE_AHEAD) || b.shared.length - a.shared.length || a.branch.localeCompare(b.branch)) };
}

// ---------------------------------------------------------------------------------------------------------------------
// 2. Code the import graph doesn't show: readers of changed names, and siblings by name

/** A file name's words: `TowerItemChip.tsx` → tower item chip, `tower-items.test.ts` → tower items. */
export const nameWords = (p) =>
  p
    .slice(p.lastIndexOf("/") + 1)
    .replace(/\.test\.tsx?$/, "")
    .replace(/\.[^.]+$/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
/** Whether `a`'s words begin `b`'s (or are them). */
const startsWords = (b, a) => a.length <= b.length && a.every((w, i) => w === b[i]);
const SRC_CODE = /^packages\/[^/]+\/src\/.*\.(?:ts|tsx|mts|js|mjs)$/;

/**
 * Each changed source file's siblings: files in its folder whose names start with its name's words or whose words its name
 * starts with, two words at least (TowerItem ↔ TowerItemChip), and files of the same two-word-or-longer name elsewhere
 * in packages/*\/src (core and server `tower-shop.ts`). Not those in the change. [{ path, siblings: [] }]
 */
export function siblingsOf(paths, files) {
  const want = new Set(paths);
  const src = [...files].filter((f) => SRC_CODE.test(f) && !isTest(f));
  const out = [];
  for (const p of paths) {
    if (!SRC_CODE.test(p) || isTest(p)) continue;
    const dir = p.slice(0, p.lastIndexOf("/"));
    const w = nameWords(p);
    const base = p.slice(p.lastIndexOf("/") + 1);
    const sib = src.filter((f) => {
      if (want.has(f)) return false;
      const fw = nameWords(f);
      if (f.slice(0, f.lastIndexOf("/")) !== dir) return w.length >= 2 && f.slice(f.lastIndexOf("/") + 1) === base;
      return Math.min(w.length, fw.length) >= 2 && (startsWords(fw, w) || startsWords(w, fw));
    });
    if (sib.length) out.push({ path: p, siblings: sib.sort() });
  }
  return out;
}

/** The exported names of a module's text: values, types and interfaces. */
const exportedNames = (text) => new Set([...text.matchAll(/^export\s+(?:declare\s+)?(?:default\s+)?(?:async\s+)?(?:const|let|var|function\*?|class|interface|type|enum|abstract\s+class)\s+([\w$]+)/gm)].map((m) => m[1]));

/**
 * The exported names a diff of `p` changes (a diff with no context, `git diff -U0`): an export declared on a changed line, the
 * export a hunk sits in (git names a hunk's top-level statement after the @@), and the fields changed inside an exported type or
 * interface. A hunk of comments only changes nothing.
 */
export function changedNames(p, diff, text) {
  const exp = exportedNames(text ?? "");
  const decl = /^export\s+(?:declare\s+)?(?:default\s+)?(?:async\s+)?(?:const|let|var|function\*?|class|interface|type|enum|abstract\s+class)\s+([\w$]+)/;
  const out = new Set();
  const hunks = [];
  for (const l of (diff ?? "").split("\n")) {
    const h = /^@@[^@]*@@\s*(.*)$/.exec(l);
    if (h) hunks.push({ head: h[1], lines: [] });
    else if (hunks.length && /^[+-]/.test(l) && !/^(?:\+\+\+|---)\s/.test(l)) hunks.at(-1).lines.push(l.slice(1));
  }
  for (const { head, lines } of hunks) {
    const code = lines.filter((b) => b.trim() && !/^\s*(?:\/\/|\*|\/\*)/.test(b));
    if (!code.length) continue;
    const d = decl.exec(head);
    let inType = !!d && /\b(?:interface|type)\s/.test(head) && exp.has(d[1]);
    if (d && exp.has(d[1])) out.add(d[1]);
    for (const b of code) {
      const own = decl.exec(b);
      if (own) {
        if (exp.has(own[1])) out.add(own[1]);
        inType = /\b(?:interface|type)\s/.test(b);
        continue;
      }
      const field = inType && /^\s*(?:readonly\s+)?([A-Za-z_$][\w$]{3,})\??\s*:/.exec(b);
      if (field) out.add(field[1]);
    }
  }
  return [...out].sort();
}

/**
 * Who reads what a change changes: files in packages/*\/src, outside the change, that name a changed export or field of a
 * changed source file (the readers an import graph misses: a field read through another module's type, a name passed
 * along). `diffOf(p)` gives a path's diff. { byFile: [{ file, names }], common: [{ name, count }] }
 */
export function readersOf(paths, files, { root = ROOT, diffOf, text = (p) => read(root, p), resolve = null } = {}) {
  const want = new Set(paths);
  const names = new Map(); // name → the changed files it's from
  const fields = new Set(); // (the names that are a type's fields: read as `.name`, `name:` or `{ name }`)
  for (const p of paths) {
    if (!SRC_CODE.test(p) || isTest(p) || !diffOf) continue;
    const exp = exportedNames(text(p) ?? "");
    for (const n of changedNames(p, diffOf(p), text(p))) {
      names.set(n, [...(names.get(n) ?? []), p]);
      if (!exp.has(n)) fields.add(n);
    }
  }
  if (!names.size) return { names: [], byFile: [], common: [] };
  // (A file with its own `Landing`, declared there or imported from a module that declares it, isn't a reader of ours.)
  const otherName = (f, t, n) => {
    if (new RegExp(`^\\s*(?:export\\s+)?(?:declare\\s+)?(?:const|let|var|function\\*?|class|interface|type|enum)\\s+${n.replace(/\$/g, "\\$")}(?![\\w$])`, "m").test(t)) return true;
    if (!resolve) return false;
    for (const im of t.matchAll(/^import\s[^;]*?from\s*(['"])(.*?)\1/gm)) {
      if (!new RegExp(`(?<![\\w$])${n.replace(/\$/g, "\\$")}(?![\\w$])`).test(im[0])) continue;
      const to = resolve(f, im[2]);
      if (to && !names.get(n).includes(to) && exportedNames(text(to) ?? "").has(n)) return true;
    }
    return false;
  };
  const re = new RegExp(`(?<![\\w$])(?:${[...names.keys()].map((n) => n.replace(/\$/g, "\\$")).join("|")})(?![\\w$])`, "g");
  const hits = new Map(); // name → files
  for (const f of files) {
    if (want.has(f) || !SRC_CODE.test(f) || isTest(f)) continue;
    const raw = text(f);
    if (!raw) continue;
    // (Names in comments, or inside quotes, `"./screens/Landing.tsx"`, aren't reads.)
    const t = raw.replace(/\/\*[\s\S]*?\*\/|(?<![:\w$])\/\/.*$/gm, "").replace(/(['"])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
    const linked = (t.match(/^\s*(?:import|export)\s[^;]*?\sfrom\s*""/gm) ?? []).join("\n");
    for (const n of new Set(t.match(re) ?? [])) {
      const word = new RegExp(`(?<![\\w$])${n.replace(/\$/g, "\\$")}(?![\\w$])`);
      // (A field is read as `.name`, `name:` or `{ name }`; an export only by a file that imports it, from us or a re-export.)
      if (fields.has(n) ? !new RegExp(`\\??\\.${n}(?![\\w$])|(?<![\\w$.])${n}\\s*[:,}]`).test(t) : !word.test(linked)) continue;
      if (!otherName(f, raw, n)) hits.set(n, [...(hits.get(n) ?? []), f]);
    }
  }
  const common = [];
  const byFile = new Map();
  for (const [n, fs] of hits) {
    if (fs.length > (fields.has(n) ? FIELD_READERS_MAX : READERS_MAX)) {
      common.push({ name: n, count: fs.length });
      continue;
    }
    for (const f of fs) byFile.set(f, [...(byFile.get(f) ?? []), n]);
  }
  return {
    names: [...names.keys()].sort(),
    byFile: [...byFile].map(([file, ns]) => ({ file, names: ns.sort() })).sort((a, b) => b.names.length - a.names.length || a.file.localeCompare(b.file)),
    common: common.sort((a, b) => a.count - b.count),
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// 7. The lane hint (CLAUDE.md, "Test lanes")

/** Full lane: [pattern, reason]. First match wins per path. */
export const FULL_LANE = [
  [/^packages\/server\/src\/[\w-]*-schema\.ts$|^packages\/server\/src\/e2e-sql\.ts$|migrations?\//, "stored data (a D1 schema)"],
  [/^wrangler\.jsonc$/, "stored data (Durable Object migrations and bindings)"],
  [/^packages\/(?:server|core)\/src\/(?:ledger|purchases|payments(?:-admin)?|locker|boss-tokens|claw|play-coins|coin-boost|welcome|bonus-crate|crates|rewards|xp|quests|streak|tower-shop|shop|weekly-cup|admin-copies)\.ts$|^packages\/app\/src\/payments\.ts$/, "money, odds and wallets (coins, crates, rewards)"],
  [/^packages\/server\/src\/(?:accounts|account-data|identity|access|admin|ops-admin|ban-[\w-]+|body|socket-limits|limits|text-filter(?:-list)?|codes|site-gate|passwords|common-passwords|names|typed-emails|signed-in|closings)\.ts$|^packages\/core\/src\/(?:sign-in-code|sign-up|player-age|guest)\.ts$|^packages\/app\/src\/(?:account|site-gate|ban)\.ts$/, "sign-in and security"],
  [/^packages\/anticheat\/|^packages\/server\/src\/fairplay[\w-]*\.ts$|^packages\/app\/src\/(?:lookaway|duel-judge)\.ts$|^packages\/app\/src\/components\/FairPlay\.tsx$/, "fair play"],
  [/^packages\/chess\/src\/protocol\.ts$/, "the shared client-server protocol's core"],
];
/** Boss lane: boss content (powers, ultimates, art, wiring). */
export const BOSS_LANE = /^packages\/(?:chess|server)\/src\/bosses\/|^packages\/app\/src\/characters\/|^packages\/app\/src\/board\/pieces\/(?!index)|^packages\/app\/public\/(?:sounds|music)\/(?!rides)[\w-]+\//;
/** Light lane: docs, CSS, copy, numbers. */
export const LIGHT_LANE = [
  [/(?:^|\/)[^/]+\.md$|^docs\/|^\.claude\/|^reports\//, "docs"],
  [/\.css$/, "CSS"],
  [/^packages\/core\/src\/settings\.ts$/, "numbers in settings (full lane if they're prices, odds or rewards)"],
  [/^packages\/app\/src\/handbook\/content\.ts$/, "copy (the players' Handbook)"],
  [/\.(?:wav|mp3|ogg|png|webp|gif|svg|jpg|woff2?)$/, "art or sound files (no logic)"],
];
const LANES = ["light", "targeted", "boss", "full"];

/** A file that holds D1 tables: a change to its SQL is stored data. */
const holdsTables = (text) => !!text && /\b(?:CREATE TABLE|ALTER TABLE)\b/.test(text);

/**
 * The lane a change asks for, by its heaviest path: { lane, path, reason, all: [{ path, lane, reason }] }. `diffOf(p)`,
 * when given, is the change's diff of a path (to tell an SQL change in a file that holds tables, and which settings).
 */
export function laneHint(paths, { root = ROOT, bossAreas = [], diffOf = null } = {}) {
  const all = [];
  for (const p of paths) {
    let r = null;
    for (const [re, why] of FULL_LANE) if (!r && re.test(p)) r = { lane: "full", reason: why };
    if (!r && /^packages\/server\/src\//.test(p) && holdsTables(read(root, p))) {
      const d = diffOf?.(p);
      if (d == null) r = { lane: "targeted", reason: "it holds D1 tables (CREATE TABLE): full lane if the change touches their SQL" };
      else if (/^[+-].*\b(?:CREATE|ALTER|DROP)\s+(?:TABLE|INDEX)\b/m.test(d)) r = { lane: "full", reason: "stored data (its diff changes a table's SQL)" };
    }
    if (!r && p === "packages/core/src/settings.ts" && diffOf) {
      const d = diffOf(p) ?? "";
      const where = [...d.matchAll(/^@@[^@]*@@\s*export const (\w+)/gm)].map((m) => m[1]);
      const money = where.filter((n) => /COIN|CRATE|PRICE|SHOP|TOKEN|PAY|PURCHASE|STREAK|XP|QUEST|TICKET|BONUS|REWARD|WELCOME|CLAW|ODDS|LEDGER/.test(n));
      if (money.length) r = { lane: "full", reason: `money, odds and wallets (settings: ${[...new Set(money)].join(", ")})` };
    }
    if (!r && (BOSS_LANE.test(p) || bossAreas.some((re) => re.test(p)))) r = { lane: "boss", reason: "boss content (powers, art, wiring)" };
    if (!r) for (const [re, why] of LIGHT_LANE) if (!r && re.test(p)) r = { lane: "light", reason: why };
    if (!r && /(?:^|\/)(?:package(?:-lock)?\.json|tsconfig[\w.]*\.json)$|^playwright\.config\.ts$/.test(p)) r = { lane: "targeted", reason: "the build's setup (a shared foundation: a pull request runs every e2e spec)" };
    if (!r && (isTest(p) || /^scripts\/|^e2e\/[\w-]+\.(?:mjs|ts)$/.test(p))) r = { lane: "light", reason: isTest(p) ? "a test" : "a dev script" };
    r ??= { lane: "targeted", reason: "logic or a screen (the default)" };
    all.push({ path: p, ...r });
  }
  const top = all.reduce((a, b) => (LANES.indexOf(b.lane) > LANES.indexOf(a.lane) ? b : a), all[0] ?? { lane: "light", reason: "nothing changed", path: null });
  return { lane: top.lane, path: top.path, reason: top.reason, all };
}

// ---------------------------------------------------------------------------------------------------------------------
// The map

/**
 * The impact map of `paths` (from the repo's root). `mode`: "plan" (the files you will change: a traced core module's
 * every export counts as changed) or "diff" (what changed since `base`). Returns everything the printout shows.
 */
export function impact(paths, { root = ROOT, mode = "plan", base = null, branches = true, now = Date.now(), untracked = [], leftOut = [] } = {}) {
  const files = listFiles(root);
  const known = paths.filter((p) => files.has(p) || existsSync(join(root, p)));
  const areas = readAreas(join(root, "e2e"));
  const pages = readPages(root);

  // 1. Area pages.
  const b = base ?? mergeBase(root);
  const sizes = new Map();
  for (const f of files) for (let i = f.indexOf("/"); i > 0; i = f.indexOf("/", i + 1)) sizes.set(f.slice(0, i), (sizes.get(f.slice(0, i)) ?? 0) + 1);
  const byPath = new Map(paths.map((p) => [p, pagesFor(p, pages, (d) => sizes.get(d) ?? 0)]));
  // (A shared file in a diff: the pages that name the exports its diff changes, `WEEKLY_CUP` in settings.ts.)
  const diffOf = mode === "diff" ? (p) => tryGit(["diff", b, "--", p], root) : null;
  const shared = [];
  for (const [p, hits] of byPath) {
    if (!hits[0]?.shared) continue;
    shared.push({ path: p, pages: hits[0].shared });
    const names = diffOf ? [...new Set([...(diffOf(p) ?? "").matchAll(/^@@[^@]*@@\s*(?:export\s+)?(?:const|function|class|let|enum)\s+([\w$]+)/gm)].map((x) => x[1]))] : [];
    const found = [];
    for (const pg of pages)
      for (const ln of pg.lines)
        if (names.some((n) => ln.text.includes("`" + n + "`")) && !found.some((f) => f.page === pg.page)) found.push({ page: pg.page, title: pg.title, score: 2, count: 1, line: { n: ln.n, text: ln.text }, how: `names ${names.filter((n) => ln.text.includes("`" + n + "`")).map((n) => `\`${n}\``).join(", ")}` });
    byPath.set(p, found);
  }
  const pageMap = new Map();
  for (const [p, hits] of byPath)
    for (const h of hits) {
      const e = pageMap.get(h.page) ?? { page: h.page, title: h.title, score: 0, codeScore: 0, paths: [] };
      e.score = Math.max(e.score, h.score);
      if (isGameCode(p) || h.how === "it is the area page") e.codeScore = Math.max(e.codeScore, h.score);
      e.paths.push({ path: p, line: h.line, how: h.how });
      pageMap.set(h.page, e);
    }
  const pagesOut = [...pageMap.values()].sort((a, b) => b.score - a.score || b.paths.length - a.paths.length || a.page.localeCompare(b.page));
  for (const pg of pagesOut) pg.rules = pages.find((x) => x.page === pg.page)?.rules ?? null;

  // 2a. e2e: what a pull request changing these runs (ci-select), and each path's own area specs.
  const repo = gitRepo(b, null, root);
  const graph = codeGraph(files, root);
  // (Planning: a traced module you haven't changed yet counts as changed in every export, so its users are found; one
  // that exports too much to follow is left to --diff.)
  const unchanged = (p) => mode === "plan" && repo.before(p) === repo.after(p);
  const deferred = paths.filter((p) => isTraced(p, areas) && unchanged(p) && graph.namesOf(p).size > TRACE_PLAN_MAX);
  const planRepo = { ...repo, before: (p) => (paths.includes(p) && unchanged(p) ? null : repo.before(p)) };
  const all = specFiles(join(root, "e2e"));
  const forSelect = paths.filter((p) => !deferred.includes(p));
  const picked = forSelect.length ? select(forSelect, areas, all, planRepo) : { full: null, specs: [], why: [] };
  const smoke = new Set(areas.smoke);
  const areaList = Object.entries(areas.areas).map(([name, a]) => ({ name, res: a.paths.map(globToRegExp), specs: a.specs }));
  const ownAreas = new Map(paths.map((p) => [p, areaList.filter((a) => a.res.some((re) => re.test(p)))]));
  const e2eSpecs = new Set(picked.specs.filter((s) => !smoke.has(s)));
  for (const [, as] of ownAreas) for (const a of as) for (const s of a.specs) if (all.includes(s) && !(areas.leftOut ?? []).includes(s)) e2eSpecs.add(s);
  for (const p of paths) if (E2E_SPEC.test(p) && all.includes(p)) e2eSpecs.add(p);
  const e2e = {
    full: picked.full,
    specs: [...e2eSpecs].sort(),
    smoke: [...smoke].sort(),
    local: paths.filter((p) => E2E_SPEC.test(p) && all.includes(p)),
    why: picked.why,
    deferred,
    areas: [...new Set([...ownAreas.values()].flat().map((a) => a.name))],
    // (Files areas.json doesn't place: a new one fails CI's `unit` job, twice on Dec 22.)
    unplaced: unmapped(paths, areas),
  };

  // 2b. Unit tests.
  const code = paths.filter((p) => CODE.test(p));
  const ut = unitTestsFor(code, files, root, graph);
  const direct = new Set();
  const hop = new Map();
  for (const [, r] of ut) {
    r.direct.forEach((t) => direct.add(t));
    for (const [t, via] of r.hop) if (!direct.has(t)) hop.set(t, via);
  }
  for (const t of direct) hop.delete(t);
  // (A module most tests import, settings.ts: its direct tests go to CI, but those named for it and the changed ones.)
  const wide = new Set(code.filter((p) => ut.get(p).direct.size > WIDE_TESTS));
  for (const t of [...direct]) {
    const mine = [...ut].filter(([p, r]) => r.direct.has(t));
    if (mine.length && mine.every(([p]) => wide.has(p)) && !paths.includes(t)) {
      direct.delete(t);
      hop.set(t, `imports ${mine.map(([p]) => p.slice(p.lastIndexOf("/") + 1)).join(", ")}, which ${mine.length === 1 ? "is" : "are"} imported by many tests`);
    }
  }
  // (★, run locally: the changed tests, then the direct tests named for a changed module (`tower-item.test.ts` for
  // `TowerItem.tsx`, `boss-guard-sim.test.ts` for `boss-guard.ts`), at most STAR_MAX. The other direct tests go to CI.)
  const modWords = code.filter((p) => !isTest(p)).map(nameWords).filter((w) => w.length);
  const namedFor = (t) => modWords.some((w) => startsWords(nameWords(t), w));
  const changedTests = paths.filter((p) => UNIT_TEST.test(p)).sort();
  const starred = [...changedTests, ...[...direct].filter((t) => !changedTests.includes(t) && namedFor(t)).sort()];
  const unit = {
    local: starred.slice(0, STAR_MAX),
    starMore: starred.slice(STAR_MAX),
    direct: [...direct].filter((t) => !starred.includes(t)).sort(),
    ci: [...hop].sort(([x], [y]) => x.localeCompare(y)).map(([test, via]) => ({ test, via })),
    byPath: Object.fromEntries([...ut].map(([p, r]) => [p, { direct: [...r.direct].sort(), hop: r.hop.size }])),
  };

  // 3. Eric's rules.
  const rules = readEntries("docs/rules/eric.md", root);
  // (The tests that cover this change in particular: a long one-hop list, through settings.ts, says nothing about a rule.)
  const covering = new Set([...e2e.specs, ...direct, ...(unit.ci.length <= WIDE_TESTS * 2 ? unit.ci.map((x) => x.test) : [])]);
  const sections = new Set();
  for (const pg of pagesOut) if (pg.codeScore >= 2) for (const s of RULE_SECTIONS[pg.page] ?? []) sections.add(s);
  const sees = paths.some((p) => PLAYER_SEES.test(p));
  const reads = paths.some((p) => PLAYER_READS.test(p));
  if (sees) sections.add("Every screen");
  if (reads) sections.add("Writing");
  const rulesOut = [];
  for (const r of rules) {
    if (/Working habits/.test(r.section)) continue;
    const guards = (r.guards.length ? r.guards : r.tests).map((t) => testIn(t, covering)).filter(Boolean);
    const named = paths.filter((p) => r.toks.some((tok) => tokenScore(tok, p) >= 2));
    const why = [];
    if (guards.length) why.push(`its guard ${[...new Set(guards)].map((g) => `\`${g}\``).join(", ")} covers this change`);
    if (named.length) why.push(`it names ${named.map((p) => `\`${p}\``).join(", ")}`);
    if (!why.length && sections.has(r.section)) why.push(`its section, "${r.section}"`);
    if (why.length) rulesOut.push({ line: r.n, section: r.section, title: r.title, guards: r.guards.length ? r.guards : r.tests, guarded: [...new Set(guards)], why: why.join("; ") });
  }
  rulesOut.sort((a, b) => b.guarded.length - a.guarded.length || a.line - b.line);
  const guardEdits = paths.filter((p) => isTest(p) && rules.some((r) => (r.guards.length ? r.guards : r.tests).some((t) => p === t || p.endsWith("/" + t))));

  // 4. Lessons: those naming a path or its folder, then those about its area (by the area's words).
  const lessons = readEntries(".claude/LESSONS.md", root);
  const folders = new Set(paths.map((p) => p.slice(0, p.lastIndexOf("/"))).filter(Boolean));
  const areaWords = pagesOut.filter((pg) => pg.codeScore >= 2 && AREA_WORDS[pg.page]).map((pg) => [pg.page, AREA_WORDS[pg.page]]);
  const testing = paths.some((p) => p.startsWith("e2e/"));
  const lessonsOut = [];
  for (const l of lessons) {
    const named = paths.filter((p) => l.toks.some((tok) => tokenScore(tok, p) >= 2));
    const folder = !named.length && l.toks.some((tok) => tok.kind !== "file" && [...folders].some((f) => tokenScore(tok, f + "/x") >= 2));
    const area = areaWords.filter(([, re]) => re.test(l.head)).map(([page]) => page.replace(/^docs\/areas\/|\.md$/g, ""));
    const tests = testing && /^Tests\b/.test(l.section);
    let why = null;
    if (named.length) why = `names ${named.map((p) => `\`${p}\``).join(", ")}`;
    else if (folder) why = "names its folder";
    else if (area.length) why = `about ${area.join(", ")}`;
    else if (tests) why = "an e2e file is changing";
    if (why) lessonsOut.push({ line: l.n, section: l.section, title: l.title, why, strength: named.length || folder ? 3 : area.length ? 2 : 1 });
  }
  lessonsOut.sort((a, b) => b.strength - a.strength || a.line - b.line);

  // 2. Readers and siblings.
  const readers = readersOf(paths, files, { root, diffOf: mode === "diff" ? (p) => tryGit(["diff", "-U0", b, "--", p], root) : null, text: graph.text, resolve: graph.resolve });
  const siblings = siblingsOf(paths, files);

  // 6. Other branches.
  const others = branches ? otherBranches(paths, { root, now }) : null;

  // 7. The lane.
  const bossAreas = areaList.filter((a) => a.res.some((re) => re.source.includes("packages\\/chess\\/src\\/bosses") || re.source.includes("packages/chess/src/bosses"))).flatMap((a) => a.res);
  const lane = laneHint(paths, { root, bossAreas, diffOf });

  return { mode, base: b, paths, untracked, leftOut, unknown: paths.filter((p) => !known.includes(p)), pages: pagesOut, shared, byPath: Object.fromEntries(byPath), e2e, unit, rules: rulesOut, guardEdits, lessons: lessonsOut, branches: others, lane, readers, siblings };
}

// ---------------------------------------------------------------------------------------------------------------------
// The printout

export function format(m, { all = false } = {}) {
  const out = [];
  const cut = (list, show, max = CUT) => {
    const n = all ? list.length : Math.min(list.length, max);
    for (const x of list.slice(0, n)) out.push(show(x));
    if (list.length > n) out.push(`    … and ${list.length - n} more (--all lists them)`);
  };
  const what = m.mode === "diff" ? `changed since ${m.base.slice(0, 10)}` : "you plan to change";
  out.push(`Impact map: ${m.paths.length} file${m.paths.length === 1 ? "" : "s"} ${what}`);
  cut(m.paths, (p) => `  ${p}${m.unknown.includes(p) ? "  (new: not in the tree yet)" : (m.untracked ?? []).includes(p) ? "  (untracked)" : ""}`);
  if (m.leftOut?.length) out.push(`  (left out: untracked copies of main's files, and the map's own files not committed: ${clip(m.leftOut.join(", "), 200)})`);

  out.push("", "1. Area pages to read");
  if (!m.pages.length) out.push("  (none: no page names these paths)");
  // (Pages that name only the change's tests, docs or scripts, when others name its game code: one line, --all for more.)
  const main = all || !m.pages.some((pg) => pg.codeScore >= 2) ? m.pages : m.pages.filter((pg) => pg.codeScore >= 2);
  for (const pg of main) {
    out.push(`  ${pg.page}  ${clip(pg.title, 90)}`);
    const seen = new Set();
    cut(pg.paths, (x) => {
      const where = x.line ? `${pg.page}:${x.line.n}` : "";
      const key = where + x.how;
      if (seen.has(key) && m.paths.length > 1) return `    ${x.path}  (same line)`;
      seen.add(key);
      return `    ${x.path}  ${x.line ? `→ ${where}: ${clip(plain(x.line.text), 120)}` : x.how}`;
    }, 6);
  }
  const rest = m.pages.filter((pg) => !main.includes(pg));
  if (rest.length) out.push(`  Named only by its tests, docs or scripts: ${rest.map((pg) => `${pg.page.replace(/^docs\/areas\//, "")} (${pg.paths.length})`).join(", ")} (--all for the lines)`);
  for (const x of m.shared) out.push(`  ${x.path}: named on ${x.pages.length} pages (a shared file): read the page of the part you change${m.mode === "diff" ? " (above: the pages naming what your diff changes)" : ""}: ${x.pages.map((p) => p.replace(/^docs\/areas\//, "")).join(", ")}`);
  const noPage = m.paths.filter((p) => !m.byPath[p].length && !isDoc(p) && !m.shared.some((x) => x.path === p));
  if (noPage.length) out.push(`  No page names: ${noPage.join(", ")}`);

  out.push("", "2. Code to check that imports don't show");
  const r = m.readers;
  if (m.mode !== "diff") out.push("  readers: run --diff (or --since) once you've changed it: they're found from the names your diff changes");
  else if (!r.names.length) out.push("  readers: (no exported name or field changes)");
  else {
    out.push(`  readers of what the diff changes (${clip(r.names.map((n) => `\`${n}\``).join(", "), 200)}), outside the diff:`);
    if (!r.byFile.length) out.push("    (none)");
    cut(r.byFile, (x) => `    ${x.file}  (${clip(x.names.join(", "), 100)})`);
    if (r.common.length) out.push(`    too common to list: ${r.common.map((c) => `${c.name} (${c.count} files)`).join(", ")}`);
  }
  if (m.siblings.length) {
    out.push("  siblings by name (check these for the same logic):");
    cut(m.siblings, (x) => `    ${x.path} ↔ ${x.siblings.map((f) => (f.startsWith(x.path.slice(0, x.path.lastIndexOf("/") + 1)) ? f.slice(f.lastIndexOf("/") + 1) : f)).join(", ")}`);
  } else out.push("  siblings by name: none");

  out.push("", "3. Tests that cover it (★ run locally; CI runs the rest)");
  out.push(`  e2e on a pull request: ${m.e2e.full ? `EVERY spec (${m.e2e.full})` : `${m.e2e.specs.length} spec${m.e2e.specs.length === 1 ? "" : "s"} plus the smoke set`}`);
  for (const u of m.e2e.unplaced) out.push(`  ⚠ ${u.path} isn't in e2e/areas.json (a new file fails CI's unit job): ${u.fix}`);
  if (m.e2e.areas.length) out.push(`  e2e areas (e2e/areas.json): ${m.e2e.areas.map((a) => clip(a, 70)).join("; ")}`);
  cut(m.e2e.specs, (s) => `    ${m.e2e.local.includes(s) ? "★" : " "} ${s}`);
  out.push(`    smoke set (every pull request): ${m.e2e.smoke.join(", ")}`);
  if (m.e2e.specs.length) out.push("    (Run an area spec locally only for the checks you add or change: CLAUDE.md, \"Locally, run only the tests being written or changed\".)");
  for (const p of m.e2e.deferred) out.push(`    traced: ${p} exports too much to follow before it changes: CI runs the specs of whatever uses what your diff changes; run --diff once you've changed it`);
  const tracedWhy = m.e2e.why.filter((w) => /used by|nothing else uses|every spec: it/.test(w.runs));
  for (const w of tracedWhy) out.push(`    traced: ${w.path}: ${clip(w.runs, 220)}`);
  const more = m.unit.starMore.length;
  out.push(`  unit tests: ★ ${m.unit.local.length + more} (changed, or named for a changed module); CI runs ${m.unit.direct.length} more that import it and ${m.unit.ci.length} through one module${all ? "" : " (--all lists them)"}`);
  for (const t of m.unit.local) out.push(`    ★ ${t}`);
  if (more) out.push(`    ★ … and ${more} more (--all lists them)`);
  if (all) {
    for (const t of m.unit.starMore) out.push(`    ★ ${t}`);
    for (const t of m.unit.direct) out.push(`      ${t}  (imports it)`);
    for (const x of m.unit.ci) out.push(`      ${x.test}  (${x.via.startsWith("imports ") ? x.via : `via ${x.via}`})`);
  }
  const untested = Object.entries(m.unit.byPath).filter(([p, r]) => !r.direct.length && !r.hop && !isTest(p) && /^packages\/[^/]+\/src\//.test(p));
  if (untested.length) out.push(`  no unit test imports: ${untested.map(([p]) => p).join(", ")}`);

  out.push("", "4. Eric's standing rules that guard it (docs/rules/eric.md)");
  if (m.guardEdits.length) out.push(`  ⚠ ${m.guardEdits.join(", ")} guard${m.guardEdits.length === 1 ? "s" : ""} a standing rule: editing ${m.guardEdits.length === 1 ? "it" : "them"} needs Eric's OK first, and the PR lists every check changed or removed (old → new).`);
  if (!m.rules.length) out.push("  (none)");
  else out.push("  Editing a guard test needs Eric's OK. Breaking a rule needs Eric's OK.");
  const strong = m.rules.filter((r) => !r.why.startsWith("its section"));
  const bySection = m.rules.filter((r) => r.why.startsWith("its section"));
  cut(strong, (r) => `  - docs/rules/eric.md:${r.line} ${r.title}\n      why: ${r.why}`);
  for (const sec of [...new Set(bySection.map((r) => r.section))]) {
    const rs = bySection.filter((r) => r.section === sec);
    if (!all) {
      out.push(`  The area's section "${clip(sec, 60)}": docs/rules/eric.md:${rs.map((r) => r.line).join(", ")}`);
      continue;
    }
    out.push(`  In "${sec}" (the area's rules; read them):`);
    cut(rs, (r) => `    - docs/rules/eric.md:${r.line} ${clip(r.title, 110)}${r.guards.length ? `  [guard: ${r.guards.join(", ")}]` : ""}`);
  }

  out.push("", "5. Lessons that apply (.claude/LESSONS.md; read all of it before changing what a player sees)");
  if (!m.lessons.length) out.push("  (none names these paths)");
  // (Lessons naming a path or its folder, listed; those only about the area, by line.)
  const named = all ? m.lessons : m.lessons.filter((l) => l.strength === 3);
  cut(named, (l) => `  - .claude/LESSONS.md:${l.line} ${l.title}  (${l.why})`, 8);
  const about = m.lessons.filter((l) => !named.includes(l));
  if (about.length) out.push(`  About the area${about.some((l) => l.strength === 1) ? " or e2e tests" : ""} (${clip([...new Set(about.filter((l) => /^about /.test(l.why)).flatMap((l) => l.why.replace(/^about /, "").split(", ")))].join(", "), 80)}): .claude/LESSONS.md:${about.map((l) => l.line).join(", ")}`);
  const ruled = m.pages.filter((p) => p.rules?.items.length && p.codeScore >= 2);
  if (!all) {
    if (ruled.length) out.push(`  Rules for this area: ${ruled.map((pg) => `${pg.page}:${pg.rules.line} (${pg.rules.items.length})`).join(", ")}`);
  } else for (const pg of ruled) {
    out.push(`  ${pg.page}:${pg.rules.line} Rules for this area (${pg.rules.items.length}):`);
    cut(pg.rules.items, (it) => `    - ${pg.page}:${it.n} ${clip(it.text, 130)}`);
  }

  out.push("", `6. Other work touching the same files (origin/claude/*, last ${BRANCH_DAYS} days, not merged)`);
  if (!m.branches) out.push("  (skipped)");
  else {
    if (!m.branches.branches.length) out.push(`  none (${m.branches.recent} recent of ${m.branches.known} known branch${m.branches.known === 1 ? "" : "es"}${m.branches.known < 3 ? "; run with --fetch to update them" : ""})`);
    for (const x of m.branches.branches) out.push(`  ${x.branch} (updated ${x.updated} UTC${x.ahead > STALE_AHEAD ? `; ${x.ahead} commits not in main: maybe old history, look before you worry` : ""}): ${clip(x.shared.join(", "), 400)}`);
  }

  out.push("", "7. Lane hint (CLAUDE.md, \"Test lanes\"; the director decides)");
  out.push(`  ${m.lane.lane.toUpperCase()} lane${m.lane.path ? `: ${m.lane.path}: ${m.lane.reason}` : ""}`);
  const others = m.lane.all.filter((x) => x.lane === m.lane.lane && x.path !== m.lane.path);
  if (others.length) out.push(`  also ${m.lane.lane}: ${clip(others.map((x) => x.path).join(", "), 300)}`);
  if (m.lane.lane === "full") out.push("  Full lane: add the full-e2e label; independent review and delta re-reviews.");
  return out.join("\n");
}

function main(argv) {
  const flags = new Set(argv.filter((a) => a.startsWith("--")));
  const rest = argv.filter((a) => !a.startsWith("--"));
  const since = flags.has("--since");
  if (flags.has("--help") || (!rest.length && !flags.has("--diff") && !since)) {
    console.log("usage: node scripts/impact.mjs <paths...> | --diff [base] | --since [sha]   [--json] [--all] [--fetch | --no-fetch]");
    process.exit(rest.length || flags.has("--help") ? 0 : 1);
  }
  // (The remote branches, for "other work": fetched when asked, or when the last fetch is more than a day old.)
  if (!flags.has("--no-fetch") && (flags.has("--fetch") || branchesStale())) {
    try {
      fetchBranches();
    } catch {
      console.error("(git fetch failed; using the branches already known)");
    }
  }
  let m;
  if (flags.has("--diff") || since) {
    let base = rest[0] ?? null;
    if (since && !base) {
      base = lastPush();
      if (!base) {
        console.error("--since: this branch has no origin/<branch> yet (never pushed); give a commit: --since <sha>");
        process.exit(1);
      }
    }
    const { base: b, paths, untracked, leftOut } = diffPaths(base);
    if (!paths.length) {
      console.log(`Nothing changed since ${b.slice(0, 10)}.`);
      return;
    }
    m = impact(paths, { mode: "diff", base: b, untracked, leftOut });
  } else {
    const files = listFiles();
    m = impact(expandPaths(rest, files));
  }
  console.log(flags.has("--json") ? JSON.stringify(m, null, 2) : format(m, { all: flags.has("--all") }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));

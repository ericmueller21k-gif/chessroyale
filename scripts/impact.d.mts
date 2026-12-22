// Types for impact.mjs (packages/server/test/impact.test.ts imports it).
export interface PathToken {
  kind: "file" | "folder" | "glob";
  t: string;
  re?: RegExp;
}
export interface PageHit {
  page: string | null;
  title?: string;
  score: number;
  count: number;
  line: { n: number; text: string } | null;
  how: string;
  shared?: string[];
}
export interface Entry {
  n: number;
  section: string;
  title: string;
  head: string;
  text: string;
  tests: string[];
  guards: string[];
  toks: PathToken[];
}
export interface Lane {
  lane: "light" | "targeted" | "boss" | "full";
  path: string | null;
  reason: string;
  all: { path: string; lane: string; reason: string }[];
}
export interface ImpactMap {
  mode: "plan" | "diff";
  base: string;
  paths: string[];
  unknown: string[];
  pages: { page: string; title: string; score: number; codeScore: number; paths: { path: string; line: { n: number; text: string } | null; how: string }[]; rules: { line: number; items: { n: number; text: string }[] } | null }[];
  shared: { path: string; pages: string[] }[];
  byPath: Record<string, PageHit[]>;
  e2e: { full: string | null; specs: string[]; smoke: string[]; local: string[]; why: { path: string; runs: string }[]; deferred: string[]; areas: string[]; unplaced: { path: string; fix: string }[] };
  unit: { local: string[]; starMore: string[]; direct: string[]; ci: { test: string; via: string }[]; byPath: Record<string, { direct: string[]; hop: number }> };
  rules: { line: number; section: string; title: string; guards: string[]; guarded: string[]; why: string }[];
  guardEdits: string[];
  lessons: { line: number; section: string; title: string; why: string; strength: number }[];
  branches: { known: number; recent: number; branches: { branch: string; updated: string; ahead: number; shared: string[] }[] } | null;
  lane: Lane;
  untracked: string[];
  leftOut: string[];
  readers: Readers;
  siblings: { path: string; siblings: string[] }[];
}
export interface Readers {
  names: string[];
  byFile: { file: string; names: string[] }[];
  common: { name: string; count: number }[];
}
export declare const STAR_MAX: number;
export declare const READERS_MAX: number;
export declare const FIELD_READERS_MAX: number;
export declare const FETCH_AGE: number;
export declare const OWN_FILES: string[];
export declare function nameWords(p: string): string[];
export declare function siblingsOf(paths: string[], files: Set<string>): ImpactMap["siblings"];
export declare function changedNames(p: string, diff: string | null, text: string | null): string[];
export declare function readersOf(paths: string[], files: Set<string>, opts?: { root?: string; diffOf?: ((p: string) => string | null) | null; text?: (p: string) => string | null; resolve?: ((from: string, spec: string) => string | null) | null }): Readers;
export declare function lastPush(root?: string): string | null;
export declare function branchesStale(root?: string, now?: number, age?: number): boolean;
export declare function fetchBranches(root?: string): void;
export declare const BRANCH_DAYS: number;
export declare const STALE_AHEAD: number;
export declare const TRACE_PLAN_MAX: number;
export declare const WIDE_TESTS: number;
export declare const SHARED_PAGES: number;
export declare function listFiles(root?: string): Set<string>;
export declare function expandPaths(paths: string[], files: Set<string>, root?: string, cwd?: string): string[];
export declare function diffPaths(base?: string | null, root?: string): { base: string; paths: string[]; untracked: string[]; leftOut: string[] };
export declare function pathToken(raw: string): PathToken | null;
export declare function tokenScore(tok: PathToken, path: string, folderSize?: ((dir: string) => number) | null): number;
export declare function readPages(root?: string): { page: string; title: string; lines: { n: number; text: string; toks: PathToken[] }[]; rules: { line: number; items: { n: number; text: string }[] } | null }[];
export declare function pagesFor(path: string, pages: ReturnType<typeof readPages>, folderSize?: ((dir: string) => number) | null): PageHit[];
export declare function codeGraph(files: Set<string>, root?: string): { depsOf(p: string): Set<string>; namesOf(p: string): Set<string>; text(p: string): string | null; resolve(from: string, spec: string): string | null };
export declare function unitTestsFor(paths: string[], files: Set<string>, root?: string, graph?: ReturnType<typeof codeGraph>): Map<string, { direct: Set<string>; hop: Map<string, string> }>;
export declare function readEntries(file: string, root?: string): Entry[];
export declare function otherBranches(paths: string[], opts?: { root?: string; days?: number; now?: number }): NonNullable<ImpactMap["branches"]>;
export declare function laneHint(paths: string[], opts?: { root?: string; bossAreas?: RegExp[]; diffOf?: ((p: string) => string | null) | null }): Lane;
export declare function impact(paths: string[], opts?: { root?: string; mode?: "plan" | "diff"; base?: string | null; branches?: boolean; now?: number; untracked?: string[]; leftOut?: string[] }): ImpactMap;
export declare function format(m: ImpactMap, opts?: { all?: boolean }): string;
export declare const FALLBACK: [RegExp, string, string][];
export declare const RULE_SECTIONS: Record<string, string[]>;
export declare const AREA_WORDS: Record<string, RegExp>;
export declare const PLAYER_SEES: RegExp;
export declare const PLAYER_READS: RegExp;
export declare const FULL_LANE: [RegExp, string][];
export declare const BOSS_LANE: RegExp;
export declare const LIGHT_LANE: [RegExp, string][];

import { mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, relative } from "node:path";
import type { FullConfig, FullResult, Reporter, Suite, TestCase } from "@playwright/test/reporter";

/**
 * CI's record of one e2e shard (.github/workflows/e2e.yml), as JSON in the file E2E_SUMMARY_FILE names (nothing without
 * it): its label (E2E_SHARD_LABEL), result, counts and time; each failed and each flaky test (failed, then passed on
 * the retry): its `file:line`, project, title, the gist of its error and the line it failed on; and the test time by
 * file (seconds): `timings` summed over both projects and every attempt, and `projects` by project, each test's last
 * attempt only (a retry's stall isn't its usual time). The next runs' plans spread their shards by main's last green
 * run's `projects` (e2e/ci-select.mjs, `readTimings`). A shard with flaky tests also gets `<name>.flaky`, so
 * the workflow keeps its report. Written after every test ("interrupted" until the last), so a shard cut at its time limit leaves
 * what it knew (Dec 24: one with 14 failed tests left no record, and its run said "No test failed"). The `result` job renders every
 * shard's record on the run's page (e2e/ci-summary-merge.mjs).
 */
export default class CiSummary implements Reporter {
  private suite?: Suite;
  private began = Date.now();

  onBegin(_config: FullConfig, suite: Suite) {
    this.suite = suite;
  }

  onTestEnd() {
    this.write({ status: "interrupted", duration: Date.now() - this.began });
  }

  onEnd(result: FullResult) {
    this.write(result);
  }

  private write(result: Pick<FullResult, "status" | "duration">) {
    const out = process.env.E2E_SUMMARY_FILE;
    if (!out || !this.suite) return;
    const file = (t: TestCase) => relative(process.cwd(), t.location.file);
    // (The spec that ran it, whose shard it was: a test made in a file they share, languages-guard.ts, is at that file's line.)
    const spec = (t: TestCase) => {
      let s: Suite | undefined = t.parent;
      while (s && s.type !== "file") s = s.parent;
      return s?.location ? relative(process.cwd(), s.location.file) : file(t);
    };
    const tests = this.suite.allTests();
    const ran = tests.filter((t) => t.results.length > 0);
    const of = (outcome: ReturnType<TestCase["outcome"]>) => ran.filter((t) => t.outcome() === outcome);
    const entry = (t: TestCase) => {
      const error = t.results.find((r) => r.error)?.error;
      return {
        where: `${spec(t) === file(t) ? "" : `${spec(t)}, at `}${file(t)}:${t.location.line}`,
        project: t.parent.project()?.name ?? "",
        title: t.title,
        error: gist(error?.message ?? ""),
        at: error?.location ? `${basename(error.location.file)}:${error.location.line}` : "",
      };
    };
    // Test time per file, summed over both projects and every attempt.
    const timings: Record<string, number> = {};
    for (const t of ran) timings[spec(t)] = (timings[spec(t)] ?? 0) + t.results.reduce((ms, r) => ms + r.duration, 0) / 1000;
    for (const f in timings) timings[f] = Math.round(timings[f]!);
    const projects: Record<string, Record<string, number>> = {};
    for (const t of ran) {
      const p = (projects[spec(t)] ??= {});
      const project = t.parent.project()?.name ?? "";
      p[project] = (p[project] ?? 0) + t.results[t.results.length - 1]!.duration / 1000;
    }
    for (const f in projects) for (const p in projects[f]) projects[f]![p] = Math.round(projects[f]![p]!);
    const failed = of("unexpected").map(entry);
    const flaky = of("flaky").map(entry);
    const record = {
      label: process.env.E2E_SHARD_LABEL ?? "e2e",
      status: result.status,
      seconds: Math.round(result.duration / 1000),
      counts: { passed: of("expected").length, failed: failed.length, flaky: flaky.length, skipped: of("skipped").length, notRun: tests.length - ran.length },
      failed,
      flaky,
      timings,
      projects,
    };
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify(record, null, 1));
    if (flaky.length) writeFileSync(out.replace(/\.json$/, "") + ".flaky", "");
  }

  printsToStdio() {
    return false;
  }
}

/** An error's first line, plus its Expected, Received and Locator lines if it has them (colors stripped). */
function gist(message: string) {
  const lines = message.replace(/\u001b\[[0-9;]*m/g, "").split("\n").map((l) => l.trim()).filter(Boolean);
  const extra = ["Expected", "Received", "Locator"].map((k) => lines.find((l) => l.startsWith(k))).filter(Boolean);
  return [lines[0]?.replace(/^Error: /, "") ?? "", ...extra].join(" · ").slice(0, 300);
}

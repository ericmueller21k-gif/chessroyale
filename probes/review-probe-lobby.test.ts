import { describe, expect, it } from "vitest";
import { modeSettings } from "@chessroyale/core";
import { setup } from "./lobby-fixture.ts";

/**
 * REVIEW PROBES (review/fable-crowd, findings 4 and 5). Drop into packages/server/test/ and run:
 *   npx vitest run packages/server/test/review-probe-lobby.test.ts
 * Both FAIL on main at 1327cd4: that is the finding.
 */
describe("review probes: the lobby", () => {
  it("finding 4: two connected devices that never answer the score request must not hold the match in 'scoring' for good", () => {
    const L = setup({ ...modeSettings("crowd", { augments: false }) });
    // (Neither reports a speed, so the host scores: an app from before many judges, or one that never answers.)
    L.core.connect(undefined, "A", "computer");
    L.core.connect(undefined, "B", "computer");
    L.core.message("p1", { t: "start" });
    for (let i = 0; i < 60 && L.core.record.phase !== "play"; i++) L.advance(1000);
    expect(L.core.record.phase).toBe("play");
    for (let i = 0; i < 200 && L.core.record.phase === "play"; i++) L.advance(1000);
    expect(L.core.record.phase).toBe("scoring");
    // Ten minutes on, both still connected, neither answering: scoreTimeout (lobby.ts 3531) hands the request from one to the other
    // every 15 s and never reaches "nobody can score".
    const hosts = new Set<string | null>();
    for (let i = 0; i < 600; i++) {
      L.advance(1000);
      hosts.add(L.core.record.hostId);
    }
    console.log(`finding 4: after 10 minutes the phase is "${L.core.record.phase}"; the host went round ${[...hosts].join(", ")}`);
    expect(L.core.record.phase).not.toBe("scoring");
  });

  it("finding 5: a hello's `device` is the app's word and must not be stored as sent", () => {
    const L = setup({ ...modeSettings("crowd", { augments: false }) });
    const big = "x".repeat(1_500_000);
    L.core.connect(undefined, "A", big as unknown as "phone");
    const bytes = JSON.stringify(L.core.save()).length;
    console.log(`finding 5: the stored record is ${bytes} bytes after one hello`);
    expect(["phone", "computer"]).toContain(L.core.record.humans[0]!.device);
    expect(bytes).toBeLessThan(100_000);
  });
});

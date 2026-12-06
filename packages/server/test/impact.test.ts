// The impact map (scripts/impact.mjs, Dec 6): on real paths of the repo, what a helper is told before touching them.
import { describe, expect, it } from "vitest";
import { impact, laneHint, pathToken, readEntries, tokenScore } from "../../../scripts/impact.mjs";

describe("the impact map", () => {
  it("reads a page's paths: in full, by their ending, by folder and by glob", () => {
    const tok = (t: string) => pathToken(t)!;
    expect(pathToken("BATTLE_TOWER.apart")).toBeNull();
    expect(pathToken("npm run frames:boss")).toBeNull();
    expect(tokenScore(tok("packages/app/src/town/TowerShop.tsx"), "packages/app/src/town/TowerShop.tsx")).toBe(3);
    expect(tokenScore(tok("town/TowerShop.tsx"), "packages/app/src/town/TowerShop.tsx")).toBe(2);
    expect(tokenScore(tok("core/streak.ts"), "packages/core/src/streak.ts")).toBe(3);
    expect(tokenScore(tok("TowerBar.tsx"), "packages/app/src/TowerBar.tsx")).toBe(1);
    expect(tokenScore(tok("packages/app/src/crate-open/"), "packages/app/src/crate-open/timeline.ts")).toBe(2);
    expect(tokenScore(tok("characters/alfil*.ts"), "packages/app/src/characters/alfil-art.ts")).toBe(2);
    expect(tokenScore(tok("packages/app/src/"), "packages/app/src/town/Town.tsx")).toBe(0);
  });

  it("reads Eric's rules with their guard tests", () => {
    const rules = readEntries("docs/rules/eric.md");
    const hidden = rules.find((r) => r.title.startsWith("Nothing hidden, nothing shifts"));
    expect(hidden?.guards).toContain("e2e/shop.spec.ts");
  });

  it("the tower shop's card: battle-tower.md, the tower's e2e, a targeted change", { timeout: 60_000 }, () => {
    const m = impact(["packages/app/src/town/TowerShop.tsx"], { branches: false });
    expect(m.pages.map((p) => p.page)).toContain("docs/areas/battle-tower.md");
    expect(m.e2e.specs).toContain("e2e/battle-tower.spec.ts");
    expect(m.rules.some((r) => r.guarded.includes("e2e/shop.spec.ts"))).toBe(true);
    expect(m.lane.lane).toBe("targeted");
  });

  it("the day streak: its unit test to run here, and the full lane (rewards)", { timeout: 60_000 }, () => {
    const m = impact(["packages/core/src/streak.ts"], { branches: false });
    expect(m.pages.map((p) => p.page)).toContain("docs/areas/accounts.md");
    expect(m.unit.local).toContain("packages/core/test/streak.test.ts");
    expect(m.lane.lane).toBe("full");
    expect(m.lane.reason).toMatch(/money|rewards/);
  });

  it("lanes: a schema is full, a boss is boss, a doc is light", () => {
    expect(laneHint(["packages/server/src/ranked-schema.ts"]).reason).toMatch(/stored data/);
    expect(laneHint(["packages/server/src/ranked-schema.ts"]).lane).toBe("full");
    expect(laneHint(["packages/chess/src/protocol.ts"]).lane).toBe("full");
    expect(laneHint(["packages/chess/src/bosses/alfil.ts"]).lane).toBe("boss");
    expect(laneHint(["docs/areas/shop.md", "packages/app/src/tower.css"]).lane).toBe("light");
    expect(laneHint(["docs/areas/shop.md", "packages/app/src/town/Town.tsx"]).lane).toBe("targeted");
  });
});

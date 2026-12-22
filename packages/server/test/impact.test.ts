// The impact map (scripts/impact.mjs, Dec 6): on real paths of the repo, what a helper is told before touching them.
import { describe, expect, it } from "vitest";
import { STAR_MAX, changedNames, format, impact, laneHint, nameWords, pathToken, readEntries, readersOf, siblingsOf, tokenScore } from "../../../scripts/impact.mjs";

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
    // (★ only the tests named for it, at most STAR_MAX; the others that import it go to CI.)
    expect(m.unit.local.length).toBeLessThanOrEqual(STAR_MAX);
    expect(m.unit.local.every((t) => /streak/.test(t))).toBe(true);
    expect(m.lane.lane).toBe("full");
    expect(m.lane.reason).toMatch(/money|rewards/);
  });

  it("a new file e2e/areas.json doesn't place is named, with what to add (it fails CI: twice on Dec 22)", { timeout: 60_000 }, () => {
    const lost = "packages/app/src/some-new-file.ts";
    const m = impact([lost, "packages/app/src/town/TowerShop.tsx"], { branches: false });
    expect(m.e2e.unplaced.map((u) => u.path)).toEqual([lost]);
    expect(format(m)).toContain(`⚠ ${lost} isn't in e2e/areas.json`);
  });

  it("lanes: a schema is full, a boss is boss, a doc is light", () => {
    expect(laneHint(["packages/server/src/ranked-schema.ts"]).reason).toMatch(/stored data/);
    expect(laneHint(["packages/server/src/ranked-schema.ts"]).lane).toBe("full");
    expect(laneHint(["packages/chess/src/protocol.ts"]).lane).toBe("full");
    expect(laneHint(["packages/chess/src/bosses/alfil.ts"]).lane).toBe("boss");
    expect(laneHint(["docs/areas/shop.md", "packages/app/src/tower.css"]).lane).toBe("light");
    expect(laneHint(["docs/areas/shop.md", "packages/app/src/town/Town.tsx"]).lane).toBe("targeted");
  });

  it("siblings by name: the same folder's TowerItem ↔ TowerItemChip, the same two-word name in another package", () => {
    expect(nameWords("packages/app/src/components/TowerItemChip.tsx")).toEqual(["tower", "item", "chip"]);
    expect(nameWords("packages/app/test/tower-item.test.ts")).toEqual(["tower", "item"]);
    const files = new Set([
      "packages/app/src/components/TowerItem.tsx",
      "packages/app/src/components/TowerItemChip.tsx",
      "packages/app/src/components/TowerHearts.tsx",
      "packages/app/src/tower.ts",
      "packages/core/src/tower-shop.ts",
      "packages/server/src/tower-shop.ts",
      "packages/server/src/tower.ts",
    ]);
    const s = siblingsOf(["packages/app/src/components/TowerItemChip.tsx", "packages/core/src/tower-shop.ts", "packages/server/src/tower.ts"], files);
    expect(s).toEqual([
      { path: "packages/app/src/components/TowerItemChip.tsx", siblings: ["packages/app/src/components/TowerItem.tsx"] },
      { path: "packages/core/src/tower-shop.ts", siblings: ["packages/server/src/tower-shop.ts"] },
    ]);
  });

  it("readers: the exports and fields a diff changes, read outside the diff", () => {
    const text: Record<string, string> = {
      "packages/core/src/floor.ts": "export interface Floor {\n  item?: string;\n  boss: string;\n}\nexport function floorOf(n: number) {\n  return n;\n}\nexport const OTHER = 1;\n",
      "packages/server/src/guard.ts": 'import type { Floor } from "@chessroyale/core";\nexport const seen = (f: { item?: string }) => f.item;\n',
      "packages/server/src/party.ts": 'import { floorOf } from "../../core/src/floor.ts";\nfloorOf(1);\n',
      "packages/app/src/own.ts": "// floorOf in a comment\nconst floorOf = 2;\nexport const x = \"floorOf\";\n",
    };
    const diff = "@@ -2,0 +3 @@ export interface Floor {\n+  item?: string;\n@@ -5 +6 @@ export function floorOf(n: number) {\n-  return 0;\n+  return n;\n@@ -9 +10 @@\n+// a comment\n";
    expect(changedNames("packages/core/src/floor.ts", diff, text["packages/core/src/floor.ts"] ?? null)).toEqual(["Floor", "floorOf", "item"]);
    const r = readersOf(["packages/core/src/floor.ts"], new Set(Object.keys(text)), { diffOf: () => diff, text: (p) => text[p] ?? null });
    expect(r.byFile).toEqual([
      { file: "packages/server/src/guard.ts", names: ["Floor", "item"] },
      { file: "packages/server/src/party.ts", names: ["floorOf"] },
    ]);
  });
});

import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { BOSS_ROSTER, END_SCREEN as FX } from "@chessroyale/core";
import { bossKit, placeFacing } from "../src/characters/kits.ts";
import { overShots, resultFigures } from "../src/components/BossCharacter.tsx";
import { drawnBox } from "../src/screens/TowerBar.tsx";
import { frameKeys } from "../src/characters/sprite.ts";
const L = { w: 220, h: 104, lift: 14 };
it("measures", () => {
  const out: string[] = [];
  const mask = (name: string, over: "crowd" | "boss" | "draw", box: { w: number; h: number }, x: (w: number) => number, floor: number, end: boolean) => {
    const kit = bossKit(name)!, ch = kit.ch, idleName = kit.anims.idle ?? "idle";
    const d = drawnBox(name, ch, idleName), top = d.top + (kit.barOver ?? 0);
    const s = Math.min(FX.bossMaxScale, box.w / (d.right - d.left), box.h / (d.bottom - top));
    const w = (d.right - d.left) * s, x0 = x(w), mirror = placeFacing(kit, ch, "results").mirror;
    const px = new Set<number>();
    // What he holds at the end of it: its loop, or the last frame.
    const { anim, then } = overShots(kit, over);
    const last = ch.anims[then ?? idleName] ?? ch.anims[anim]!;
    const frames = end ? last.frames : [...ch.anims[anim]!.frames, ...last.frames];
    for (const f of frames) frameKeys(ch, { ...f, specks: [] }).forEach((row, j) => row.forEach((k, i) => {
      if (!k) return;
      const u = mirror ? d.right - 1 - i : i - d.left;
      const X0 = Math.round(x0 + u * s), X1 = Math.round(x0 + (u + 1) * s), Y0 = Math.round(floor + (d.bottom - 1 - j) * s), Y1 = Math.round(floor + (d.bottom - j) * s);
      for (let X = X0; X < Math.max(X1, X0 + 1); X++) for (let Y = Y0; Y < Math.max(Y1, Y0 + 1); Y++) px.add((Y + 500) * 4096 + X + 500);
    }));
    return px;
  };
  for (const over of ["crowd", "boss", "draw"] as const) for (const [at, slot, tag] of [[0.58, 0, "two"], [0.5, 0, "three-left"], [0.5, 1, "three-right"]] as const) {
    const him = mask("Bramble", over, FX.backBoss, (w) => (slot === 0 ? 0 : L.w - w), L.lift, true);
    const res: [string, number][] = [];
    for (const b of BOSS_ROSTER) { if (b.id === "bramble" || !bossKit(b.name)) continue;
      const m = mask(b.name, over, FX.frontBoss, (w) => at * L.w - w / 2, 0, true); let n = 0; for (const p of him) if (m.has(p)) n++;
      if (n) res.push([b.name, Math.round((100 * n) / him.size)]); }
    out.push(`${over} ${tag}: ${res.sort((a, b) => b[1] - a[1]).map((r) => r.join(" ")).join(", ") || "none"}`);
  }
  writeFileSync("/tmp/claude-0/s/301618547584/scratchpad/lineup.txt", out.join("\n"));
}, 100_000);

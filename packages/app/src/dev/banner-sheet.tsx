/**
 * Every power banner, still (dev only, not in the build): each boss's banners as its moment views draw them, at a board of `?w=` px,
 * beside the God King's cut-in. `?face=` swaps the title's face for a side-by-side (e.g. "FreeSans" stands in for an iPhone's
 * Helvetica Neue). The animations are frozen at `?t=` ms (default 900: in and slammed, before it leaves).
 */
import { render } from "preact";
import { useEffect } from "preact/hooks";
import { BOSS_ROSTER, type PowerEventKind } from "@chessroyale/core";
import { START_FEN } from "@chessroyale/chess";
import { PowerBanner, WARN, everyBossUi } from "../components/BossPowers.tsx";
import { KingCutIn } from "../components/GodKing.tsx";
import { FightBanner } from "../components/FightBanner.tsx";
import type { MomentProps } from "../components/PowerParts.tsx";
import type { BossView } from "../game.ts";
import "../board/pieces.css";
import "../styles.css";

const q = new URLSearchParams(location.search);
const W = Number(q.get("w") ?? 390);
const T = Number(q.get("t") ?? 900);
const only = q.get("boss");
const face = q.get("face");
if (face) {
  const s = document.createElement("style");
  s.textContent = `.fb-text { font-family: ${face} !important; }`;
  document.head.append(s);
}

type Row = { boss: BossView; kind: string; text: string; sub?: string; tone?: string };
const rows: Row[] = [];
const viewOf = (id: string, name: string): BossView =>
  ({ id, name, icon: "", crowdSide: "w", crowdMoves: 2, startMove: 1, board: { id: 0, fen: START_FEN, history: [], ply: 0, lastMove: null }, powers: { events: [], turn: 2 } }) as unknown as BossView;
const uis = [...everyBossUi()].map((ui) => [ui, BOSS_ROSTER.find((b) => b.id === ui.id)?.name ?? ui.id] as const);
for (const [ui, name] of uis) {
  if (only && ui.id !== only) continue;
  const boss = viewOf(ui.id, name);
  const moments = [...Object.entries(ui.moments), ...(ui.id === "bigboy" ? [["warn", WARN]] : [])] as [string, typeof WARN][];
  for (const [kind, m] of moments) {
    const seen = new Set<string>();
    for (let t = 0; t < 9000; t += 50) {
      const props = {
        boss,
        moment: { kind: kind as PowerEventKind, key: `k:${kind}`, at: 0, ms: 9000 },
        now: t,
        t,
        orientation: "white",
        side: "w",
        kit: null,
        banner: (text: string, sub?: string, tone?: string) => {
          const k = `${text}|${sub ?? ""}`;
          if (!seen.has(k)) seen.add(k), rows.push({ boss, kind, text, sub, tone });
          return null;
        },
        cast: () => null,
        anim: () => null,
      } as unknown as MomentProps;
      try {
        m.view(props);
      } catch {
        /* (a view that needs more of a real moment: skipped) */
      }
    }
  }
}

function Sheet() {
  useEffect(() => {
    // (Every animation frozen at T: the band in, the title slammed, before it leaves.)
    const freeze = () => document.getAnimations().forEach((a) => (a.pause(), (a.currentTime = T)));
    freeze();
    setTimeout(freeze, 300);
    setTimeout(() => ((window as unknown as { __ready: boolean }).__ready = true), 1200);
  }, []);
  const cell = (label: string, child: preact.ComponentChildren, key: string) => (
    <div key={key} style={{ display: "inline-block", margin: 6, verticalAlign: "top" }}>
      <div style={{ font: "600 13px system-ui", color: "#ddd", marginBottom: 3, width: W, overflow: "hidden", whiteSpace: "nowrap" }}>{label}</div>
      <div class="board-mock" style={{ position: "relative", width: W, height: W, overflow: "hidden", background: "repeating-conic-gradient(#b58863 0 25%, #f0d9b5 0 50%) 0 0 / " + W / 4 + "px " + W / 4 + "px" }}>
        {child}
      </div>
    </div>
  );
  return (
    <div style={{ background: "#16181d", padding: 8, width: "max-content" }}>
      {cell("God King: cut-in", <KingCutIn mode="move" side="w" san="Qxf7+" piece="q" ms={60000} />, "gk")}
      {cell("START!", <FightBanner text="START!" ms={60000} />, "start")}
      {cell("Hollow: lightsOut", <PowerBanner boss={viewOf("hollow", "Hollow")} side="w" text="LIGHTS OUT!" tone="dark" ms={60000} />, "lights")}
      {rows.map((r, i) => cell(`${r.boss.name}: ${r.kind}`, <PowerBanner boss={r.boss} side="w" text={r.text} sub={r.sub} tone={r.tone} ms={60000} />, String(i)))}
    </div>
  );
}
render(<Sheet />, document.getElementById("app")!);

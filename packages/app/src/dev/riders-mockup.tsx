import { render, type JSX } from "preact";
import { useEffect, useState } from "preact/hooks";
import "../board/pieces.css";
import "../styles.css";
import { BOSS_CRATES, CRATE_RIDES, FISCHER, frameClass, itemDef, liveStrip, mulberry32, tierInfo, type PresentTier } from "@chessroyale/core";
import { ItemArt } from "../components/Items.tsx";
import { CRATE_LOOKS, TileView, type Tile } from "../screens/Crates.tsx";
import { CrateStage, OpenLayer } from "../crate-open/CrateOpenStage.tsx";
import { STRIPS } from "../crate-open/timeline.ts";
import { teasePath, teaseRider, type Tease } from "../crate-open/tease.ts";

/**
 * Dev only (`/riders-mockup.html` on `npm run dev`; not in the build): the boss crates' random riders, Dec 5 mockup
 * (notes/briefs/boss-crate-riders-mockup.md). The game's own strip (CrateStage) and tiles (Crates.tsx TileView), a made-up roll.
 *
 * `view=tiles`: every crate rider's tile, the ride alone and with a pawn, in shadow (two shades) and filled.
 * `view=strip&tease=shoot|back|miss|land&rider=<id>&pawn=0|1`: a boss crate's opening: a tease onto the winner, or a landing on the rider.
 * `view=colors`: Pearl, Rainbow and the third color's candidates on a boss ride and a crate rider, as the locker shows them.
 * `capture=1`: no autoplay (the frames script seeks with `__seek`).
 */
const q = new URLSearchParams(location.search);
const view = q.get("view") ?? "strip";
const capture = q.get("capture") === "1";
const crate = BOSS_CRATES[0]!;

const finishOf = (color: string, seed = 7, color2 = "yellow") => ({ color, color2, blemish: 30, seed });

function Tiles() {
  const row = (label: string, pawn: boolean, mode: "" | "flat" | "open") => (
    <div style={{ display: "grid", gap: 4 }}>
      <span style={{ color: "#c7d2fe", font: "700 11px system-ui" }}>{label}</span>
      <div style={{ display: "flex", gap: 6 }}>
        {CRATE_RIDES.map((def, i) => (
          <span class={mode ? `tile-${mode}` : ""}>
            <TileView tile={{ kind: "rider", def, pawn, finish: finishOf(["red", "cobalt", "emerald", "yellow", "oceanic"][i]!, 7, "pearl") }} look="beta" />
          </span>
        ))}
      </div>
    </div>
  );
  // (The modes are the tile's classes, set after it draws: `flat` the plain black shape, `open` the filled ride.)
  useEffect(() => {
    for (const m of ["flat", "open"]) document.querySelectorAll(`.tile-${m} .spin-tile`).forEach((t) => t.classList.add(m));
  });
  return (
    <div style={{ padding: 12, display: "grid", gap: 12 }}>
      <h1 class="ff-title" style={{ margin: 0, fontSize: 20 }}>
        Rider tiles
      </h1>
      {row("A · The ride alone, shaded (its own lines show faintly)", false, "")}
      {row("B · The ride with a pawn on it, shaded", true, "")}
      {row("C · The ride alone, flat black with a rim", false, "flat")}
      {row("D · The ride with a pawn, flat black with a rim", true, "flat")}
      {row("What each one is, filled in (the landing)", true, "open")}
    </div>
  );
}

/** The boss crate's first strip, its decoys by the crate's odds (Transcendent three times as often, as the game's), seeded. */
function stripTiles(tease: Tease | "land", rider: string, pawn: boolean): Tile[] {
  const rng = mulberry32(11);
  const odds = liveStrip(crate).map((x) => (x.tier === FISCHER ? { ...x, weight: x.weight * 3 } : x));
  const sum = odds.reduce((s, x) => s + x.weight, 0);
  const pick = (): Tile => {
    let r = rng() * sum;
    for (const x of odds) if ((r -= x.weight) < 0) return x.tier === FISCHER ? { kind: "fischer" } : { kind: "present", tier: x.tier as PresentTier };
    return { kind: "present", tier: "common" };
  };
  const land = STRIPS.crate.land;
  const tiles = Array.from({ length: STRIPS.crate.tiles }, pick);
  const riderTile: Tile = { kind: "rider", def: rider, pawn, finish: finishOf("cobalt", 9) };
  if (tease === "land") tiles[land] = riderTile;
  else {
    tiles[land] = { kind: "present", tier: "uncommon" };
    tiles[teaseRider(tease, land)] = riderTile;
    // (Its other neighbor a Common, so the tease reads against plain boxes.)
    tiles[tease === "shoot" ? land + 1 : land - 1] = { kind: "present", tier: "common" };
  }
  return tiles;
}

function Strip() {
  const tease = (q.get("tease") ?? "shoot") as Tease | "land";
  const rider = q.get("rider") ?? "shopping-cart";
  const pawn = q.get("pawn") === "1";
  const [tiles] = useState(() => stripTiles(tease, rider, pawn));
  const [go, setGo] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGo(true), 400);
    return () => clearTimeout(t);
  }, []);
  const look = CRATE_LOOKS[crate.look];
  const land = tease === "land";
  const won = land ? { def: rider, finish: finishOf("cobalt", 9) } : { def: crate.items[3]!, finish: finishOf("emerald", 4) };
  const d = itemDef(won.def)!;
  const tier = d.tier as PresentTier;
  const body: JSX.Element = (
    <>
      <strong class="reveal-name">{d.name}</strong>
      <span class="reveal-finish">Cobalt · Purity 70.0%</span>
      <span class="reveal-desc">{d.description}</span>
      <div class="reveal-actions">
        <button type="button" class="ff-button small">▶ Wear</button>
        <button type="button" class="ff-button small">▶ Open another</button>
        <button type="button" class="ff-button small">▶ Done</button>
      </div>
    </>
  );
  const wide = innerWidth >= 1024;
  const layer = (
    <OpenLayer label={crate.name}>
      <div class="cox-head">
        <h2 class="ff-title">{crate.name}</h2>
        <p class="cox-status" />
      </div>
      <div class="cox-room">
        <div class="cox-stages">
          <CrateStage
            tiles={STRIPS.crate.tiles}
            land={STRIPS.crate.land}
            tile={(i) => <TileView tile={tiles[i]!} look={crate.look} />}
            ending={land ? "beam" : "box"}
            pull
            path={land ? undefined : teasePath(tease, STRIPS.crate.land)}
            tier={land ? "mythic" : tier}
            Box={look.Box}
            lid={look.lid}
            item={<ItemArt def={won.def} finish={won.finish} live />}
            cardClass={land ? "special" : ""}
            cardBody={body}
            go={go}
          />
        </div>
      </div>
    </OpenLayer>
  );
  // (On a computer, the game's frame round it, so the opening takes the middle column as in the game.)
  return wide ? (
    <div class="fd-root framed" style={{ minHeight: "100vh" }}>
      <div style={{ background: "#181a3a", height: "100vh" }} />
      <div style={{ background: "#1b1f45", height: "100vh" }}>{layer}</div>
      <div style={{ background: "#181a3a", height: "100vh" }} />
    </div>
  ) : (
    layer
  );
}

const COLORS = ["pearl", "rainbow", "gold-leaf", "aurora", "galaxy"];
const NAMES: Record<string, string> = { pearl: "Pearl", rainbow: "Rainbow", "gold-leaf": "Gold Leaf", aurora: "Aurora", galaxy: "Galaxy" };

function Colors() {
  const rides = (q.get("rides") ?? "balloon-pup,shopping-cart").split(",");
  const cell = (def: string, color: string) => {
    const d = itemDef(def)!;
    return (
      <div class="locker-cell">
        <button type="button" class={`locker-item${frameClass(d.tier)}`} style={{ "--tier": tierInfo(d.tier).color }}>
          <span class="locker-art">
            <ItemArt def={def} finish={{ color, color2: color, blemish: 30, seed: 5 }} />
          </span>
          <strong>{d.name}</strong>
          <span class="small">{NAMES[color]}</span>
          <span class="small muted">70.0%</span>
        </button>
      </div>
    );
  };
  return (
    <div style={{ padding: 12, display: "grid", gap: 10 }}>
      <h1 class="ff-title" style={{ margin: 0, fontSize: 20 }}>
        Boss ride colors
      </h1>
      <p style={{ margin: 0, color: "#c7d2fe", font: "12px system-ui" }}>Each row: {rides.map((r) => itemDef(r)!.name).join(" and ")}, as locker cells. Pearl exists; Rainbow is new; the third is one of the last three.</p>
      <div class="locker-grid" style={{ gridTemplateColumns: "repeat(3, minmax(96px, 1fr))" }}>
        {COLORS.flatMap((c) => [
          ...rides.map((r) => cell(r, c)),
          <div style={{ display: "grid", alignContent: "center", color: "#fff", font: "800 14px system-ui" }}>{NAMES[c]}</div>,
        ])}
      </div>
    </div>
  );
}

/** The colors big, as the item's preview card shows a ride (about 150 px), on a boss ride and a crate rider. */
function ColorsBig() {
  const rides = (q.get("rides") ?? "balloon-pup,shopping-cart").split(",");
  return (
    <div style={{ padding: 12, display: "grid", gap: 10, gridTemplateColumns: "1fr 1fr" }}>
      {COLORS.flatMap((c) =>
        rides.map((def) => (
          <div class="ff-window" style={{ display: "grid", justifyItems: "center", padding: 8, gap: 2 }}>
            <span style={{ width: 150, height: 150, display: "grid" }}>
              <ItemArt def={def} finish={{ color: c, color2: c, blemish: 30, seed: 5 }} />
            </span>
            <strong style={{ color: "#fff", font: "800 14px system-ui" }}>{NAMES[c]}</strong>
            <span style={{ color: "#c7d2fe", font: "12px system-ui" }}>{itemDef(def)!.name}</span>
          </div>
        )),
      )}
    </div>
  );
}

/** For the frames script: stop every running animation of the opening at `ms` from its start. */
(window as unknown as { __seek: (ms: number) => void }).__seek = (ms: number) => {
  for (const a of (globalThis as { __crateAnims?: Animation[] }).__crateAnims ?? []) {
    a.pause();
    a.currentTime = ms;
  }
};
void capture;

render(view === "tiles" ? <Tiles /> : view === "colors" ? <Colors /> : view === "colors-big" ? <ColorsBig /> : <Strip />, document.getElementById("app")!);

import { render } from "preact";
import { useState } from "preact/hooks";
import "../board/pieces.css";
import "../styles.css";
import { BOSS_CRATES, CLAUS_CRATE, CRATES, MYTHIC_CRATE, TIERS, bossCrateDef, crateDef, itemDef, type CrateRoll, type ItemInstance, type ItemTier } from "@chessroyale/core";
import type { Tease } from "../crate-open/tease.ts";
import { CrateOpening } from "../screens/Crates.tsx";
import { unlockAudio } from "../sound.ts";

/**
 * Dev only (`/crate-open-preview.html` on `npm run dev`; not in the build): the game's own crate opening (Crates.tsx `CrateOpening`,
 * crate-open/) with a fake roll, for watching it frame by frame (scripts/crate-open-frames.ts) and measuring its frame rate
 * (scripts/crate-open-perf.mjs). The roll here is made up; the game's is the server's.
 *
 * Query: `tier=`, `look=beta|winter|hunchess`, `fischer=0|1` (Legendary and Mythic come through Fischer Random in the game: on by
 * default for them), `delay=` (ms the fake server takes: 300), `capture=1` (opens at once, no controls), `bonus=<crate id>` (the
 * opening also gives that bonus crate, which opens after it: Dec 23; `bonusitem=<id>`, its item). A boss crate (Dec 5): `look=boss`; `rider=<id>` lands on its
 * rider tile with that crate rider; `look=mythic` (Dec 6) opens the Mythic Crate, always through Transcendent, and `look=claus` (Dec 17) the
 * Claus Crate, the same way (`rider=santas-sleigh` lands on Santa's Sleigh);`tease=shoot|back|miss` teases a box's landing that way (with `rider=`, the way its landing teases).
 */
const q = new URLSearchParams(location.search);
const capture = q.get("capture") === "1";

function fakeRoll(look: string, tier: ItemTier, fischer: boolean, delay: number) {
  const crate = look === "boss" ? BOSS_CRATES[0]! : look === "mythic" ? MYTHIC_CRATE : look === "claus" ? CLAUS_CRATE : (CRATES.find((c) => c.look === look) ?? CRATES[0]!);
  const def = q.get("rider") ?? crate.items.find((i) => itemDef(i)?.tier === tier) ?? crate.items[0]!;
  const item: ItemInstance = { id: "preview", def, color: "red", color2: "yellow", blemish: 9, seed: 7 };
  const roll: CrateRoll = { fischer, def, color: item.color, color2: item.color2 ?? undefined, blemish: item.blemish, seed: item.seed };
  const b = q.get("bonus");
  const second = b ? (crateDef(b) ?? bossCrateDef(b)) : undefined;
  // (Its item: `bonusitem=`, or its first Rare one.)
  const def2 = second && (q.get("bonusitem") ?? second.items.find((i) => itemDef(i)?.tier === "rare") ?? second.items[0]!);
  const item2: ItemInstance = { id: "preview2", def: def2 ?? def, color: "blue", blemish: 30, seed: 11 };
  const opened = second && { crate: second.id, item: item2, roll: { fischer: false, def: item2.def, color: item2.color, blemish: item2.blemish, seed: item2.seed } };
  return { crate, open: () => new Promise<{ roll: CrateRoll; item: ItemInstance }>((ok) => setTimeout(() => ok({ roll, item, ...(opened ? { opened } : {}) }), delay)) };
}

function Page() {
  const [tier, setTier] = useState<ItemTier>((q.get("tier") as ItemTier) ?? "legendary");
  const [look, setLook] = useState(q.get("look") ?? "beta");
  const [open, setOpen] = useState(capture ? 1 : 0);
  const big = tier === "legendary" || tier === "mythic";
  // (The Mythic Crate: every opening a Transcendent spin, as in the game.)
  const fischer = look === "mythic" || look === "claus" || (q.get("fischer") ? q.get("fischer") === "1" : big);
  const { crate, open: opener } = fakeRoll(look, tier, fischer, Number(q.get("delay") ?? 300));
  return (
    <div style={{ padding: 16, color: "#fff", font: "14px system-ui", display: "grid", gap: 8 }}>
      <h1 class="ff-title">Crate opening · preview</h1>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {TIERS.map((x) => (
          <button type="button" class="ff-button small" style={{ opacity: x.id === tier ? 1 : 0.55 }} onClick={() => setTier(x.id)}>
            {x.name}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {["beta", "winter", "hunchess", "boss", "mythic", "claus"].map((l) => (
          <button type="button" class="ff-button small" style={{ opacity: l === look ? 1 : 0.55 }} onClick={() => setLook(l)}>
            {l}
          </button>
        ))}
      </div>
      <button
        type="button"
        class="ff-button cox-play"
        onClick={() => {
          unlockAudio();
          setOpen((n) => n + 1);
        }}
      >
        ▶ Open
      </button>
      {open > 0 && <CrateOpening key={open} crate={crate} force={{}} opener={opener} tease={(q.get("tease") as Tease | null) ?? undefined} onClose={() => setOpen(0)} />}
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

render(<Page />, document.getElementById("app")!);

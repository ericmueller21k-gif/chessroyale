// The Crates tab redesign mockups (Eric, Dec 6): three options, A, B and C, each with crates to open and with none.
// The page is the app's own markup and stylesheet (styles.css: the shop's head and tabs, the crate rows as they are today, the tokens'
// art, the key and crate pictures); each option's new parts are in mock.css. Pick one with the address: ?v=A&s=full&theme=light.
import { render } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { BOSS_CRATES, CRATES, MYTHIC_CRATE, tokenBosses, type CrateDef } from "@chessroyale/core";
import "../../packages/app/src/board/pieces.css";
import "../../packages/app/src/styles.css";
import "./mock.css";
import { CRATE_LOOKS } from "../../packages/app/src/screens/Crates.tsx";
import { TokenArt } from "../../packages/app/src/components/TokenArt.tsx";
import { KeyArt } from "../../packages/app/src/components/Items.tsx";
import { Coin } from "../../packages/app/src/components/Coin.tsx";
import { BackButton } from "../../packages/app/src/components/FrontDoor.tsx";
import { CoinBoostCrateArt, CrateBonusArt } from "../../packages/app/src/components/BoostArt.tsx";
import { GamblingWarning } from "../../packages/app/src/components/GamblingWarning.tsx";
import { renderFrame } from "../../packages/app/src/characters/sprite.ts";
import { SHOP_BIGBOY_CRATE } from "../../packages/app/src/town/shops/bigboy-art.ts";

const q = new URLSearchParams(location.search);
const V = (q.get("v") ?? "A") as "A" | "B" | "C";
const FULL = q.get("s") !== "empty";
document.documentElement.dataset.theme = q.get("theme") ?? "light";

// Eric's screenshots (Dec 6): 61 coins; 173 keys with crates, 175 without; the coin boost off; the crate bonus 15 and 10 level-ups left.
const COINS = 61;
const KEYS = FULL ? 173 : 175;
const BONUS = FULL ? 15 : 10;
// His tokens, in the grid's order (the same in both, but the 13th: 13 with crates, 10 without).
const TOKENS = [7, 3, 8, 9, 0, 2, 6, 6, 2, 2, 0, 2, FULL ? 13 : 10, 6, 12, 6, 0, 0, 0];

/** Big Boy's own shop crate (the town shop's SHOP_BIGBOY_CRATE), its first idle frame, drawn crisp. */
function BigBoyShopCrate() {
  const cv = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const f = renderFrame(SHOP_BIGBOY_CRATE, SHOP_BIGBOY_CRATE.anims.idle!.frames[0]!);
    cv.current!.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(f.data), f.w, f.h), 0, 0);
  }, []);
  return <canvas ref={cv} class="mock-shop-crate" width={SHOP_BIGBOY_CRATE.w} height={SHOP_BIGBOY_CRATE.h} />;
}

/** A crate's row as it is today (Crates.tsx, SeriesCrateRow and BossCrateRow), unchanged. */
function Row({ c, n, bonus = 0, boss }: { c: CrateDef; n: number; bonus?: number; boss?: string }) {
  const { Crate } = CRATE_LOOKS[c.look];
  const [head, series] = c.name.split(" · ");
  return (
    <button type="button" class={`ff-window crate-row ${boss ? "boss-crate-row" : "series-crate-row"}`}>
      <span class="crate-row-art">
        {boss ? <BigBoyShopCrate /> : <Crate />}
        {boss && (
          <span class="crate-row-token">
            <TokenArt boss={boss} />
          </span>
        )}
      </span>
      <span class="crate-row-text">
        <strong>
          {head}
          {series && <span class="crate-series"> {series}</span>}
        </strong>
        <span class="crate-row-blurb">{c.blurb}</span>
        <span class="crate-row-held">{`You have ${n}${bonus ? ` (${bonus} bonus)` : ""}${boss ? "" : ` · ${c.items.length} items`}`}</span>
      </span>
      <span class="ff-cursor" aria-hidden="true">
        ▶
      </span>
    </button>
  );
}

function Ready() {
  const bigboy = BOSS_CRATES.find((c) => c.boss === "bigboy")!;
  return (
    <section class="crates-section mock-ready" aria-label="Ready to open">
      <h3 class="ff-title">Ready to open</h3>
      {FULL ? (
        <>
          <Row c={CRATES.find((c) => c.look === "beta")!} n={10} />
          <Row c={MYTHIC_CRATE} n={3} />
          <Row c={bigboy} n={1} bonus={1} boss="bigboy" />
        </>
      ) : (
        <p class="mock-none">Nothing to open right now.</p>
      )}
    </section>
  );
}

function Tokens() {
  const bosses = tokenBosses();
  return (
    <section class="token-stock mock-tokens" aria-label="Boss tokens">
      <h3 class="ff-title">Boss tokens</h3>
      <div class="token-grid">
        {bosses.map((b, i) => {
          const n = TOKENS[i] ?? 0;
          return (
            <span key={b.id} class={`token-cell${n ? "" : " none"}`}>
              <TokenArt boss={b.id} />
              <span class="token-count">{V === "C" ? n : `× ${n}`}</span>
            </span>
          );
        })}
      </div>
    </section>
  );
}

function More() {
  return (
    <section class="crates-section mock-more">
      <div class="boss-crates-head">
        <h3 class="ff-title">More crates</h3>
        <label class="show-unowned">
          <input type="checkbox" />
          Show unowned
        </label>
      </div>
    </section>
  );
}

/** The trimmed numbers: keys, the coin boost (off: greyed, shown) and the crate bonus. Each option draws them its own way (mock.css). */
function Stats() {
  return (
    <div class="mock-stats">
      <span class="mock-stat keys" title="Crate keys">
        <span class="mock-stat-art">
          <KeyArt />
        </span>
        <b>{KEYS}</b>
        <small>Keys</small>
      </span>
      <span class="mock-stat boost off" title="Coin boost">
        <span class="mock-stat-art">
          <CoinBoostCrateArt />
        </span>
        <b>Off</b>
        <small>Coin boost</small>
      </span>
      <span class="mock-stat bonus" title="Crate bonus">
        <span class="mock-stat-art">
          <CrateBonusArt />
        </span>
        <b>{BONUS}</b>
        <small>{V === "C" ? "level-ups" : "Bonus level-ups"}</small>
      </span>
    </div>
  );
}

function Page() {
  return (
    <div class={`screen shop mock mock-${V}`}>
      <div class="shop-head">
        <BackButton onClick={() => {}} />
        <button type="button" class="shop-coins shop-coins-buy">
          <Coin size={30} /> {COINS}
          <span class="shop-coins-plus" aria-hidden="true">
            +
          </span>
        </button>
      </div>
      <div class="area-tabs" role="tablist">
        {["Shop", "Crates", "Locker"].map((a) => (
          <button type="button" role="tab" key={a} class={a === "Crates" ? "on" : ""}>
            {a}
          </button>
        ))}
      </div>
      <div class="crates mock-room">
        <GamblingWarning />
        {V === "C" ? (
          <>
            <div class="mock-ready-head">
              <Stats />
            </div>
            <Ready />
            <Tokens />
            <More />
          </>
        ) : (
          <>
            <Stats />
            <Ready />
            <Tokens />
            <More />
          </>
        )}
      </div>
    </div>
  );
}

render(<Page />, document.getElementById("app")!);
// (build.mjs waits for this: every token drawn.)
const done = () => document.querySelectorAll(".token-art canvas, .token-plain").length >= tokenBosses().length + (FULL ? 1 : 0);
const wait = () => (done() ? void (document.body.dataset.ready = "1") : setTimeout(wait, 50));
wait();

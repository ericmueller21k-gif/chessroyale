import { FISCHER, RIDER, championOdds, championPool, coinsInCents, offerOdds, tierInfo, type PresentTier, type ShopOffer } from "@chessroyale/core";
import { CHROMAS } from "@chessroyale/core";
import { championsOwned, priceNow } from "../account.ts";
import { championRoll } from "../champion-shop/wear.ts";
import { Coin } from "./Coin.tsx";
import "./buy-odds.css";

/** MOCKUP ONLY (goes with the director's pick): which layout, and the dollars shown as if coins were on sale. */
export const mock = () => new URLSearchParams(location.search).get("mock") ?? "a";
const DOLLARS = true;

interface Row { name: string; color: string; color2?: string; chance: number }
const pc = (x: number) => `${Number((100 * x).toFixed(2))}%`;
const usd = (c: number) => `$${(c / 100).toFixed(2)}`;

export function BuyOdds({ of }: { of: ShopOffer | "champion" }) {
  let rows: Row[], facts: [string, string][], text: string[], cost: number, costName: string;
  if (of === "champion") {
    const roll = championRoll(), odds = championOdds(championsOwned(), roll), pool = championPool(championsOwned(), roll);
    const total = pool.reduce((s, p) => s + p.weight, 0), least = Math.min(...pool.map((p) => p.weight)) / total;
    const each = odds.champions.map((c) => c.chance).filter((c) => c > 0), lo = pc(Math.min(...each)), hi = pc(Math.max(...each));
    rows = odds.chromas.map((c) => { const k = CHROMAS.find((x) => x.id === c.id)!; return { name: c.name, color: k.hex, color2: k.hex2, chance: c.chance }; }).sort((a, b) => b.chance - a.chance);
    facts = [["Each champion", lo === hi ? lo : `${lo} to ${hi}`], ["Rarest champion and color", pc(least)]];
    text = [`Each champion has a ${lo === hi ? lo : `${lo} to ${hi}`} chance. The rarest champion and color together have a ${pc(least)} chance.`];
    cost = priceNow("champion"); costName = "Full cost";
  } else {
    const o = offerOdds(of);
    rows = o.tiers.map((t) => ({ name: t.tier === FISCHER ? "Transcendent" : t.tier === RIDER ? "Rider" : tierInfo(t.tier as PresentTier).name, color: t.tier === FISCHER ? "#fbbf24" : tierInfo(t.tier === RIDER ? "mythic" : (t.tier as PresentTier)).color, chance: t.chance }));
    const one = o.rarest.items === 1;
    facts = [[one ? "Rarest item" : "Rarest items", `${pc(o.rarest.chance)}${one ? "" : " each"}`]];
    text = [one ? `The rarest item has a ${pc(o.rarest.chance)} chance.` : `The rarest items have a ${pc(o.rarest.chance)} chance each.`];
    const key = of !== "boss" && of !== "bundle" && of !== "key";
    cost = priceNow(of) + (key ? priceNow("key") : 0); costName = key ? "Crate and its key" : "Full cost";
  }
  const c = coinsInCents(cost), dollars = DOLLARS ? `${usd(c.low)} to ${usd(c.high)}` : null;
  text.push(costName === "Full cost" ? `${cost} coins cost about ${dollars}.` : `With its key, it's ${cost} coins in all, about ${dollars}.`);
  const paint = (r: Row) => (r.color2 ? `linear-gradient(135deg, ${r.color} 50%, ${r.color2} 50%)` : r.color);
  if (mock() === "a")
    return (
      <div class={`buy-odds a${of === "champion" ? " champ" : ""}`}>
        <div class="bo-bar" aria-hidden="true">{rows.map((r) => <i key={r.name} style={{ flexGrow: r.chance * 100, background: paint(r) }} />)}</div>
        <ul>{rows.map((r) => <li key={r.name}><i style={{ background: paint(r) }} />{r.name}<b>{pc(r.chance)}</b></li>)}</ul>
        {text.map((t) => <p key={t}>{t}</p>)}
      </div>
    );
  return (
    <div class={`buy-odds b${of === "champion" ? " champ" : ""}`}>
      <ul>{rows.map((r) => <li key={r.name}><i style={{ background: paint(r) }} /><b>{pc(r.chance)}</b><span>{r.name}</span></li>)}</ul>
      <dl>
        {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        <div class="cost"><dt>{costName}</dt><dd><Coin size={13} /> {cost}{dollars && <small>{dollars}</small>}</dd></div>
      </dl>
    </div>
  );
}

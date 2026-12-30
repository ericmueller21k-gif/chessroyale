import { render } from "preact";
import { useEffect, useRef } from "preact/hooks";
import "../styles.css";
import "../tower.css";
import "./tower-shop-mock.css";
import { towerItem, sellPrice, type TowerItemId } from "@chessroyale/core";
import { TowerItemIcon } from "../components/TowerItemIcon.tsx";
import { TicketIcon } from "../components/Ticket.tsx";
import { SIDEKICK_TOWER_SHOPKEEPER } from "../characters/tower-shopkeeper.ts";
import { spriteCanvas } from "../characters/sprite-kit.ts";
const T = { common: "Common", uncommon: "Uncommon", rare: "Rare", "very-rare": "Very rare" } as const;
const tickets = 48;
const Seal = () => {
  const r = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const s = spriteCanvas(SIDEKICK_TOWER_SHOPKEEPER, "wave", 2), c = r.current!;
    c.width = s.width; c.height = s.height; c.getContext("2d")!.drawImage(s, 0, 0);
  }, []);
  return <canvas ref={r} />;
};
const items = ["crystal-ball", "dice-block", "queens-return"] as TowerItemId[];
const mine = ["extra-time", "extra-pawn", null] as (TowerItemId | null)[];
render(
  <div class="m">
    <div class="wall" /><div class="floor" />
    <div class="bar">
      <button class="back"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></button>
      <span class="sign">SHOP</span>
      <span class="purse"><TicketIcon w={24} />{tickets}</span>
    </div>
    <div class="keep"><p class="say">Everything here has been up the tower at least once. Most of it came back.</p><Seal /></div>
    <div class="counter"><div class="cases">
      {items.map((id) => { const d = towerItem(id); const poor = d.price > tickets; return (
        <div class="case" data-t={d.tier}>
          <span class="art"><TowerItemIcon id={id} glow={false} /></span>
          <span class="hd"><span class="nm">{d.name}</span><span class="tr">{T[d.tier]}</span></span>
          <p class="ln">{d.line}</p>
          <button class="buy" disabled={poor}><span class="b">Buy</span><TicketIcon w={22} />{d.price}</button>{<span class="no">{poor ? "Not enough tickets" : " "}</span>}
        </div>); })}
    </div></div>
    <div class="bag">
      <h3>Your items</h3>
      <div class="own">{mine.map((id) => <div class={`o${id ? "" : " e"}`}><span class="sq">{id && <TowerItemIcon id={id} glow={false} />}</span>
        <button class="sell">Sell <TicketIcon w={15} />{id ? sellPrice(towerItem(id)) : 0}</button></div>)}</div>
      <div class="side"><button class="ref"><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" /></svg>New items<span class="cnt">1/1</span></button></div>
      <p class="foot">New items come in after every floor.</p>
    </div>
  </div>, document.getElementById("app")!);

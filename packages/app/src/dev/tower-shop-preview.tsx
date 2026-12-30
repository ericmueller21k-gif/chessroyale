import { render } from "preact";
import "../board/pieces.css";
import "../styles.css";
import "../town/town.css";
import { TOWER_ITEM_IDS, shopItems, towerItem, type TowerItemId } from "@chessroyale/core";
import { TowerItemIcon } from "../components/TowerItemIcon.tsx";
import { TicketsEarned } from "../components/Ticket.tsx";
import "../tower.css";
import "../end-screen.css";
import { loadAllWords, loadLang, type Lang } from "../i18n/index.ts";
import { TowerShop } from "../town/TowerShop.tsx";
import { SIDEKICK_TOWER_SHOPKEEPER } from "../characters/tower-shopkeeper.ts";
import { SHOPS } from "../town/shops/shops.ts";
const TOWNS_SHOPS_TOWER_SAYS = SHOPS.tower?.aside?.says ?? [];

/**
 * Dev only: the seal's shop page alone (`/tower-shop-preview.html` on `npm run dev`), its server's answer faked. `?items=a,b,c` the
 * counter, `?held=a,b` your items, `?tickets=40`, `?tell=0` one of your items tapped, `?busy=1` mid-floor, `?paused=1`, `?lang=de`, `?top=56` the app's bar
 * above the room (its box is the window less that), `?refresh=free|used|none`, `?climbing=0` (no climb: the seal's line alone), `?start=100`
 * (this visit paid a climb's start tickets). `?icons=1`: every item's icon instead, in its case at a
 * phone's and a computer's size, and small as in a line (the top bar's chip, the God King's menu). `?stack=30`: a won
 * floor's tickets in the result's XP box (TicketsEarned) instead, `?tickets` your total after them.
 */
const q = new URLSearchParams(location.search);
await loadLang((q.get("lang") ?? "en") as Lang);
await loadAllWords();
const ids = (q.get("items") ?? "extra-time,crystal-ball,queens-return").split(
  ",",
) as TowerItemId[];
const held = (q.get("held") ?? "").split(",").filter(Boolean) as TowerItemId[];
const tickets = Number(q.get("tickets") ?? 40);
const state = {
  tickets,
  held: Object.fromEntries(
    held.map((h) => [h, held.filter((x) => x === h).length]),
  ),
  roll: 0,
  draw: 0,
  refresh: q.get("refresh") ?? "free",
  busy: !!q.get("busy"),
  ...(q.get("paused") ? { paused: true } : {}),
  more: true,
  climbing: q.get("climbing") !== "0",
  ...(q.get("start") ? { start: { earned: Number(q.get("start")), total: tickets } } : {}),
  items: shopItems(ids, { tickets, best: 99, held: held.length, heldOf: Object.fromEntries(held.map((h) => [h, held.filter((x) => x === h).length])), ...(q.get("busy") ? { climb: { busy: true, extra: 0 } } : {}) }),
};
const real = window.fetch;
window.fetch = (async (u: RequestInfo | URL, init?: RequestInit) =>
  String(u).includes("/api/tower/shop")
    ? new Response(JSON.stringify(state), {
        headers: { "content-type": "application/json" },
      })
    : real(u, init)) as typeof fetch;
const top = Number(q.get("top") ?? 0);
document.documentElement.dataset.theme = "dark";
const Sheet = () => (
  <div class="tws" style="display:grid;grid-template-columns:repeat(6, max-content);gap:14px;height:auto;padding:16px">
    {TOWER_ITEM_IDS.map((id) => (
      <figure key={id} style="margin:0;display:grid;justify-items:center;gap:4px;font:700 12px var(--face)">
        <div style="display:flex;align-items:end;gap:6px">
          {[62, 96].map((w) => (
            <span key={w} class="tws-case" data-item={id} data-tier={towerItem(id).tier} style={`display:grid;place-items:center;grid-template-columns:1fr;padding:0;width:${w + 24}px;height:${w + 24}px`}>
              <span class="tws-art" style={`width:${w}px;height:${w}px`}>
                <TowerItemIcon id={id} glow={false} />
              </span>
            </span>
          ))}
          <span style="width:15px;height:15px;display:inline-flex">
            <TowerItemIcon id={id} glow={false} />
          </span>
          <span style="width:24px;height:24px;display:inline-flex">
            <TowerItemIcon id={id} glow={false} />
          </span>
        </div>
        {towerItem(id).name}
        {towerItem(id).ready ? "" : " (not built yet)"}
      </figure>
    ))}
  </div>
);
if (q.get("icons")) render(<Sheet />, document.getElementById("app")!);
else if (q.get("stack"))
  render(
    <div class="screen" style="padding:40px 16px;color:#fff;font:14px Archivo,sans-serif">
      <div class="es-screen">
        <div class="es-earned">
          <span class="es-earned-label">XP EARNED</span>
          <span class="es-earned-num es-settled">+110</span>
          <span class="es-parts">Win +50</span>
          <TicketsEarned earned={Number(q.get("stack"))} total={tickets} />
        </div>
      </div>
    </div>,
    document.getElementById("app")!,
  );
else
  render(
  <div
    class="town-shop"
    style={`position:fixed;left:0;right:0;bottom:0;top:${top}px`}
  >
    <div class="town-card" role="dialog" aria-label="Shop">
      <TowerShop
        seal={SIDEKICK_TOWER_SHOPKEEPER}
        says={TOWNS_SHOPS_TOWER_SAYS}
        onClose={() => {}}
      />
    </div>
  </div>,
  document.getElementById("app")!,
);
// (One of your items tapped once the card's in.)
const tell = q.get("tell");
const go = (): void => {
  if (!document.querySelector(".tws[data-ready]")) return void setTimeout(go, 50);
  document.querySelectorAll<HTMLButtonElement>(".tws-own")[Number(tell)]?.click();
};
if (tell) go();

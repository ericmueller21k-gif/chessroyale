import { render } from "preact";
import "../board/pieces.css";
import "../styles.css";
import "../town/town.css";
import { TOWER_ITEM_IDS, towerItem, type TowerItemId } from "@chessroyale/core";
import { TowerItemIcon } from "../components/TowerItemIcon.tsx";
import { TicketsEarned } from "../components/Ticket.tsx";
import "../tower.css";
import "../end-screen.css";
import { TowerShop } from "../town/TowerShop.tsx";
import { SIDEKICK_TOWER_SHOPKEEPER } from "../characters/tower-shopkeeper.ts";
import { SHOPS } from "../town/shops/shops.ts";
const TOWNS_SHOPS_TOWER_SAYS = SHOPS.tower?.aside?.says ?? [];

/**
 * Dev only: the seal's shop page alone (`/tower-shop-preview.html` on `npm run dev`), its server's answer faked. `?items=a,b,c` the
 * counter, `?held=a,b` your items, `?tickets=40`, `?pick=1` the chosen slot (`?pick=h0`: your first item), `?top=56` the app's bar
 * above the room (its box is the window less that), `?refresh=free|used|none`, `?climbing=0` (no climb: the seal's line alone), `?start=100`
 * (this visit paid a climb's start tickets). `?icons=1`: every item's icon instead, in a shelf slot at a
 * phone's and a computer's size and at twice that, and small as in a line (the top bar's chip, the God King's menu). `?stack=30`: a won
 * floor's tickets in the result's XP box (TicketsEarned) instead, `?tickets` your total after them.
 */
const q = new URLSearchParams(location.search);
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
  busy: false,
  more: true,
  climbing: q.get("climbing") !== "0",
  ...(q.get("start") ? { start: { earned: Number(q.get("start")), total: tickets } } : {}),
  items: ids.map((id) => ({
    id,
    ...towerItem(id),
    state: towerItem(id).price > tickets ? "poor" : "buy",
  })),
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
  <div class="tws" style="display:block;max-width:none;height:auto;max-height:none;overflow:visible;padding:16px">
    <div style="display:grid;grid-template-columns:repeat(5, max-content);gap:18px 22px">
      {TOWER_ITEM_IDS.map((id) => (
        <figure key={id} style="margin:0;display:grid;justify-items:center;gap:6px;font:700 12px Archivo,sans-serif;color:#c9ccd6">
          <div style="display:flex;align-items:end;gap:8px">
            {[84, 108, 216].map((w) => (
              <span key={w} class="tws-art" style={`width:${w}px;height:${w}px`}>
                <TowerItemIcon id={id} />
              </span>
            ))}
            <span style="display:grid;gap:6px;justify-items:center">
              <span style="width:15px;height:15px;display:inline-flex">
                <TowerItemIcon id={id} glow={false} />
              </span>
              <span style="width:24px;height:24px;display:inline-flex">
                <TowerItemIcon id={id} glow={false} />
              </span>
            </span>
          </div>
          {towerItem(id).name}
          {towerItem(id).ready ? "" : " (not built yet)"}
        </figure>
      ))}
    </div>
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
// (A slot chosen once the card's in.)
const pick = q.get("pick") ?? "";
const go = (): void => {
  if (!document.querySelector(".tws[data-ready]"))
    return void setTimeout(go, 50);
  const el = pick.startsWith("h")
    ? document.querySelectorAll<HTMLButtonElement>(".tws-own")[
        Number(pick.slice(1))
      ]
    : document.querySelectorAll<HTMLButtonElement>(".tws-slot")[Number(pick)];
  el?.click();
};
if (pick) go();

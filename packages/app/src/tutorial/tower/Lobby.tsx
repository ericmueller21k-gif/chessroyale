/**
 * The tower's lobby for its tutorial: the real room (town/shops/ShopRoom.tsx) with your pawn in it, the clerk's desk and the seal's shop on
 * the real cards, answered from facts.ts. The clerk, the seal and your pawn are drawn on the room's canvas, so an empty box follows each
 * (`data-tut` `tower-clerk`, `tower-seal`, `tower-you`) for the kit's light and glow.
 */
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { riderReady, yourFigure, type YouFigure } from "../../town/you-figure.ts";
import { ShopRoom, loadRoom, type LoadedRoom, type RoomFx, type ShopCtl } from "../../town/shops/ShopRoom.tsx";
import { towerLobbyFx } from "../../town/shops/tower-scene.ts";
import type { RoomKit } from "../../town/shops/room-kit.ts";
import { TowerDesk } from "../../town/TowerDesk.tsx";
import { TowerShop } from "../../town/TowerShop.tsx";
import { TOWN_FEEL } from "../../town/feel.ts";
import type { TowerRun } from "../../tower.ts";
import type { TutorialContext } from "../types.ts";
import { FLOOR, PARTIES, deskState, shopStandIn } from "./facts.ts";
import "../../town/town.css";

type Keeper = "talk" | "aside";
/** The elevator's square (Town.tsx towerGo's). */
const ELEVATOR = { c: 4, r: 1 };
/** Where you stand as it opens: far enough in to be seen whole in a wide, low window (the door's square is under its edge). */
const START = { c: 5, r: 5 };

/** Where the pawn's foot is down its box (render.ts draws it so). */
const PAWN_FOOT = 40.25 / 45;

/** What the lobby draws, loaded before it shows. */
let loaded: { room: LoadedRoom; you: YouFigure; done: () => void } | null = null;
export async function loadLobby(): Promise<void> {
  const figure = yourFigure();
  const [room, you] = await Promise.all([loadRoom("tower"), figure.ready]);
  await riderReady(you);
  loaded = { room, you, done: figure.done };
}

/** The lobby as the steps drive it. */
export class LobbyDemo {
  readonly ctl: { current: ShopCtl | null } = { current: null };
  /** The climb on the clerk's desk: none, or the one between floors. */
  run: TowerRun | null = null;
  readonly shop = shopStandIn();
  /** Your own pawn stands in the room (the opening's has come down into its place). */
  here = false;
  /** You're on your way into the elevator: its own card stays shut. */
  up = false;
  private shown!: () => void;
  private room = new Promise<void>((ok) => (this.shown = ok));
  private readonly cards = new Set<Keeper>();
  private waits: { who: Keeper; on: boolean; done: () => void }[] = [];

  constructor(private readonly ctx: TutorialContext) {}

  /** The room is drawn. */
  ready(): Promise<void> {
    return this.room;
  }
  roomReady(): void {
    this.shown();
  }
  /** The room is taken down (a floor shows): it's drawn afresh next time. */
  gone(): void {
    this.room = new Promise((ok) => (this.shown = ok));
    this.up = false;
  }
  /** A keeper's card shows, or has gone. */
  card(who: Keeper, on: boolean): void {
    if (on) this.cards.add(who);
    else this.cards.delete(who);
    this.waits = this.waits.filter((w) => w.who !== who || w.on !== on || void w.done());
  }
  /** His page covers the room. */
  get covered(): boolean {
    return this.cards.has("aside");
  }
  private until(who: Keeper, on: boolean): Promise<void> {
    return this.cards.has(who) === on ? Promise.resolve() : new Promise((done) => this.waits.push({ who, on, done }));
  }
  /** You walk over to a keeper; done once his card shows. */
  async callOn(who: Keeper): Promise<void> {
    this.up = false;
    if (!this.cards.has(who)) this.ctl.current?.callOn?.(who);
    await this.until(who, true);
  }
  /** Any card closed. */
  async close(): Promise<void> {
    this.ctl.current?.close?.();
    await Promise.all([this.until("talk", false), this.until("aside", false)]);
  }
  /** From the desk into the elevator. */
  async goUp(): Promise<void> {
    await this.close();
    this.up = true;
    const steps = this.ctl.current?.walkTo?.(ELEVATOR) ?? 0;
    await this.ctx.wait(Math.max(0, steps) * TOWN_FEEL.youStepMs + 150);
  }
}

/** Tells the demo when what it wraps comes up and goes. */
function Shown({ demo, who, children }: { demo: LobbyDemo; who: Keeper; children: ComponentChildren }) {
  useEffect(() => {
    demo.card(who, true);
    return () => demo.card(who, false);
  }, []);
  return <>{children}</>;
}

/** Puts a box over what the room last drew there. */
function put(el: HTMLElement | null, x: number, y: number, w: number, h: number): void {
  if (el) el.style.cssText = `position:absolute;left:0;top:0;pointer-events:none;transform:translate(${Math.round(x)}px,${Math.round(y)}px);width:${Math.round(w)}px;height:${Math.round(h)}px`;
}
const over = (el: HTMLElement | null, b: RoomKit["kidBox"]) => b.on && put(el, b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);

export function LobbyView({ demo, name }: { demo: LobbyDemo; name: string }) {
  const clerk = useRef<HTMLSpanElement>(null);
  const seal = useRef<HTMLSpanElement>(null);
  const you = useRef<HTMLSpanElement>(null);
  const [fx] = useState(() => (R: RoomKit): RoomFx => ({
    ...towerLobbyFx(() => (demo.run ? FLOOR : 0))(R),
    // (The kit stops the town's frames under it; this room's go on while it's seen, and nothing but the steps walks you.)
    hold: () => !demo.covered,
    noCards: () => demo.up,
    hideYou: () => !demo.here,
    step: () => {
      over(clerk.current, R.kidBox);
      over(seal.current, R.asideBox);
      if (demo.here || !R.P(START.c, START.r)) return;
      const s = TOWN_FEEL.youSquares * R.pt.k;
      put(you.current, R.pt.x - s / 2, R.pt.y - s * PAWN_FOOT, s, s);
    },
  }));
  useEffect(() => () => demo.gone(), []);
  const l = loaded!;
  return (
    <div class="town-screen">
      <div class="town-box town-inside">
        <ShopRoom
          room={l.room}
          youArt={() => l.you.art}
          youRider={() => l.you.rider}
          youName={() => name}
          onZoom={() => {}}
          onOut={() => {}}
          onReady={() => (demo.ctl.current?.sideOn?.(), demo.roomReady())}
          ctl={demo.ctl}
          at={START}
          fx={fx}
          talkCard={
            <Shown demo={demo} who="talk">
              <TowerDesk onGo={() => {}} onBest={() => {}} standIn={{ state: deskState(demo.run), parties: demo.run ? [] : PARTIES }} />
            </Shown>
          }
          asideCard={(close) => (
            <Shown demo={demo} who="aside">
              <TowerShop seal={l.room.art.aside ?? null} says={l.room.def.aside?.says ?? []} onClose={close} api={demo.shop} />
            </Shown>
          )}
        />
        <span ref={clerk} data-tut="tower-clerk" />
        <span ref={seal} data-tut="tower-seal" />
        <span ref={you} data-tut="tower-you" />
      </div>
    </div>
  );
}

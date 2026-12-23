/**
 * The tower's lobby for its tutorial: the real room (town/shops/ShopRoom.tsx) with your pawn in it, the clerk's desk and the seal's shop on
 * the real cards, answered from facts.ts. The clerk and the seal are drawn on the room's canvas, so a clear button follows each (`data-tut`
 * `tower-clerk`, `tower-seal`): the light goes on it, and a tap on it walks you over as a tap on him does.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { yourFigure, type YouFigure } from "../../town/you-figure.ts";
import { ShopRoom, loadRoom, type LoadedRoom, type RoomFx, type ShopCtl } from "../../town/shops/ShopRoom.tsx";
import { towerLobbyFx } from "../../town/shops/tower-scene.ts";
import type { RoomKit } from "../../town/shops/room-kit.ts";
import { TowerDesk } from "../../town/TowerDesk.tsx";
import { TowerShop } from "../../town/TowerShop.tsx";
import { TOWN_FEEL } from "../../town/feel.ts";
import { playerName } from "../../account.ts";
import type { TowerRun } from "../../tower.ts";
import { FLOOR, PARTIES, deskState, shopStandIn } from "./facts.ts";
import "../../town/town.css";

type Keeper = "talk" | "aside";
/** The elevator's square (Town.tsx towerGo's). */
const ELEVATOR = { c: 4, r: 1 };
/** Where you stand as it opens: far enough in to be seen whole in a wide, low window (the door's square is under its edge). */
const START = { c: 5, r: 5 };

/** The lobby as the steps drive it. */
export class LobbyDemo {
  readonly ctl: { current: ShopCtl | null } = { current: null };
  /** The climb on the clerk's desk: none, or the one between floors. */
  run: TowerRun | null = null;
  readonly shop = shopStandIn();
  private shown!: () => void;
  /** The room is drawn, your pawn in it. */
  readonly ready = new Promise<void>((ok) => (this.shown = ok));
  private up = new Set<Keeper>();
  /** The view's: a card shows (`up`), so the keepers' buttons go from over it. */
  onCards: (up: boolean) => void = () => {};
  private waits: { who: Keeper; on: boolean; done: () => void }[] = [];

  roomReady(): void {
    this.shown();
  }
  /** A keeper's card shows, or has gone. */
  card(who: Keeper, on: boolean): void {
    if (on) this.up.add(who);
    else this.up.delete(who);
    this.onCards(this.up.size > 0);
    this.waits = this.waits.filter((w) => w.who !== who || w.on !== on || void w.done());
  }
  private until(who: Keeper, on: boolean): Promise<void> {
    return this.up.has(who) === on ? Promise.resolve() : new Promise((done) => this.waits.push({ who, on, done }));
  }
  /** You walk over to a keeper; done once his card shows. */
  async callOn(who: Keeper): Promise<void> {
    if (!this.up.has(who)) this.ctl.current?.callOn?.(who);
    await this.until(who, true);
  }
  /** Any card closed. */
  async close(): Promise<void> {
    this.ctl.current?.close?.();
    await Promise.all([this.until("talk", false), this.until("aside", false)]);
  }
  /** From the desk into the elevator. */
  async goUp(): Promise<void> {
    const steps = this.ctl.current?.walkTo?.(ELEVATOR) ?? 0;
    await new Promise((r) => setTimeout(r, Math.max(0, steps) * TOWN_FEEL.youStepMs + 150));
  }
}

/** Tells the demo when what it wraps comes up and goes. */
function Shown({ demo, who, children }: { demo: LobbyDemo; who: Keeper; children: preact.ComponentChildren }) {
  useEffect(() => {
    demo.card(who, true);
    return () => demo.card(who, false);
  }, []);
  return <>{children}</>;
}

/** Puts a button over a keeper as he was last drawn. */
function follow(el: HTMLElement | null, b: RoomKit["kidBox"]): void {
  if (!el) return;
  el.style.visibility = b.on ? "" : "hidden";
  el.style.transform = `translate(${Math.round(b.x0)}px, ${Math.round(b.y0)}px)`;
  el.style.width = `${Math.round(b.x1 - b.x0)}px`;
  el.style.height = `${Math.round(b.y1 - b.y0)}px`;
}

export function LobbyView({ demo }: { demo: LobbyDemo }) {
  const [loaded, setLoaded] = useState<{ room: LoadedRoom; you: YouFigure } | null>(null);
  const [cards, setCards] = useState(false);
  demo.onCards = setCards;
  const clerk = useRef<HTMLButtonElement>(null);
  const seal = useRef<HTMLButtonElement>(null);
  const [fx] = useState(() => (R: RoomKit): RoomFx => ({ ...towerLobbyFx(() => (demo.run ? FLOOR : 0))(R), step: () => (follow(clerk.current, R.kidBox), follow(seal.current, R.asideBox)) }));
  useEffect(() => {
    let on = true;
    const figure = yourFigure();
    void Promise.all([loadRoom("tower"), figure.ready]).then(([room, you]) => on && setLoaded({ room, you }));
    return () => {
      on = false;
      figure.done();
    };
  }, []);
  return (
    <div class="town-screen">
      <div class="town-box town-inside">
        {loaded && (
          <ShopRoom
            room={loaded.room}
            youArt={() => loaded.you.art}
            youRider={() => loaded.you.rider}
            youName={playerName}
            onZoom={() => {}}
            onOut={() => {}}
            onReady={() => demo.roomReady()}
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
                <TowerShop seal={loaded.room.art.aside ?? null} says={loaded.room.def.aside?.says ?? []} onClose={close} api={demo.shop} />
              </Shown>
            )}
          />
        )}
        {/* (Clear, over the canvas; the lit one is the light's to show.) */}
        <div class="tut-keepers" hidden={cards}>
          <button type="button" ref={clerk} class="tut-keeper" data-tut="tower-clerk" aria-label="The clerk" onClick={() => void demo.callOn("talk")} />
          <button type="button" ref={seal} class="tut-keeper" data-tut="tower-seal" aria-label="The seal's shop" onClick={() => void demo.callOn("aside")} />
        </div>
      </div>
    </div>
  );
}

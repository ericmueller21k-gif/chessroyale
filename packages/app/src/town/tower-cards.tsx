/**
 * The Battle Tower's rooms' own cards (shops.ts names them, `ShopDef.cards`; loaded with the room: shops/extras.ts). The lobby: the
 * clerk's desk (TowerDesk.tsx), the seal's shop (TowerShop.tsx) and the elevator's Go up. The floor room: the elevator up to the next
 * floor once this one's won (shut otherwise: greyed, why under it), the way down to the lobby, and the run's lives in its corner,
 * with who a party's floor waits for over them.
 */
import { useEffect, useState } from "preact/hooks";
import { livesOf } from "../tower.ts";
import { towerParty } from "../tower-party.ts";
import { TowerHearts } from "../components/TowerHearts.tsx";
import { TowerDesk, TowerPartyUp } from "./TowerDesk.tsx";
import { TowerShop } from "./TowerShop.tsx";
import { BYE_WAIT, TOWER_FLOOR_FEEL, upWords } from "./shops/tower-floor.ts";
import type { RoomCards } from "./shops/extras.ts";
import { Fit } from "../components/Fit.tsx";
import { t } from "../i18n/index.ts";

export const TOWER_LOBBY_CARDS: RoomCards = {
  talk: (h) => <TowerDesk onGo={h.tower.go} onBest={h.tower.setBest} onOpen={h.tower.clerkDone} />,
  // (The seal's shop across the lobby, Dec 5: a page over the room, his lines in its bubble.)
  aside: (_h, room, close) => <TowerShop seal={room.art.aside ?? null} says={room.def.aside?.says ?? []} inParty={!!towerParty()} onClose={close} />,
  pass: (h, to) =>
    to === "top" ? (
      <button type="button" class="town-btn primary" onClick={() => h.pass("top")}>
        <Fit k="tower.goUp" />
      </button>
    ) : null,
};

export const TOWER_FLOOR_CARDS: RoomCards = {
  pass: (h, to) => {
    const byeOn = h.tower.byeOn();
    if (to === "front")
      return (
        <>
          <button type="button" class="town-btn primary" disabled={byeOn} onClick={() => h.pass("front")}>
            <Fit k="tower.goDown" />
          </button>
          {byeOn && <p class="town-card-text">{t(BYE_WAIT)}</p>}
        </>
      );
    const s = h.tower.floor();
    // (In a party: its START is the way up, the leader's once everyone's READY: Nov 20.)
    if (towerParty() && s?.mode === "won") return <TowerPartyUp />;
    const w = upWords(s?.mode ?? "out", s?.floor ?? 1);
    // (His farewell under way: the way up waits too, greyed, why under it.)
    const note = byeOn && w.on ? t(BYE_WAIT) : w.note;
    return (
      <>
        <button type="button" class="town-btn primary" disabled={!w.on || byeOn} onClick={() => h.pass("top")}>
          {w.word}
        </button>
        {note && <p class="town-card-text">{note}</p>}
      </>
    );
  },
  // (The run's lives in the room's corner, always: Nov 20, two hearts, a spent one greyed.)
  over: (h) => {
    const s = h.tower.floor();
    const waiting = h.tower.waiting();
    return s ? (
      <>
        <p class="tw-room-lives" data-tower-lives={livesOf(s.lives)}>
          <span class="hb-count-label">{t("tower.lives")}</span>
          <TowerHearts lives={livesOf(s.lives)} />
        </p>
        {waiting && <RoomWait names={waiting} />}
      </>
    ) : null;
  },
};

/** Who your party's floor waits for (Dec 24), over the lives, once the wait has lasted a moment. Over the room: nothing moves for it. */
function RoomWait({ names }: { names: readonly string[] }) {
  const [due, setDue] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setDue(true), TOWER_FLOOR_FEEL.waitWordsMs);
    return () => clearTimeout(timer);
  }, []);
  return (
    <p class="tw-room-wait" role="status">
      {due && names.length > 0 && <span>{t("tower.waitingFor", { names: names.join(", ") })}</span>}
    </p>
  );
}

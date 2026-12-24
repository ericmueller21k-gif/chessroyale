/**
 * The Battle Tower's rooms' own cards (shops.ts names them, `ShopDef.cards`; loaded with the room: shops/extras.ts). The lobby: the
 * clerk's desk (TowerDesk.tsx), the seal's shop (TowerShop.tsx) and the elevator's Go up. The floor room: the elevator up to the next
 * floor once this one's won (shut otherwise: greyed, why under it), the way down to the lobby, and the run's lives in its corner.
 */
import { livesOf } from "../tower.ts";
import { towerParty } from "../tower-party.ts";
import { TowerHearts } from "../components/TowerHearts.tsx";
import { TowerDesk, TowerPartyUp } from "./TowerDesk.tsx";
import { TowerShop } from "./TowerShop.tsx";
import { BYE_WAIT, upWords } from "./shops/tower-floor.ts";
import type { RoomCards } from "./shops/extras.ts";

export const TOWER_LOBBY_CARDS: RoomCards = {
  talk: (h) => <TowerDesk onGo={h.tower.go} onBest={h.tower.setBest} onOpen={h.tower.clerkDone} />,
  // (The seal's shop across the lobby, Dec 5: a page over the room, his lines in its bubble.)
  aside: (_h, room, close) => <TowerShop seal={room.art.aside ?? null} says={room.def.aside?.says ?? []} inParty={!!towerParty()} onClose={close} />,
  pass: (h, to) =>
    to === "top" ? (
      <button type="button" class="town-btn primary" onClick={() => h.pass("top")}>
        Go up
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
            Down to the lobby
          </button>
          {byeOn && <p class="town-card-text">{BYE_WAIT}</p>}
        </>
      );
    const s = h.tower.floor();
    // (In a party: its START is the way up, the leader's once everyone's READY: Nov 20.)
    if (towerParty() && s?.mode === "won") return <TowerPartyUp />;
    const w = upWords(s?.mode ?? "out", s?.floor ?? 1);
    // (His farewell under way: the way up waits too, greyed, why under it.)
    const note = byeOn && w.on ? BYE_WAIT : w.note;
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
    return s ? (
      <p class="tw-room-lives" data-tower-lives={livesOf(s.lives)}>
        <span class="hb-count-label">Lives</span>
        <TowerHearts lives={livesOf(s.lives)} />
      </p>
    ) : null;
  },
};

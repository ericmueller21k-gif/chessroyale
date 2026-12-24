import { useLayoutEffect, useRef } from "preact/hooks";
import { OnTop } from "../back-steps.ts";
import { Fit } from "../components/Fit.tsx";
import { t, type Key } from "../i18n/index.ts";

/**
 * "Leave Chess Town?" (Eric: "a little pop-up that just says you are about to leave Chess Town, click yes and no … you should
 * always have a confirm if you're going back out to a different menu or you're trying to exit"). The app's sheet (`fd-sheet`,
 * as AwayNote's and the town's gate), over the town wherever you are in it. Stay (focused, so Enter or a stray tap never
 * leaves; Escape and a tap outside too) changes nothing; Leave goes where you asked (App.tsx, askTownLeave).
 * What asks, on the street and inside any building (Eric, Nov 13): the computer's side menu, the town's back button, the phone's back
 * gesture, a guest's chat sign-up, an invite's Join, a profile's Challenge. Not what happens inside the town: going in and out of its
 * rooms, a boss's challenge, the claw machine, its settings, map and chat.
 */

/** Where you're leaving for, each its own whole sentence ("You'll head back to the main menu."), as another language needs. */
const TO = {
  menu: "menu.toMenu",
  town: "menu.toTown",
  boss: "menu.toBoss",
  events: "menu.toEvents",
  settings: "menu.toSettings",
  handbook: "menu.toHandbook",
  friendsList: "menu.toFriendsList",
  signIn: "menu.toSignIn",
  yourGame: "menu.toYourGame",
  theirGame: "menu.toTheirGame",
  friends: "menu.toFriends",
} as const satisfies Record<string, Key>;
export type LeaveTo = keyof typeof TO;

/**
 * Leaving the Hidden Boss's room with your game request in (Eric, Nov 12: "leaving asks 'Cancel your game request?' (yes = leave and
 * cancel)"): the stairs, back, the side menu, closing the town. The same sheet, its words these. (Town.tsx says whether a request is in:
 * `setRequestWaiting`; the town's own code stays out of the main bundle.)
 */
let waiting: () => boolean = () => false;
/** The town's: whether your game request is in now (null: the town is gone). */
export const setRequestWaiting = (f: (() => boolean) | null) => void (waiting = f ?? (() => false));
export const requestWaiting = () => waiting();
/** Where the town's back button and the phone's back gesture go: the front door (the side menu's Main menu: it was Play until Nov 22). */
export const TOWN_BACK_TO: LeaveTo = "menu";

/**
 * `dungeon`: the same question in the Holiday Dungeon, asked by a computer's side menu and the back gesture (Dec 22): nothing is lost by
 * leaving. `to`: none for the request's question, which doesn't say where. (Its words are the side menu's, on the first load: it's the way
 * out of a town whose own words won't load. The review of Dec 24.)
 */
export function LeaveTownConfirm({ to, onStay, onLeave, request = false, dungeon = false }: { to: LeaveTo | null; dungeon?: boolean; onStay: () => void; onLeave: () => void; /** Your Hidden Boss's request is in: "Cancel your game request?" */ request?: boolean }) {
  const stay = useRef<HTMLButtonElement>(null);
  const stayRef = useRef(onStay);
  stayRef.current = onStay;
  // (Layout effects: focus and the keys are in place as the sheet is drawn. A plain effect waits for a frame, and an Escape or
  // Enter in that frame, under load, went to the town or nowhere: main run 42760919996's sheet that stayed.)
  useLayoutEffect(() => stay.current?.focus(), []);
  useLayoutEffect(() => {
    // (No key reaches the town under the sheet: the arrow keys would walk you on. Escape is Stay.)
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") stayRef.current();
      if (!(e.target instanceof Element && e.target.closest(".town-leave"))) e.stopImmediatePropagation();
    };
    addEventListener("keydown", keys, true);
    return () => removeEventListener("keydown", keys, true);
  }, []);
  return (
    <div class="fd-sheet-scrim town-leave-scrim" onClick={(e) => e.target === e.currentTarget && onStay()}>
      <OnTop close={onStay} />
      <div class="fd-sheet town-leave" role="alertdialog" aria-modal="true" aria-labelledby="town-leave-title" aria-describedby="town-leave-text">
        <div class="fd-sheet-head">
          <h2 id="town-leave-title">{t(request ? "menu.cancelRequest" : dungeon ? "menu.leaveDungeon" : "menu.leaveTown")}</h2>
        </div>
        <p class="fd-sub" id="town-leave-text">
          {request ? t("menu.cancelRequestText") : to && `${dungeon ? `${t("menu.runSaved")} ` : ""}${t(TO[to])}`}
        </p>
        <button type="button" class="fd-btn primary" ref={stay} onClick={onStay}>
          <Fit k="menu.stay" />
        </button>
        <button type="button" class="fd-btn" onClick={onLeave}>
          <Fit k={request ? "menu.cancelRequestLeave" : "menu.leave"} />
        </button>
      </div>
    </div>
  );
}

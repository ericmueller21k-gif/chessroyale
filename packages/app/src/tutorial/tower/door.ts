import { TUTORIAL } from "@chessroyale/core";
import { account } from "../../account.ts";
import { testParams, testSwitchesAllowed } from "../../test-switches.ts";
import { towerApi } from "../../tower.ts";
import { openTutorial, tutorialOpen } from "../open.ts";

const KEY = "brc.tutorial.tower.";

/**
 * You came into the tower's lobby: its tutorial starts by itself the first time an account does, once the tutorials are live. An account
 * that has climbed (a run on, or a best floor) isn't stopped: it finds it in the checklist. Asked of the server once per account on a device;
 * no answer, and the next visit asks again. `?towerdoor` (a test switch) turns it on before they're live. `here`: you're still in the lobby.
 */
export async function towerDoor(here: () => boolean): Promise<void> {
  const me = account().profile?.user;
  if (!(TUTORIAL.live && me?.signedIn) && !(testSwitchesAllowed() && testParams().has("towerdoor"))) return;
  const key = KEY + (me?.id ?? "");
  try {
    if (localStorage.getItem(key)) return;
    const a = await towerApi.state();
    if (!a.ok || !here() || tutorialOpen()) return;
    localStorage.setItem(key, "1");
    const { runs, best } = a.body;
    if (!runs.solo && !runs.party && !best.solo && !best.party) openTutorial("tower");
  } catch {
    // (A store that can't be read: never by itself.)
  }
}

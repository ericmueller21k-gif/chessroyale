import { TUTORIAL } from "@chessroyale/core";
import { account } from "../../account.ts";
import { testParams, testSwitchesAllowed } from "../../test-switches.ts";
import { towerApi } from "../../tower.ts";
import { doorAsks, doorSays } from "../progress.ts";

/**
 * You came into the tower's lobby: once the tutorials are live, its tutorial starts by itself the first time any account does. A new account's is
 * known already (progress.ts, `tutorialsWaiting`); of an older one the server is asked whether it has climbed (a run on, or a best floor), and one
 * that has isn't stopped: it finds it in the checklist. Settled once per account on a device; no answer, and the next visit asks again. This says
 * who; when it opens is `useTakeIn`'s. `?towerdoor` (a test switch) turns it on before they're live. `here`: you're still in the lobby. True: it's asking.
 */
export function towerDoor(here: () => boolean): boolean {
  const user = account().profile?.user;
  if (!user?.signedIn || !(TUTORIAL.live || (testSwitchesAllowed() && testParams().has("towerdoor"))) || !doorAsks()) return false;
  void towerApi.state().then((a) => {
    if (!a.ok || !here()) return;
    const { runs, best } = a.body;
    doorSays(user.id, !runs.solo && !runs.party && !best.solo && !best.party);
  });
  return true;
}

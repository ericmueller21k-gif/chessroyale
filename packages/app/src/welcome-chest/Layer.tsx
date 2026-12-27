import { useEffect, useState } from "preact/hooks";
import { account, onAccountChange } from "../account.ts";
import { InventoryLayer } from "../components/PageLayer.tsx";
import { lazyGroup } from "../lazy.tsx";
import { showChest, useChestShown } from "../tutorial/ChestButton.tsx";
import { onMatchStart } from "../tutorial/open.ts";
import { testParams, testSwitchesAllowed } from "../test-switches.ts";
import { chestReloads } from "./unseen.ts";

const ChestPage = lazyGroup(() => import("./ChestPage.tsx"), ["crates", "locker", "scoresheets", "champions"]).screen("ChestPageLayer", "over home");

/**
 * The Welcome Chest's page over the app, once asked for (main.tsx; the last end card, the checklist, the Crates tab). On a test server
 * `/?chest=earned` opens it as the page loads and opens the chest as if every tutorial were finished.
 */
export function WelcomeChestLayer() {
  const shown = useChestShown();
  const [locker, setLocker] = useState(false);
  useEffect(() => {
    let used = false;
    const look = () => {
      if (used || !testSwitchesAllowed()) return;
      used = true;
      off();
      if (testParams().get("chest") === "earned") showChest(true);
    };
    const off = onAccountChange(look);
    look();
    return off;
  }, []);
  // Loaded again at the crates by its Reload button (an item newer than the page that opened it): its cards show. Once, as the account comes.
  useEffect(() => {
    const back = () => {
      if (!account().profile) return;
      off();
      if (location.pathname === "/shop" && chestReloads()) showChest(true);
    };
    const off = onAccountChange(back);
    back();
    return off;
  }, []);
  // (A match found while it's open is what you see. A chest still waits if the server hadn't answered yet; after that its items are in the locker.)
  useEffect(() => onMatchStart(() => (showChest(false), setLocker(false))), []);
  return (
    <>
      {shown && <ChestPage onClose={() => showChest(false)} onLocker={() => setLocker(true)} />}
      {locker && <InventoryLayer initial="locker" onClose={() => setLocker(false)} />}
    </>
  );
}

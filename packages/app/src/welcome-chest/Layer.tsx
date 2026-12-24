import { useEffect } from "preact/hooks";
import { onAccountChange } from "../account.ts";
import { lazyGroup } from "../lazy.tsx";
import { showChest, useChestShown } from "../tutorial/ChestButton.tsx";
import { testParams, testSwitchesAllowed } from "../test-switches.ts";

const ChestPage = lazyGroup(() => import("./ChestPage.tsx"), ["crates", "locker", "scoresheets"]).screen("ChestPageLayer", "over home");

/**
 * The Welcome Chest's page over the app, once asked for (main.tsx; the last end card, the checklist, the Crates tab). On a test server
 * `/?chest=earned` opens it as the page loads and opens the chest as if every tutorial were finished.
 */
export function WelcomeChestLayer() {
  const shown = useChestShown();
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
  return shown && <ChestPage onClose={() => showChest(false)} />;
}

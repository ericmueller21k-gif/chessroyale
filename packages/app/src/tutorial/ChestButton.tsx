import { useEffect, useState } from "preact/hooks";
import { account, onAccountChange } from "../account.ts";
import { closeTutorial } from "./open.ts";
import { tt } from "./words.ts";

/** Whether the Welcome Chest's page is open, over whatever you're on (welcome-chest/Layer.tsx draws it). */
let open = false;
const subs = new Set<(o: boolean) => void>();
export function showChest(on: boolean): void {
  open = on;
  for (const f of [...subs]) f(on);
}
export function useChestShown(): boolean {
  const [seen, draw] = useState(open);
  useEffect(() => {
    subs.add(draw);
    draw(open);
    return () => void subs.delete(draw);
  }, []);
  return seen;
}

/** "Open your Welcome Chest", on the last end card and the checklist: there only while the server says your chest waits. */
export function WelcomeChestButton() {
  const [, draw] = useState(account());
  useEffect(() => onAccountChange(() => draw(account())), []);
  if (account().profile?.locker?.chest !== "ready") return null;
  return (
    <button
      type="button"
      class="tut-btn main"
      data-testid="tut-chest"
      onClick={() => {
        closeTutorial();
        showChest(true);
      }}
    >
      {tt("tutorial.kit.openChest")}
    </button>
  );
}

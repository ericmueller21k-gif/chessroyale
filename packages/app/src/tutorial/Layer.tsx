import type { TutorialPartId } from "@chessroyale/core";
import { useEffect } from "preact/hooks";
import { onAccountChange } from "../account.ts";
import { lazyGroup } from "../lazy.tsx";
import { GAME_WORDS } from "../lazy-game.ts";
import { sendFinished } from "./progress.ts";
import { hasTutorials, openTutorial, tutorialAsked, useTutorialOpen, useTutorialsListed } from "./open.ts";

const kit = lazyGroup(() => import("./Stage.tsx"), GAME_WORDS);
const Stage = kit.screen("TutorialStage", <div style={{ position: "fixed", inset: 0, zIndex: 2147482000, background: "#000" }} />);

/** Fetches all a part opens with, before it's opened. False: it didn't load. */
export const fetchTutorial = (part: TutorialPartId): Promise<boolean> =>
  kit.preload().then(async (m) => !!m && !!(await m.codeOf(part))).catch(() => false);

const list = lazyGroup(() => import("./Checklist.tsx"));
const Checklist = list.screen("Checklist", null);

/** The tutorial open over the app, if one is (main.tsx). `/?tutorial=<part>&at=<step>` opens one as the page loads, where it may. */
export function TutorialLayer() {
  const open = useTutorialOpen();
  const listed = useTutorialsListed();
  useEffect(() => {
    let used = false;
    const look = () => {
      const asked = used || !hasTutorials() ? null : tutorialAsked();
      if (!asked) return;
      used = true;
      off();
      openTutorial(asked.part, asked.at);
    };
    const off = onAccountChange(look);
    look();
    const send = () => hasTutorials() && void sendFinished();
    const offSend = onAccountChange(send);
    send();
    addEventListener("online", send);
    return () => {
      removeEventListener("online", send);
      off();
      offSend();
    };
  }, []);
  if (open) return <Stage key={`${open.part}:${open.at}:${open.after}`} {...open} />;
  return listed ? <Checklist /> : null;
}

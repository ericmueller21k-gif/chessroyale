import type { ComponentChildren } from "preact";
import { useQuiet } from "../scoresheets/focus.ts";

/**
 * Everything that can pop up over any screen by itself goes in here (main.tsx). It waits while a 1 v 1 in Focus mode is played, and shows
 * once the game is over. A new pop-up belongs here too: test/focus-mode.test.ts names the few that may stay outside, and why.
 */
export function Popups({ children }: { children: ComponentChildren }) {
  return useQuiet() ? null : <>{children}</>;
}

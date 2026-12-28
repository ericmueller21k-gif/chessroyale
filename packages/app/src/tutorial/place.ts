import { account } from "../account.ts";
import type { TutorialId } from "./open.ts";

/**
 * What this device keeps for an account's tutorials besides its finishes (progress.ts): the step it's at in each part, so any way out loses
 * nothing (Eric, Dec 26: "you should never have to restart when you're in the middle of one"), whether it has been told about the three
 * buttons, and whether the narrator's voice is off (the device's, like its sound).
 */
const PLACE_KEY = "hunchess.tutorials.place";
const TOLD_KEY = "hunchess.tutorials.told";
const QUIET_KEY = "hunchess.tutorials.quiet";

/** (What storage wouldn't take, full or off, lasts until a reload.) */
const here = new Map<string, string>();
function read(key: string): string {
  if (here.has(key)) return here.get(key)!;
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}
function write(key: string, value: string): void {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
    here.delete(key);
  } catch {
    here.set(key, value);
  }
}

const me = () => (account().profile?.user.signedIn ? account().profile!.user.id : "guest");
/** `<account>:<part>` to a step's id. */
function places(): Record<string, string> {
  try {
    const v = JSON.parse(read(PLACE_KEY) || "{}") as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}
/** The step this account is at in `part`; null: none kept. */
export const placeIn = (part: TutorialId): string | null => {
  const at: unknown = places()[`${me()}:${part}`];
  return typeof at === "string" && at ? at : null;
};
/** `step` null: finished or skipped, so it's forgotten. */
export function keepPlace(part: TutorialId, step: string | null): void {
  if (placeIn(part) === step) return;
  const { [`${me()}:${part}`]: _was, ...others } = places();
  const all = step ? { ...others, [`${me()}:${part}`]: step } : others;
  write(PLACE_KEY, Object.keys(all).length ? JSON.stringify(all) : "");
}

/** Whether this account has been told what the three buttons at the top do (once, in the first part). */
export const toldButtons = (): boolean => read(TOLD_KEY).split(" ").includes(me());
export function tellButtons(): void {
  if (!toldButtons()) write(TOLD_KEY, `${read(TOLD_KEY)} ${me()}`.trim());
}

/** The narrator's voice is off: his words still show, and every other sound is as it was. */
export const voiceOff = (): boolean => read(QUIET_KEY) === "1";
export const setVoiceOff = (off: boolean): void => write(QUIET_KEY, off ? "1" : "");

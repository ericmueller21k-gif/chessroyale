/**
 * The timed steps of the bosses' battles on the lobby server (BossStep.timed: Hollow's Lights out, Dash's Scramble Rush, Chandy's Dodge, Boingo's tower),
 * by the kind due: each one's start, in its boss's own file, which times it on the server's clock and lands its verdict (applyStep). The
 * lobby starts the step the runner has due from this list and names none of them. A new timed step adds its line here (boss-kit-parity.test.ts
 * fails on a sheet's timed step missing from it).
 */
import type { BossLobby } from "./base.ts";
import { boingoLobby } from "./boingo.ts";
import { chandyLobby } from "./chandy.ts";
import { dashLobby } from "./dash.ts";
import { hollowLobby } from "./hollow.ts";

export const TIMED_STEPS: Readonly<Record<string, (lobby: BossLobby) => void>> = {
  lightsout: hollowLobby.startLights,
  rush: dashLobby.startRush,
  dodge: chandyLobby.startDodge,
  stack: boingoLobby.startStack,
};

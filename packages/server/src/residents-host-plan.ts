import { RESIDENTS } from "@chessroyale/core";
import { residentsPaused, residentsPlay } from "./kill-switches.ts";
import type { ResidentsHost } from "./residents-host.ts";

/**
 * The residents' host's plain logic (residents-host.ts has the container's class and the cron's run): what the cron does and why, the
 * container's environment and its hash. Never import the container library here, nor residents-host.ts but for its type: the health view
 * and the residents' routes read this, and they load where there's no Workers runtime (the unit tests).
 */

export interface ResidentsHostEnv {
  /** The container's Durable Object (wrangler.jsonc `RESIDENTS_HOST`; its `containers` entry names the image). */
  RESIDENTS_HOST?: DurableObjectNamespace<ResidentsHost>;
  /** "1" once the image exists (set with the host's `containers` entry): before it, the cron never touches the host (it can't be made). */
  RESIDENTS_HOST_IMAGE?: string;
  /** "1": the cron keeps the host up (it starts the spend). Anything else: each run stops it. */
  RESIDENTS_HOST_ON?: string;
  /** The kill switch (kill-switches.ts residentsPaused): "1" stops the host at the next cron run. */
  PAUSE_RESIDENTS?: string;
  /** "0": no resident plays and the host only checks games (kill-switches.ts residentsPlay); kept up all the same. */
  RESIDENTS_PLAY?: string;
  /** The residents' Access service token: its client ID (wrangler.jsonc `vars`) and its secret (a Worker secret, never in the repo). */
  RESIDENTS_CLIENT_ID?: string;
  RESIDENTS_CLIENT_SECRET?: string;
}

/** What the cron does about the host, and why (also in GET /api/admin/residents). */
export interface HostPlan {
  /** "keep": start it if it's down and renew its sleepAfter; "stop": stop it if it's running; "none": don't touch it. */
  action: "keep" | "stop" | "none";
  why: string;
}

/**
 * The cron's call, from the Worker's variables alone. Before the image exists (RESIDENTS_HOST_IMAGE not "1": wrangler.jsonc has no
 * `containers` entry for it) the host is never touched, as its Durable Object can't be made at all. After, it's stopped while paused
 * (checked first), off (RESIDENTS_HOST_ON not "1") or with no token, and kept up otherwise.
 */
export function hostPlan(env: ResidentsHostEnv): HostPlan {
  if (!env.RESIDENTS_HOST) return { action: "none", why: "no host in this Worker" };
  if (env.RESIDENTS_HOST_IMAGE?.trim() !== "1") return { action: "none", why: "no image yet (RESIDENTS_HOST_IMAGE isn't 1)" };
  if (residentsPaused(env)) return { action: "stop", why: "paused (PAUSE_RESIDENTS)" };
  if (env.RESIDENTS_HOST_ON?.trim() !== "1") return { action: "stop", why: "off (RESIDENTS_HOST_ON isn't 1)" };
  if (!env.RESIDENTS_CLIENT_ID?.trim() || !env.RESIDENTS_CLIENT_SECRET?.trim()) return { action: "stop", why: "no token (RESIDENTS_CLIENT_ID and RESIDENTS_CLIENT_SECRET)" };
  return { action: "keep", why: residentsPlay(env) ? "on" : "on, for the checks only (RESIDENTS_PLAY is 0)" };
}

/**
 * The container's environment: the residents' token (as the program reads it, CF_ACCESS_CLIENT_ID and CF_ACCESS_CLIENT_SECRET, both
 * trimmed: a secret pasted with a newline would be turned away) and the program's options. Passed to the container at start only;
 * never logged.
 */
export function hostEnvVars(env: ResidentsHostEnv): Record<string, string> {
  return {
    CF_ACCESS_CLIENT_ID: env.RESIDENTS_CLIENT_ID?.trim() ?? "",
    CF_ACCESS_CLIENT_SECRET: env.RESIDENTS_CLIENT_SECRET?.trim() ?? "",
    RESIDENTS_ARGS: RESIDENTS.host.args.join(" "),
  };
}

/** Where keepUp keeps the hash of the environment the running container started with. */
export const ENV_HASH_KEY = "envHash";
/** Where onStop keeps the container's last exit code, and the program's exit when Access refuses its token (start.sh ends the container on it). */
export const LAST_EXIT_KEY = "lastExit";
export const REFUSED_EXIT = 78;

/** A SHA-256 of an environment (hex), to tell whether it changed without keeping it: never the values themselves. */
export async function envHash(vars: Record<string, string>): Promise<string> {
  const text = JSON.stringify(Object.keys(vars).sort().map((k) => [k, vars[k]]));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
}

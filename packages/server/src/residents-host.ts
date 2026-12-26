import { Container, getContainer } from "@cloudflare/containers";
import { RESIDENTS } from "@chessroyale/core";
import { ENV_HASH_KEY, LAST_EXIT_KEY, REFUSED_EXIT, envHash, hostEnvVars, hostPlan, type ResidentsHostEnv } from "./residents-host-plan.ts";

export * from "./residents-host-plan.ts";

/**
 * The residents' always-on host (the design: notes/residents-design.md on claude/director-notes, §1 "(b2)", §3 "PR 3";
 * docs/areas/ops.md, "Residents, the host"): a Cloudflare Container running the residents program (scripts/residents/run.ts) around
 * the clock. Its image (scripts/residents/container) is only Node and git: at each start it clones the public repository's main,
 * installs it and runs the program, so a code change reaches it with no new image. Its traffic leaves the container and comes back to
 * hunchess.com through the public edge and Cloudflare Access, as any player's, with the residents' own service token.
 *
 * Kept up by the Worker's 15-minute cron (index.ts `scheduled`, `residentsHostTick`) once its image exists (`RESIDENTS_HOST_IMAGE`
 * "1"): while `RESIDENTS_HOST_ON` is "1" and `PAUSE_RESIDENTS` isn't on, each run starts it if it's down and renews its `sleepAfter`
 * (two missed runs and it sleeps). Paused, off or with no token, each run stops it (paused, the server has already refused every
 * resident, so the program has stopped its games; off, the program ends them on the SIGTERM). Never left to sleep on its own: the
 * library renews the sleep deadline whenever its object starts again, at every deploy (the review's M2).
 *
 * `RESIDENTS_PLAY` "0": the host stays up for fair play's checks alone. The program asks the server as it starts (GET
 * /api/admin/residents `play`), so the switch needs no new image and no other environment here.
 */
export class ResidentsHost extends Container {
  // (No port: the program serves nothing. `start` sees nothing listening and is done.)
  sleepAfter = RESIDENTS.host.sleepAfter;

  /**
   * Starts the program's container if it isn't running, and renews its sleepAfter. Running with another environment than it would
   * start with now (the token's secret changed, or the program's options), it's stopped instead (SIGTERM: the program ends its
   * games and exits), and the next run starts it with the new one. What it started with is kept as a SHA-256 of the environment in
   * this object's storage (ENV_HASH_KEY), never the values.
   */
  async keepUp(): Promise<"started" | "running" | "restarting"> {
    const vars = hostEnvVars(this.env as ResidentsHostEnv);
    const hash = await envHash(vars);
    if (this.ctx.container?.running) {
      if ((await this.ctx.storage.get<string>(ENV_HASH_KEY)) !== hash) {
        await this.stop("SIGTERM");
        return "restarting";
      }
      this.renewActivityTimeout();
      return "running";
    }
    // (Access turned the token away at the last start (the program's exit 78) and the environment is the same: started again, as the
    // token may have been fixed in Zero Trust, but the run is counted as a server error, so a revoked, expired or wrongly pasted token
    // shows on /admin/ops instead of a quiet reinstall every 15 minutes. The delta review's minor 1.)
    const refused = (await this.ctx.storage.get<number | null>(LAST_EXIT_KEY)) === REFUSED_EXIT && (await this.ctx.storage.get<string>(ENV_HASH_KEY)) === hash;
    await this.ctx.storage.put(ENV_HASH_KEY, hash);
    // (The library tries the port up to `retries` times, `waitInterval` apart, each try taking up to its 5 s ping: at most about 18
    // minutes, not its default 8 s. A cold start, pulling Node's full Debian image of about 1.6 GB, takes about a minute. The port is
    // only the library's probe: nothing listens on it, which tells it the container is up.)
    await this.start({ envVars: vars }, { portToCheck: 8080, retries: 200, waitInterval: 300 });
    this.renewActivityTimeout();
    if (refused) throw new Error("Access refused the residents' token at the last start (exit 78): fix the token in Zero Trust (or its secret on the Worker), or set RESIDENTS_HOST_ON to 0");
    return "started";
  }

  /** Asks the program to stop (SIGTERM: it ends its games and exits), if it's running. */
  async halt(): Promise<"stopping" | "stopped"> {
    if (!this.ctx.container?.running) return "stopped";
    await this.stop("SIGTERM");
    return "stopping";
  }

  override onStart(): void {
    console.log("residents host: started");
  }

  override onStop(params: { exitCode?: number; reason?: string }): void {
    console.log(`residents host: stopped (${params.reason ?? "?"}, exit ${params.exitCode ?? "?"})`);
    // (Kept for the next start: exit 78 is Access refusing the token, see keepUp.)
    void this.ctx.storage.put(LAST_EXIT_KEY, params.exitCode ?? null);
  }

  override onError(error: unknown): unknown {
    console.error("residents host:", error instanceof Error ? error.message : String(error));
    throw error;
  }
}

/** The host's one instance. */
export const HOST_INSTANCE = "residents";

/**
 * The cron's run (index.ts): what it did, for the log (null: nothing to do: no image yet, or stopped already). Throws on a failed
 * start or stop (the cron counts it).
 */
export async function residentsHostTick(env: ResidentsHostEnv): Promise<string | null> {
  const plan = hostPlan(env);
  if (plan.action === "none") return null;
  const host = getContainer(env.RESIDENTS_HOST!, HOST_INSTANCE);
  if (plan.action === "keep") return await host.keepUp();
  return (await host.halt()) === "stopping" ? `stopping: ${plan.why}` : null;
}

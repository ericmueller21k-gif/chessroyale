/** A stand-in for `cloudflare:workers` in unit tests (vitest.config.ts maps the import here): the Durable Object base class. */
export class DurableObject<Env = unknown> {
  constructor(
    protected ctx: DurableObjectState,
    protected env: Env,
  ) {
    // (The real storage refuses an alarm at 0 or before it, and then no alarm runs; a fake that took one hid that. Dec 30.)
    const storage = ctx?.storage as (DurableObjectStorage & { strict?: true }) | undefined;
    if (!storage?.setAlarm || storage.strict) return;
    const set = storage.setAlarm;
    storage.strict = true;
    storage.setAlarm = async (at, ...rest) => {
      if (!(Number(at) > 0)) throw new TypeError("setAlarm() cannot be called with an alarm time <= 0");
      return set.call(storage, at, ...rest);
    };
  }
}
/** The other one, which the containers package takes as it loads (e2e/control-lock.spec.ts bundles it). */
export class WorkerEntrypoint {}

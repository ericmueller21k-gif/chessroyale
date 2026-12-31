import { TICK_MS } from "../types.ts";

/** Seconds, as the rules' steps. */
export const s = (seconds: number): number => Math.round((seconds * 1000) / TICK_MS);

import { SOCKET_LIMITS } from "@chessroyale/core";
import { countCall } from "./ops.ts";

/** One socket's token bucket (in memory: a wake starts it full, and a socket that floods keeps its room awake anyway). */
type Bucket = { tokens: number; at: number; dropped: number; since: number };
const buckets = new WeakMap<WebSocket, Bucket>();

/**
 * Whether a socket's message may be read (the outside review of Dec 3, issue 4: no room limited how often or how big; every message
 * rebuilt the match and stored it). No longer than SOCKET_LIMITS.maxChars, and within its socket's rate (a token bucket: `burst` at
 * once, then `perSecond`). One that isn't is dropped unread; a socket with `closeAfter` drops within `windowMs` is closed (1008), as the
 * app never sends that many. `room` names the counts on the ops page (`<room>.socketDropped`, `<room>.socketClosed`).
 */
export function socketAllows(ws: WebSocket, raw: string | ArrayBuffer, room: string, now = Date.now(), limits: typeof SOCKET_LIMITS = SOCKET_LIMITS): boolean {
  let b = buckets.get(ws);
  if (!b) buckets.set(ws, (b = { tokens: limits.burst, at: now, dropped: 0, since: now }));
  b.tokens = Math.min(limits.burst, b.tokens + (Math.max(0, now - b.at) * limits.perSecond) / 1000);
  b.at = now;
  const size = typeof raw === "string" ? raw.length : raw.byteLength;
  if (size <= limits.maxChars && b.tokens >= 1) {
    b.tokens -= 1;
    return true;
  }
  countCall(`${room}.socketDropped`);
  if (now - b.since > limits.windowMs) {
    b.since = now;
    b.dropped = 0;
  }
  if (++b.dropped >= limits.closeAfter) {
    countCall(`${room}.socketClosed`);
    try {
      ws.close(1008, "Too many messages");
    } catch {
      // Already gone.
    }
  }
  return false;
}

/**
 * What a row of the Control Room is (control.ts runs them, behind its locks): the file a part's own rows import from.
 */
import type { AccessEnv } from "./access.ts";
import type { Sql, User } from "./accounts.ts";
import type { AdminEnv } from "./admin.ts";
import type { AlertEnv } from "./alerts.ts";

export interface ControlEnv extends AdminEnv, AlertEnv, Pick<AccessEnv, "ACCESS_TEAM_DOMAIN"> {
  /** The Control Room's own address, e.g. "control.example.com" (wrangler.jsonc). Empty: there is no Control Room. */
  CONTROL_HOST?: string;
  /** Its Access application's audience (AUD) tag. Empty: nobody gets in. */
  CONTROL_ACCESS_AUD?: string;
  /** The service tokens' client IDs: the director's, and the requests' helper's. Empty: that key doesn't exist. */
  CONTROL_CLAUDE_CLIENT_ID?: string;
  CONTROL_HELPER_CLIENT_ID?: string;
  /** A Worker secret, there only while Eric sets up his first device or starts over (control-passkeys.ts). */
  CONTROL_SETUP_CODE?: string;
  /** "1" (or true, yes, on): the whole Control Room is shut. */
  PAUSE_CONTROL?: string;
  /** The app's built files, the Control Room's own among them (control.ts `frontEnd`). */
  ASSETS?: Pick<Fetcher, "fetch">;
}

export type ControlWho = "you" | "claude" | "helper";

/** What a row's function gets. */
export interface ControlCall {
  who: ControlWho;
  /** For a log's "by": "admin:<email>", "claude" or "helper". */
  by: string;
  /** Eric's account; null for a program. */
  user: User | null;
  /** The id of the device that approved this (a change by Eric; null for anything else), for a log. */
  device: string | null;
  sql: Sql;
  env: ControlEnv;
  now: number;
  url: URL;
  /** The address's `:name` parts. */
  params: Record<string, string>;
  /** The JSON sent (an object); {} for a look. */
  body: Record<string, unknown>;
  request: Request;
  /** A quiet line to Discord: what kind of thing happened, never a player's name. */
  tell(line: string): void;
}
/** What a row's function answers: a page or a file (`Response`), `refuse(...)`, or an object, sent as JSON. */
export type ControlDo = (c: ControlCall) => Promise<Response | Refused | object> | Response | Refused | object;

export interface ControlRoute {
  method: "GET" | "POST";
  /** Under /control (pages) or /api/control/; ":name" is 1 to 64 letters, digits, - or _. */
  path: string;
  /**
   * look: reads only (every GET, and only those). note: writes something that touches no account and reaches no player (a request, a
   * mark that something was seen). change: anything else, an email to a player too, and Eric is asked for his passkey.
   */
  kind: "look" | "note" | "change";
  /** What Eric's tap does. */
  you?: ControlDo;
  /** What the director's key does instead: a small thing done, a big one only prepared (it waits for Eric's tap). None: refused. */
  claude?: ControlDo;
  /** What a request's helper does: read a request, report on it. None: refused. */
  helper?: ControlDo;
  /** The body's most bytes, when more than CONTROL.bodyMax. */
  bodyMax?: number;
  /** Before the session: only the sign-in's own rows (control.test.ts lists them). */
  door?: true;
}

export class Refused {
  constructor(
    readonly status: number,
    readonly message: string,
    readonly more: Record<string, unknown> = {},
  ) {}
}
/** A refusal in plain words (`status` 400, 404, 409 or 429). */
export const refuse = (status: number, message: string, more?: Record<string, unknown>) => new Refused(status, message, more);

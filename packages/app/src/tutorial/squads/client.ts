import type { SquadsClientMessage } from "@chessroyale/chess/squads";
import { SquadsClient } from "../../squads.ts";
import { DemoServer, YOU } from "./server.ts";

/**
 * The app's own Squads client with the tutorial's stand-in (server.ts) in place of its socket: the real screens read it as they read a
 * lobby's. It never connects, keeps no seat on the device and asks nothing of a server.
 */
export class DemoSquads extends SquadsClient {
  readonly stage: DemoServer;

  constructor(now?: () => number) {
    super("DEMO");
    this.myId = YOU;
    this.stage = new DemoServer((msg) => this.onMessage(msg), now);
    this.stage.sync();
  }

  protected override send(msg: SquadsClientMessage) {
    this.stage.receive(msg);
  }

  /** The lesson skips ahead: `actions` run unseen, then the screens show where they end. */
  skipTo(actions: (stage: DemoServer) => void) {
    this.stage.quiet(() => actions(this.stage));
    this.matches.clear();
    this.stage.sync();
  }
}

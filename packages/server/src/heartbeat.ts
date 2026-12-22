import { DUEL_PING, DUEL_PONG } from "@chessroyale/chess/duel";

/**
 * The app's heartbeat (Dec 18, DUEL_LINK; every match's since Dec 21): its ping is answered by the runtime itself, without waking the
 * object or reaching webSocketMessage, so no socket limit counts it (a watcher's included). (Node's unit tests have no such class.)
 */
export function answerPings(ctx: DurableObjectState) {
  if (typeof WebSocketRequestResponsePair === "function") ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(DUEL_PING, DUEL_PONG));
}

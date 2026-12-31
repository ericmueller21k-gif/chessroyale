import { useLayoutEffect, useState } from "preact/hooks";
import type { NetMatch } from "../net.ts";
import { QueueScreen } from "./Queue.tsx";
import { PlayerName } from "../components/PlayerName.tsx";
import { LobbyChat } from "../components/LobbyChat.tsx";
import { InviteFriends } from "../components/Friends.tsx";
import { JoinCode } from "../components/JoinCode.tsx";
import { t } from "../i18n/index.ts";

/** The lobby whose invite link home's Get friend code copied (its code), for the note under the code. */
let copiedFor: string | null = null;
const copiedListeners = new Set<() => void>();
export function noteLinkCopied(code: string) {
  copiedFor = code;
  for (const fn of copiedListeners) fn();
}
function useLinkCopied(code: string) {
  const [, set] = useState(0);
  useLayoutEffect(() => {
    const fn = () => set((n) => n + 1);
    copiedListeners.add(fn);
    return () => void copiedListeners.delete(fn);
  }, []);
  return copiedFor === code;
}

export function LobbyScreen({ match, onLeave, onLetBotsFill }: { match: NetMatch; onLeave: () => void; onLetBotsFill?: () => void }) {
  // Matchmade (PLAY): the queue, not a lobby.
  const copied = useLinkCopied(match.code);
  if (match.auto) return <QueueScreen match={match} onCancel={onLeave} onLetBotsFill={onLetBotsFill} />;
  const humans = match.players.filter((p) => !p.isBot);
  const empty = match.settings.lobbySize - humans.length;
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "HunChess", text: t("match.joinLobby", { code: match.code }), url: match.inviteUrl });
      else await navigator.clipboard.writeText(match.inviteUrl);
    } catch {
      // Dismissed.
    }
  };
  return (
    <div class="screen lobby">
      <h1>
        {t("match.lobby")} <JoinCode code={match.code} />
      </h1>
      <div class="invite">
        <div class="muted small">{t("match.inviteFriends")}</div>
        <div class="invite-code">
          <JoinCode code={match.code} />
        </div>
        {copied && (
          <div class="muted small" role="status">
            {t("match.inviteCopied")}
          </div>
        )}
        <button type="button" class="btn btn-secondary btn-wide" onClick={share}>
          {t("match.shareInvite")}
        </button>
        <InviteFriends />
      </div>
      <h2 class="muted small">
        {t("match.playersOf", { n: humans.length, of: match.settings.lobbySize })}{match.settings.raid || !empty ? "" : ` · ${t("match.seatsFill")}`}
      </h2>
      <ul class="lobby-players">
        {humans.map((p) => (
          <li key={p.id} class={match.isYou(p.id) ? "you" : ""}>
            <span class={`dot ${p.connected ? "on" : ""}`} aria-label={t(p.connected ? "match.connected" : "match.disconnected")} />
            <PlayerName name={p.name} uid={p.uid} you={match.isYou(p.id)} />
            {p.id === match.hostId && <span class="host-badge">{t("match.host")}</span>}
          </li>
        ))}
      </ul>
      {/* Quick chat while you wait for the host (Crowd and raids). */}
      <div class="lobby-chat-box">
        <LobbyChat match={match} />
      </div>
      {match.isHost ? (
        <>
          <button type="button" class="btn btn-primary btn-wide" onClick={() => match.startMatch()}>
            {/* (A boss raid has no bots, nor a full lobby.) */}
            {match.settings.raid || !empty ? t("match.startWith", { n: humans.length }) : t("match.startWithBots", { n: humans.length, bots: empty })}
          </button>
          <p class="muted small">
            {t("match.hostNote")}
          </p>
        </>
      ) : (
        <p class="status">{t("match.waitingHost")}</p>
      )}
      <button type="button" class="btn btn-secondary btn-wide" onClick={onLeave}>
        {t("match.leave")}
      </button>
    </div>
  );
}

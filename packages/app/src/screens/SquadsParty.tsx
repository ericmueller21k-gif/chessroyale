import { restLine } from "../rest-words.ts";
import { t } from "../i18n/index.ts";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { SQUADS } from "@chessroyale/core";
import { FdButton } from "../components/FrontDoor.tsx";
import type { PartyClient } from "../squads.ts";
import { useRedrawOn } from "../hooks.ts";
import { InviteFriends } from "../components/Friends.tsx";
import { JoinCode, typedCode } from "../components/JoinCode.tsx";
import { rich } from "../i18n/rich.ts";
import { fromServer } from "../i18n/server-line.ts";
import { isPaused, useServerStatus } from "../status.ts";

/** What went wrong, on a line that's always there, so the card keeps its size as it shows (Dec 30). */
const ErrorLine = ({ text }: { text?: string | null }) => (
  <p class="fd-error" style={text ? undefined : { visibility: "hidden" }}>
    {text || "\u00a0"}
  </p>
);

/**
 * Squads' party (docs/areas/squads.md, "The screens"): make one (a code and an invite link, /squads/party/CODE), or
 * join by code or link; see who's in; the leader queues everyone into one squad. Admins (and anyone where the test
 * switch is on) also get the test lobbies: straight at Relay, Pairs or the final.
 */
export function PartySheet({
  party,
  joinCode,
  loading,
  error,
  onlineLocked,
  admin,
  onCreate,
  onJoin,
  onTest,
  onSignIn,
  onClose,
}: {
  party: PartyClient | null;
  /** An invite link's code: the join form is filled in. */
  joinCode?: string;
  loading: boolean;
  error?: string | null;
  onlineLocked?: boolean;
  admin?: boolean;
  onCreate: () => void;
  onJoin: (code: string) => void;
  onTest: (start: "votes" | "relay" | "pairs" | "final") => void;
  onSignIn: () => void;
  onClose: () => void;
}) {
  const [code, setCode] = useState(joinCode ?? "");
  useServerStatus();
  const resting = isPaused("squads") ? restLine("squads") : null;
  const [copied, setCopied] = useState(false);
  useRedrawOn(party);
  // Escape closes it from its first frame (a layout effect: an effect waits for a paint, and an Escape pressed
  // meanwhile was lost), and as the ✕ does now: the latest onClose, which leaves the party made since it opened.
  const close = useRef(onClose);
  close.current = onClose;
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  // (Until the server answers: the party as this device last knew it, PLAY greyed; one it never knew, its card at full size with empty rows.)
  const p = party?.party ?? party?.last?.party ?? null;
  const me = party?.memberId ?? party?.last?.me ?? null;
  const youLead = !!me && p?.leaderId === me;
  const copy = async () => {
    if (!party) return;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: t("party.shareTitle"), text: t("party.shareText"), url: party.link });
      else await navigator.clipboard.writeText(party.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Canceled, or no clipboard: the link is on screen to copy by hand.
    }
  };
  const leader = p?.members.find((m) => m.id === p.leaderId);
  const connected = p?.members.filter((m) => m.connected).length ?? 0;
  return (
    <div class="fd-sheet-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="fd-sheet sq-party" role="dialog" aria-modal="true" aria-labelledby="party-title">
        <div class="fd-sheet-head">
          <h2 id="party-title">{party ? (
            rich("party.title", { code: <JoinCode code={party.code} /> })
          ) : (
            t("party.squads")
          )}</h2>
          <button type="button" class="fd-icon-btn" aria-label={t(party ? "party.leave" : "common.close")} onClick={onClose}>
            ✕
          </button>
        </div>
        {onlineLocked ? (
          <>
            <p class="fd-sub">{t("party.squadsNeedsAccount")}</p>
            <FdButton primary onClick={onSignIn}>
              {t("home.signInOnline")}
            </FdButton>
          </>
        ) : party ? (
          <>
            <div class="sq-invite">
              <span class="sq-invite-code" aria-label={t("party.code")}>
                <JoinCode code={party.code} />
              </span>
              <JoinCode class="sq-invite-link" code={party.code} text={party.link.replace(/^https?:\/\//, "")} />
              <FdButton class="small" onClick={() => void copy()}>
                {t(copied ? "common.copied" : "common.copyLink")}
              </FdButton>
            </div>
            <InviteFriends inParty={new Set(p?.members.flatMap((m) => (m.uid ? [m.uid] : [])))} />
            <ul class="sq-party-members" aria-label={t("party.members")}>
              {p?.members.map((m) => (
                <li key={m.id} class={`${m.connected ? "" : "away"}${m.id === me ? " you" : ""}`}>
                  <span class={`fd-dot${m.connected ? "" : " off"}`} aria-hidden="true" />
                  <span class="sq-party-name">{m.id === me ? t("party.nameYou", { name: m.name }) : m.name}</span>
                  {m.id === p.leaderId && <span class="sq-party-lead">{t("party.leader")}</span>}
                </li>
              ))}
              {Array.from({ length: Math.max(0, (p?.max ?? SQUADS.partyMax) - (p?.members.length ?? 0)) }, (_, i) => (
                <li key={`e${i}`} class="empty">
                  <span class="fd-dot off" aria-hidden="true" />
                  <span class="sq-party-name muted">{p && t("party.openSeat")}</span>
                </li>
              ))}
            </ul>
            {/* (One height whatever it says, PLAY's, so the card is the same size for everyone in the party.) */}
            {p?.state === "queueing" && party.live ? (
              <div class="sq-party-state" role="status">
                <span class="sq-party-finding">
                  <strong>{t("party.finding")}</strong>
                  {p.busy && <span class="muted small">{fromServer(p.busy.message)}</span>}
                </span>
                {youLead && (
                  <FdButton class="small" onClick={() => party.cancel()}>
                    {t("common.cancel")}
                  </FdButton>
                )}
              </div>
            ) : youLead ? (
              <button type="button" class="fd-play sq-party-play" disabled={!connected || !party.live || !party.party || party.done || party.search === "asked"} onClick={() => party.queue()}>
                {party.down && !party.done ? t("notices.connecting") : t("party.play", { n: connected })}
              </button>
            ) : (
              <p class="sq-party-state muted" role="status">
                {party.down ? !party.done && t("notices.connecting") : p && t("party.waitingPlay", { name: leader?.name ?? t("party.theLeader") })}
              </p>
            )}
            <ErrorLine text={party.error} />
            <FdButton danger onClick={onClose}>
              {t("party.leave")}
            </FdButton>
          </>
        ) : (
          <>
            {/* (Squads resting, a kill switch: no new party, as the server refuses one; joining one still works.) */}
            <p class="fd-sub">{resting ?? t("party.squadsAbout", { n: SQUADS.partyMax - 1 })}</p>
            <FdButton primary disabled={loading || !!resting} onClick={onCreate}>
              {t("party.create")}
            </FdButton>
            <div class="fd-or">{t("party.orJoin")}</div>
            <div class="fd-join">
              <input
                class="fd-code"
                value={code}
                placeholder={t("common.code")}
                aria-label={t("party.code")}
                autoFocus={!!joinCode}
                onInput={(e) => setCode(typedCode(e.currentTarget))}
              />
              <FdButton primary={!!joinCode} disabled={loading || code.trim().length !== 5} onClick={() => onJoin(code.trim())}>
                {t("party.join")}
              </FdButton>
            </div>
            <ErrorLine text={error} />
            {admin && (
              <div class="sq-test" aria-label="Test lobbies">
                <span class="fd-label">TEST LOBBY</span>
                <div class="sq-test-row">
                  {(["votes", "relay", "pairs", "final"] as const).map((s) => (
                    <FdButton key={s} class="small" disabled={loading} onClick={() => onTest(s)}>
                      {s === "votes" ? "Start" : s === "relay" ? "Relay" : s === "pairs" ? "Pairs" : "Final"}
                    </FdButton>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

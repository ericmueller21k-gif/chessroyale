import { t, clockLocale } from "../i18n/index.ts";
import { account, chatNoticeSeen, onAccountChange, pointsBackLine, pointsBackSeen } from "../account.ts";
import { useRef } from "preact/hooks";
import { useEscape, useRedrawOn } from "../hooks.ts";
import { useSeenOnce } from "../seen-once.ts";
import { FdButton } from "./FrontDoor.tsx";

/**
 * A moderator's warning or chat ban, shown once on the home screen (never over a match): what it is, the moderator's
 * note if any, and "Got it": it goes from your profile at once (so it doesn't come back as you move around) and on the
 * server (so it doesn't come back next time). The notice comes with your profile (server/src/chat-mod.ts).
 */
export function ChatNotice() {
  useRedrawOn(onAccountChange);
  const notice = account().profile?.chatMod?.notice;
  const close = () => void chatNoticeSeen();
  useEscape(close, !!notice);
  if (!notice) return null;
  const until = notice.until ? new Date(notice.until).toLocaleString(clockLocale(), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : null;
  const ban = notice.kind === "ban";
  return (
    <div class="fd-sheet-scrim" onClick={(e) => e.target === e.currentTarget && close()}>
      <div class="fd-sheet" role="dialog" aria-modal="true" aria-labelledby="chat-notice-title">
        <div class="fd-sheet-head">
          <h2 id="chat-notice-title">{t(ban ? "notices.chatOff" : "notices.chatNote")}</h2>
          <button type="button" class="fd-icon-btn" aria-label={t("common.close")} onClick={close}>
            ✕
          </button>
        </div>
        <p class="fd-sub">
          {ban
            ? until
              ? t("notices.chatOffUntil", { date: until })
              : t("notices.chatOffForGood")
            : t("notices.chatWarned")}
        </p>
        {notice.note && <p class="fd-sub chat-notice-note">“{notice.note}”</p>}
        <FdButton primary onClick={close}>
          {t("common.gotIt")}
        </FdButton>
      </div>
    </div>
  );
}

/**
 * Rank Protection's notice (Eric, Dec 1 and 2; the server's rank-protection.ts): rank points given back because an opponent was banned
 * for unfair play, shown once on the home screen in the chat notice's sheet, never naming who or which match. OK, or three seconds
 * on the screen, and it's seen, here and on the server (seen-once.ts). It waits while a moderator's notice is up.
 */
export function PointsBackNotice() {
  useRedrawOn(onAccountChange);
  const p = account().profile;
  const due = p?.pointsBack?.modes.length ? p.pointsBack : undefined;
  const clear = !p?.chatMod?.notice;
  const { up, box, close } = useSeenOnce(due && clear ? [`points:${due.upTo}`] : [], clear, () => void pointsBackSeen());
  // (Seen, it's gone from your profile: what it's showing is kept.)
  const shown = useRef(due);
  if (due) shown.current = due;
  const back = shown.current;
  const on = clear && up !== null && !!back;
  useEscape(close, on);
  if (!on) return null;
  return (
    <div class="fd-sheet-scrim" onClick={(e) => e.target === e.currentTarget && close()}>
      <div class="fd-sheet points-back-notice" role="dialog" aria-modal="true" aria-labelledby="points-back-title" ref={box}>
        <div class="fd-sheet-head">
          <h2 id="points-back-title">{t("notices.rankProtection")}</h2>
          <button type="button" class="fd-icon-btn" aria-label={t("common.close")} onClick={close}>
            ✕
          </button>
        </div>
        <p class="fd-sub">{pointsBackLine(back)}</p>
        <FdButton primary onClick={close}>
          {t("common.ok")}
        </FdButton>
      </div>
    </div>
  );
}

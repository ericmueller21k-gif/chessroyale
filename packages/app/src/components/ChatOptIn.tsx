import { t } from "../i18n/index.ts";
import { useLayoutEffect, useState } from "preact/hooks";
import { createPortal } from "preact/compat";
import type { ComponentChildren } from "preact";
import { BackStep } from "../back-steps.ts";
import { chatNoticeDue, setChatOn } from "../chat-on.ts";
import { FdButton } from "./FrontDoor.tsx";

/**
 * "Turn on chat?" (Eric, Nov 7, the words his too): the one-time notice before chat first turns on (the global chat's gear, its "Turn on chat", or
 * Settings). [Not now] closes it; [Turn on chat] turns chat on for the account (chat-on.ts). Escape or a tap outside is Not now.
 */
export function ChatOptIn({ onClose }: { onClose: () => void }) {
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  return (
    <div class="fd-sheet-scrim chat-optin-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      {/* (The right column's chat outlives the page: the back gesture closes this, and the page under it stays.) */}
      <BackStep onClose={onClose} />
      <div class="fd-sheet chat-optin" role="dialog" aria-modal="true" aria-labelledby="chat-optin-title">
        <h2 id="chat-optin-title">{t("notices.chatAsk")}</h2>
        <p class="fd-sub">{t("notices.chatAskAbout")}</p>
        <div class="chat-optin-buttons">
          <FdButton onClick={onClose}>{t("common.notNow")}</FdButton>
          <FdButton
            primary
            onClick={() => {
              // (Closed at once, the save behind it: closing goes back a step in the history, and once the save's answer did it, it
              // canceled a reload made in between. Dec 30.)
              onClose();
              void setChatOn(true);
            }}
          >
            {t("notices.chatTurnOn")}
          </FdButton>
        </div>
      </div>
    </div>
  );
}

/**
 * Turning chat on from anywhere: the notice first if it's due (once), else at once. Returns the notice to draw (or null) and the
 * function that turns chat on.
 */
export function useTurnChatOn(): { ask: () => void; notice: ComponentChildren } {
  const [open, setOpen] = useState(false);
  return {
    ask: () => (chatNoticeDue() ? setOpen(true) : void setChatOn(true)),
    // (On the page's top, over everything: the right column is its own layer.)
    notice: open ? createPortal(<ChatOptIn onClose={() => setOpen(false)} />, document.body) : null,
  };
}

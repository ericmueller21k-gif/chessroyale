import { useEffect, useReducer, useState } from "preact/hooks";
import { BANNED_LINE, SUPPORT_EMAIL } from "@chessroyale/core";
import { enterBan, isBanned, onBanChange } from "../ban.ts";
import { fromServer, loadServerWords } from "../i18n/server-line.ts";
import { supportCode } from "../support-code.ts";
import { SupportCode } from "./SupportCode.tsx";

/**
 * Fair play's ban screen (Eric, Nov 13: "If you try to sign in, it would say your account has been banned. For more information,
 * email support"): the one thing a banned account sees, on every URL, in place of the whole app (main.tsx). Only the line, with the
 * address a mailto link: no menus, no appeal box (appeals come by email; a person answers them).
 * docs/decisions/2026-11-13-ban-blocks-sign-in.md.
 */

/** A lobby, a queue or a sign-in said this account is banned: the ban screen (the name kept from the old notice's callers). */
export const showBanNotice = enterBan;

/** Whether the ban screen is up (the app's root draws only it then). */
export function useBanned(): boolean {
  const [banned, setBanned] = useState(isBanned);
  useEffect(() => {
    const off = onBanChange(() => setBanned(isBanned()));
    setBanned(isBanned());
    return off;
  }, []);
  return banned;
}

export function BanScreen() {
  const [, look] = useReducer((n: number) => n + 1, 0);
  // (Its words may still be on their way, on a page that opens with it.)
  useEffect(() => void loadServerWords().then(() => look(0)), []);
  const [before, after] = fromServer(BANNED_LINE).split(SUPPORT_EMAIL);
  return (
    <main class="ban-screen">
      <p class="ban-line" role="alert">
        {before}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        {after}
      </p>
      <SupportCode code={supportCode()} />
    </main>
  );
}

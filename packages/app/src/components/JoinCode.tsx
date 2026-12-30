import { t } from "../i18n/index.ts";
import { useEffect, useState } from "preact/hooks";
import { useFriends } from "../friends.ts";

/**
 * Streamer mode (Eric, Dec 3): while Do Not Disturb is on, a private lobby's or party's join code shows as dots until it's
 * tapped, so a stream never shows it by accident. A tap shows it and another hides it again; every place that code shows
 * follows the same tap. The copy and share buttons still copy the real link. Off: the code as before.
 * docs/decisions/2026-12-03-streamer-mode.md.
 */

/** `text` with every `code` in it turned into as many dots. */
export const maskCode = (text: string, code: string) => (code ? text.split(code).join("•".repeat(code.length)) : text);

/**
 * What a join code's box holds after an edit: 5 characters, in capitals, no spaces. Cleaned before it's cut, so a code pasted with a space
 * in front keeps its last letter (a `maxLength` cuts first, Dec 30); written back, as the box shows what was typed otherwise.
 */
export function typedCode(box: HTMLInputElement): string {
  box.value = cleanCode(box.value);
  return box.value;
}
export const cleanCode = (text: string) => text.replace(/\s/g, "").toUpperCase().slice(0, 5);

/** Codes tapped to show, shared by every place on screen: the heading and the big code reveal together. */
const shown = new Set<string>();
const listeners = new Set<() => void>();
const toggle = (code: string) => {
  if (!shown.delete(code)) shown.add(code);
  for (const fn of listeners) fn();
};

/** Whether join codes are hidden (Do Not Disturb on), and whether this code has been tapped to show. */
export function useCodeHidden(code: string) {
  const { state } = useFriends();
  const [, set] = useState(0);
  useEffect(() => {
    const fn = () => set((n) => n + 1);
    listeners.add(fn);
    return () => void listeners.delete(fn);
  }, []);
  const on = !!state?.settings.dnd;
  return { on, hidden: on && !shown.has(code), toggle: () => toggle(code) };
}

/**
 * A join code (or a line holding one, `text`), dotted out while streamer mode hides it. The dots and the code sit in one
 * cell, the one unseen, so it keeps its width when tapped and nothing moves.
 */
export function JoinCode({ code, text = code, class: cls = "" }: { code: string; text?: string; class?: string }) {
  const { on, hidden, toggle } = useCodeHidden(code);
  if (!on) return <span class={cls}>{text}</span>;
  return (
    <button type="button" class={`jc ${cls}${hidden ? " jc-hidden" : ""}`} aria-label={hidden ? t("party.codeHidden") : t("party.codeShown", { code: text })} onClick={toggle}>
      <span class="jc-text" aria-hidden="true">
        {text}
      </span>
      <span class="jc-dots" aria-hidden="true">
        {maskCode(text, code)}
      </span>
    </button>
  );
}

import type { ComponentChildren } from "preact";
import { useRef } from "preact/hooks";

/**
 * The `animation-delay` for a CSS animation that starts at `since` (Date.now's clock): `since` less the moment the element was first
 * drawn, kept from then on, and worked out again only when `since` changes (a new flight). A negative delay carries a copy drawn anew
 * (a screen rebuilt at a phase) on from where the animation is.
 *
 * Never set the delay from each draw's `now` (`since - Date.now()` or `at - now` in the style): a running CSS animation is retimed when its
 * delay changes, so every draw after the first moves it on by the time since the first, and a layer drawn every frame runs its
 * animations at twice their speed (Dec 19, measured: a 2 s slide drawn every frame reached its end at 1 s). It came back one site at a
 * time (Birdie's train Nov 23, the clock's "+10", Santa's thrown piece, every boss's `Flight`), so every such delay comes from here.
 * `docs/decisions/2026-12-19-start-delay-hook.md`.
 */
export function useStartDelay(since: number): number {
  const kept = useRef<{ since: number; delay: number } | null>(null);
  if (kept.current?.since !== since) kept.current = { since, delay: Math.round(since - Date.now()) };
  return kept.current.delay;
}

type TimedProps = {
  /** The element drawn (a `piece` for a board piece). */
  tag?: "span" | "i" | "piece";
  /** When its animation starts (Date.now's clock); null: no delay (an element that animates only some of the time). */
  at: number | null;
  style?: Record<string, string>;
  class?: string;
  children?: ComponentChildren;
  "aria-hidden"?: "true";
  "data-square"?: string;
  "data-turn"?: number;
  "data-level"?: string;
};

/** An element whose CSS animation starts at `at`: its `animation-delay` from `useStartDelay`, for a part drawn in a list or a branch. */
export function Timed({ tag: Tag = "span", at, style, children, ...rest }: TimedProps) {
  const delay = useStartDelay(at ?? 0);
  return (
    <Tag {...rest} style={at === null ? style : { ...style, animationDelay: `${delay}ms` }}>
      {children}
    </Tag>
  );
}

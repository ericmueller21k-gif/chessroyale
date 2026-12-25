import { h, render } from "preact";
import { afterEach, expect, it, vi } from "vitest";
import type { TradeView } from "@chessroyale/core";
import { TradePage, type TradePageProps } from "../src/components/Trade.tsx";
import { El, elements, stubPage } from "./fake-page.ts";

afterEach(() => void vi.unstubAllGlobals());

/** "Check your trade" with who has confirmed: is Confirm greyed? */
function greyed(me: boolean, them: boolean): boolean {
  stubPage();
  const noop = () => undefined;
  const final = { ready: { me: true, them: true }, confirmed: { me, them }, final: true, started: true, endsAt: 0 };
  const trade = { id: "0123456789abcdef01234567", with: { id: "maya", name: "Maya", icon: "" }, status: "open", version: 4, give: [], get: [], ...final } as TradeView;
  const props: TradePageProps = { trade, holds: {}, mine: [], hold: null, paused: false, busy: false, note: null, cancelAsked: false, onToggle: noop, onReady: noop, onCancel: noop, onConfirm: noop, onBack: noop };
  const root = new El("div");
  render(h(TradePage, props), root as unknown as Element);
  const sheet = elements(root).find((e) => /trade-final-btns/.test(classOf(e)))!;
  const confirm = elements(sheet).find((e) => /primary/.test(classOf(e)))! as El & { disabled?: boolean };
  return !!(confirm.disabled ?? confirm.attrs.disabled);
}
const classOf = (e: El) => (e as El & { className?: string }).className ?? e.attrs.class ?? "";

it("Confirm is greyed only while you wait for the other player: once both have confirmed, a trade that didn't go through can be pressed again (Dec 24)", () => {
  expect([greyed(false, false), greyed(false, true), greyed(true, false), greyed(true, true)]).toEqual([false, false, true, false]);
});

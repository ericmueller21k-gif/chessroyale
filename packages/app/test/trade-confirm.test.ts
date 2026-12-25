import { h, render } from "preact";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import type { TradeView } from "@chessroyale/core";
import { TradePage, heldWhy, pageLine, type TradePageProps } from "../src/components/Trade.tsx";
import { loadWords } from "../src/i18n/index.ts";
import { El, elements, stubPage } from "./fake-page.ts";

beforeAll(() => loadWords(["trades"]));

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

it("the page's line: your own hold first, then what your friend has to do, then how it goes", () => {
  const trade = (over: Partial<TradeView> = {}) => ({ with: { id: "maya", name: "Maya", icon: "" }, status: "open", ready: { me: false, them: false }, ...over }) as TradeView;
  const how = "Tap your items to add or take them out. If either of you changes anything, you both press Ready again.";
  expect(pageLine(trade(), false, null)).toBe(how);
  expect(pageLine(trade({ ready: { me: false, them: true } }), false, null)).toBe(how);
  expect(pageLine(trade({ ready: { me: true, them: false } }), false, null)).toBe("Waiting for Maya to press Ready.");
  expect(pageLine(trade({ needsEmail: true }), false, null)).toBe("Maya needs to add an email address in Settings before trading.");
  expect(pageLine(trade({ needsEmail: true }), false, "Your hold.")).toBe("Your hold.");
  expect(pageLine(trade({ needsEmail: true, status: "canceled" }), false, "Your hold.")).toBe("This trade has ended.");
});

it("a greyed item's reason: its rule and its day; with no reason sent, none", () => {
  const day = Date.UTC(2026, 11, 30, 12);
  expect(heldWhy("s1", { s1: day }, { s1: "bought" })).toBe("You got this after buying coins, so you can trade it from Dec 30.");
  expect(heldWhy("s1", { s1: null }, { s1: "given" })).toBe("You got this after we gave you coins, so it can't be traded.");
  expect(heldWhy("s1", { s1: day })).toBeNull();
});

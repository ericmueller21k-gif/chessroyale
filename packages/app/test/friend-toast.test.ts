import { h, render } from "preact";
import { afterEach, expect, it, vi } from "vitest";
import { FRIENDS, type FriendsState } from "@chessroyale/core";
import { loadAccount } from "../src/account.ts";
import { FriendToast } from "../src/components/Friends.tsx";
import { holdOpening } from "../src/crate-open/cover.ts";
import { friendsStatus, inviteToast } from "../src/friends.ts";
import { El, elements, stubPage } from "./fake-page.ts";

vi.mock("../src/sound.ts", () => ({ play: vi.fn() }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("an invite that comes while a crate opens keeps its whole time for when it can be seen (Dec 30)", async () => {
  const now = Date.now();
  const state: FriendsState = {
    friends: [],
    requests: [],
    sent: [],
    invites: [{ from: "f1", name: "Fay", kind: "crowd", code: "ABCDE", at: now - 100, expiresAt: now + FRIENDS.inviteMinutes * 60_000 }],
    blocked: [],
    settings: { invites: "everyone", showOnline: true },
  };
  vi.stubGlobal("fetch", async (url: string) => {
    const answer = url === "/api/auth/config" ? { accounts: true, google: false, email: false } : url.startsWith("/api/me") ? { user: { id: "me", name: "Me", icon: "♟", signedIn: false, email: null, google: false }, stats: {}, rating: null, recent: [] } : { state };
    return new Response(JSON.stringify(answer));
  });
  await loadAccount();
  await vi.waitFor(() => expect(friendsStatus()).toBe("on"));
  expect(inviteToast()?.from).toBe("f1");
  vi.useFakeTimers();
  stubPage();
  const closed = holdOpening();
  const root = new El("div");
  render(h(FriendToast, {}), root as never);
  await vi.advanceTimersByTimeAsync(2 * FRIENDS.toastMs);
  expect(inviteToast()?.from, "under the opening").toBe("f1");
  closed();
  await vi.advanceTimersByTimeAsync(FRIENDS.toastMs - 1000);
  expect(inviteToast()?.from, "in view, its time running").toBe("f1");
  expect(elements(root).length).toBeGreaterThan(1);
  await vi.advanceTimersByTimeAsync(2000);
  expect(inviteToast()).toBeNull();
});

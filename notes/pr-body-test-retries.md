Title: What you close stays closed after a reload, and "Turn on chat?" no longer cancels one

Two tests that needed a second try on GitHub. Both were faults in the game.

**A closed notice came back** (`fairplay.spec.ts:432`). Rank Protection's OK sent a plain request, which a reload right after drops. It now goes with
`keepalive`. The same fix went to every request of that kind: the chat moderator's notice, the Welcome Crate and Item Forger notices, the Weekly Cup's
prizes, the chargeback message, "Don't show this again" on the coin heads-up and the squad heads-up, and chat's own switch.

**A reload did nothing** (`global-chat.spec.ts:72`, `page.reload: net::ERR_ABORTED`). "Turn on chat?" stayed up until its save was answered, then
closed. Closing it steps back in the history, and that cancels a reload under way. It now closes on the tap.

**What a player sees**
- A notice they closed no longer comes back because they refreshed right after.
- "Turn on chat?" closes at once instead of waiting for the server. A failed save still says why. No new text.
- Before, a refresh pressed just as that save was answered did nothing, and they had to press it again.

**Left as it is:** if the reloaded page reads the profile before the "seen" arrives, the notice shows once more. The two requests are independent, so
no order of reads on the server rules it out.

**Proof:** both failures were forced on main (2 of 2 each), then passed with the fix (2 of 2 each). With the notice's request held 400 ms, main's was
dropped by the reload and the fix's got through. With the save's answer landing during the reload, main gave GitHub's exact error.

**Checks changed**
- `global-chat.spec.ts:72`: added, the notice is hidden while its save is still held. Nothing removed.
- `account-load.test.ts`: new, all nine requests go with `keepalive` (all nine failed on the old code).
- No guard file touched.

**Tests:** typecheck; all of app, server and core (10,066 passed, 4 skipped); `global-chat.spec.ts:72` twice on desktop.
**Lane:** targeted. `account.ts` changes, so CI runs every spec, and the impact map hints at the full lane for that file. No sign-in code changed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvRbsXWv4pDyWUX8u1

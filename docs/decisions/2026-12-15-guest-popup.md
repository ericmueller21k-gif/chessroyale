# A pop-up before "Play as a guest" (Dec 15, 2026)

Eric, Dec 15: "when somebody clicks guest, just like a pop-up should be … guests can play limited modes for 15 minutes and cannot play versus other players … this is to protect, like the integrity of the game and like cheaters … and then there's just like an okay or I understand or something."

- "Play as a guest" now opens a small card first: "Guest play is limited", the trial's numbers from `GUEST` (in `GUEST_LINES.popup`, `packages/core/src/guest.ts`), and "I understand". Only "I understand" does what the link did before: the guest-start request, then the guest's entry.
- Calls: Escape and a tap outside the card close it and send nothing, and the landing stays. "I understand" takes the focus as the card opens. A ✕ closes it too, as the sign-up prompt's does.
- The card reuses the sign-up prompt's classes (`su-scrim`, `su-card`), so it has the same look in light and dark.
- Guards: no existing guard changed. `e2e/landing.spec.ts` gets one new test, and every guest spec taps through `playAsGuest` (`e2e/helpers.ts`).

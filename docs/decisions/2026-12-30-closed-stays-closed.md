# What you close stays closed (Dec 30, 2026)

Two tests needed a second try on GitHub, and both were the game's fault.

- **A closed notice came back.** Its "seen" was a plain request, which a reload a moment later drops. It now goes with `keepalive`, and so
  do the eight others of its kind (listed in `account-load.test.ts`), chat's switch among them.
- **A reload did nothing.** "Turn on chat?" closed when its save was answered. Closing it steps back in the history, which cancels a reload
  under way. It now closes on the tap; the switch already showed at once, and a failed save still says why.

Left as it is: a reload whose profile is read before the "seen" arrives shows the notice once more. The two requests are independent, so no
order of reads on the server rules it out.

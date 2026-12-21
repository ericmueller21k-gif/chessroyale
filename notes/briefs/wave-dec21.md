# The Dec 21 wave: many helpers at once (read with your own brief; where the two differ, this page wins)

Eric, Dec 21: "Apparently we have 2x usage and an extra reset gift from Anthropic. Go ahead and fire off all of these different as their own
chats [...] if you want to start up any more that were in the queue for anything, go ahead and start those too." So nobody waits for the
one before. Model claude-opus-5-6, effort high.

1. **Where you start:** the branch your prompt names, not main, and ignore "after X has merged". Champion jobs start from
   `claude/gallant-hamilton-laoi45`: main, the chromas so far (`CHROMAS`, `chromaLooks`), and `pronoun` and `line` in `CHAMPION_VOICES`.
   Never push to the branch you start from; push only your own.
2. **Primary and secondary.** The chromas helper is renaming each chroma's White and Black looks to primary and secondary, picked by the player and
   not by the side. Until that's in main, draw both looks as `chromaLooks` asks today and label them Primary and Secondary on your sheets.
   **Twelve chromas, not ten** (Eric, Dec 21): Royal (2%) and Stained Glass (1%) are coming from claude/chromas-two-more, built in the shared code. Your
   `chromaLooks` picks them up by itself: keep cloth, trim, cloak and wraps on keys of their own, never type "ten" or an odd, and redo your
   chroma sheet once they're in main.
3. **One owner for each shared thing; nobody else builds it.** The chromas and the swap: champion-chromas. She/her in texts: champions-7 (God Queen).
   The shop's Champions tab and the preview: champion-tab. The opening: champion-reveal. Buying, owning, wearing: champion-shop.
   Need a change to shared code (`champion-on.ts`, `champions.ts`'s functions, `GodKing.tsx`, the contract test's rules)? Ask the director first.
4. **Small, separate edits:** add your row at the end of each list, one line on god-king.md, your own files for the rest. Reformat nothing.
5. **Merge main** (never rebase) when the director says something landed, and once before you report.
6. **The mockup goes to the director the moment it's pushed:** Eric looks at every one. Carry on meanwhile.
7. **CI early (Eric, Dec 21: "we have 40 machines we should always be cranking out when we can").** As soon as your branch typechecks and does the job
   end to end, finished or not, push it, write a first PR body to your notes file and send the director "ready for CI" with the branch's full sha. The
   director opens a draft PR at once, and every push after that is tested on GitHub while you go on. Read its failures with
   notes/tools/ci-fail.sh. Push in useful steps, not every few minutes: a new push cancels the run before it. Say "done" when it's finished.
8. Report with send_message to session_01JuCWRvS8s1R844zXALBNfq: short, what's done, what's left, what you couldn't check.

**Before "ready for CI" (Dec 21, 23:13Z):** run `node e2e/ci-select.mjs unmapped origin/main`. Every new source file needs a place in `e2e/areas.json`, or the `unit` check fails before
its tests run (#1605).

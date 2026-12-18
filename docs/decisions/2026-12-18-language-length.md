# A translation may run longer; no box grows (Dec 18)

**Eric, Dec 18:** "Yeah, it can go longer as long as it doesn't throw anything off. Like, as long, you know, it can't like move the actual
container or just like break something, I guess. So maybe what it is if we know it's going to be longer than a certain amount that it was
before, we just have to run an extra check on it to see what the layout then looks like if it's like extra big, or we just have to shrink
the size of the text, I guess, for the container. Either way." He OK'd changing the guard the same day.

**What changed.** The character check no longer fails a longer translation: `longerKeys()` (`packages/app/src/i18n/longer.ts`, `LONGER_BY`
= a fifth) lists them for the layout check. The guard (`e2e/languages.spec.ts`) no longer fails text wider than its English: it fails a
box bigger than its English twin, anything reaching further out of its box, and anything holding more than fits. The keys each language
had left in English are translated, and the rewordings the old count forced are undone where the natural word now fits (ru События,
Скоро, Музыка, ПОМОЩЬ; de HILFE, Angemeldet; fr Clair and Sombre).

**Calls made.**
- *The fit is a small measuring component, not CSS.* CSS can't size a font to the length of its words, and most labels sit in boxes sized
  by their words (a button), so a container-relative font wouldn't stop the box growing. `Fit` measures once when its words change and
  once after a resize settles, against an English twin, and does nothing in English.
- *Smaller stays fine.* A box may be smaller than its English, and what that moves up or over is fine (Eric, Dec 17: "if it's shorter,
  that's fine"). So the guard checks growth and reach, not place: a place can only change when something before it shrank.
- *Sentences are reworded, never shrunk.* A smaller font in a paragraph reads as a mistake; two Russian sentences that wrapped onto a new
  line on phones were shortened (`settings.marksInfo`, `settings.emailUpdatesInfo`).
- *A label in a fixed box may wrap inside it* when the box doesn't grow (the brief's "no new wrap that grows the container"); `Fit` keeps
  its own labels on one line.
- *The threshold lives in `longer.ts`,* not `settings.ts`: it's a check's setting, used only by the tests, never by the game.

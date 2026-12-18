# A translation may run longer; no box grows (Dec 18)

**Eric, Dec 18:** "it can go longer as long as it doesn't throw anything off ... it can't like move the actual container or just like
break something ... or we just have to shrink the size of the text ... for the container." He OK'd changing the guard the same day.

**What changed.** The character count no longer fails a longer translation: `longerKeys()` (`packages/app/src/i18n/longer.ts`) lists
texts more than a fifth longer for the layout check. The guard (`e2e/languages.spec.ts`) fails a box bigger than its English twin,
anything reaching further out of its box, and anything holding more than fits. Words alone may be wider.

**Calls made.**
- The fit is `Fit`, a small measuring component: CSS can't size a font to its words when the box is sized by them.
- Smaller stays fine (Eric, Dec 17), so the guard checks growth and reach, not place.
- Sentences are reworded, never shrunk.
- A label in a fixed box may wrap inside it when the box doesn't grow.
- The threshold lives in `longer.ts`, not `settings.ts`: only the tests use it.

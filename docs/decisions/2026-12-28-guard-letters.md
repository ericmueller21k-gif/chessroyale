# The languages guard with GitHub's letters

The five languages' PR (#1879) was green on all 86 guard screens in a cloud session and red on 29 on GitHub.

- **27 were text sizes.** The session's browser starts with font hinting off and has fonts GitHub's image lacks, so its letters are narrower: one
  crate's line was 233 px there and 241 on GitHub. `scripts/github-letters/` runs the guard with GitHub's letters; `LETTERS=plain` runs it with
  the session's, as phones and Macs draw them. Both have to pass. `packages/app/src/i18n/README.md`.
- **Two were Chess Town and the dungeon's floor.** Nothing on them moved. They draw a frame all the time, GitHub's machines have no graphics
  chip, and three such pages at once left one look at the page waiting up to 11 s, so the guard's three quiet looks didn't fit their 15 s. The
  two screens now stop drawing once their map is up (`e2e/languages-places.spec.ts`). The guard itself is unchanged.
- **Fixed in the page:** a label in a `Fit` that also uses its button's padding made the button a px narrower than in English; the trade's Ready
  mark has a width of its own, as `✓` comes from whatever font the browser picks; the Forge's odds keep the rows English takes.

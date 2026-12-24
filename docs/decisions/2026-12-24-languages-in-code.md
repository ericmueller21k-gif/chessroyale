# The last English words in the code (Dec 24, 2026)

With German picked, a boss battle in play still showed English, because those words were written into the screens. They now come from the
languages' files, word for word as before.

- **The boss dock's lines** drop words on a narrow screen. Each language now marks its own with brackets, so its word order can differ.
- **Him and her:** `{champion|He|She}` holds both forms. A separate word for "him" can't be declined in Russian.
- **French "1er":** 1st has a key of its own, as "21st" ends differently in French. "{n}-day streak" now marks its count, for the plurals.
- **Scores** use the language's decimal mark (`dec`). A place on the 50 v 50's end page keeps its English width.
- **"Boss coin" is now "boss token"** in the claw machine, as everywhere else. It's the only English change.
- **The cause:** nothing stopped a new screen from having English written in it. `no-english.test.ts` now fails on it. What stays English on
  purpose (names, characters' speech, legal pages, testers' controls) is listed there.

Removed two pieces of `Crowd.tsx` that could never be drawn. `TowerScreen` in `Tower.tsx` isn't opened from anywhere (kept at Eric's word,
Nov 19), so its words weren't moved.

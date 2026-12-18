# The marks kept as type stay type on an iPhone (Dec 15, 2026)

- **Eric, Dec 4:** "We don't use any default emojis in our actual game." The stock emoji were replaced by our own drawings on Dec 11
  ([2026-12-11-stock-emoji-out.md](2026-12-11-stock-emoji-out.md)), which kept ▶ (buttons), ↩ (undo) and ™ as plain type.
- **What was left:** an iPhone draws ↩ and ▶ as its color emoji when the text's font lacks them, unless told otherwise (the reason
  Settings' sound list already writes its ▶ with a text selector). One rule now does it for the whole app: `:root { font-variant-emoji:
  text; }` in styles.css (Safari 17.5 and Chrome 131 on; older browsers ignore it). A player's typed emoji keeps its color, since a
  keyboard's emoji carries its own selector. Chrome on a computer already drew them as type, so nothing changes there.
- **Not changed:** the town's ♥ in Moo's line goes through the town's picture service, and a heart defaults to type, so it's left.
- **Check:** `packages/app/test/chat-emoji.test.ts`, "the marks kept as text are drawn as type on every phone".

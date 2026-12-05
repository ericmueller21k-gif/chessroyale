# Brief: quick boss-lane review of #1257 (banner face bundled, solid shadow; a line said once a visit; new lines)

Opus, effort high, read-only, about 30 minutes. Branch claude/folio-banner-lines; brief notes/briefs/folio-banner-lines.md; PR body
notes/pr-body-folio-banner-lines.md; stills notes/assets/banners-dec5/ (all on claude/director-notes). Eric's stills: notes/assets/eric-dec5/.
Check first, the director's worry: in face-before-after.png the "Now" REVISION looks less slanted than the Nov 29 FUNHOUSE!. Confirm the
bundled woff2 really is the italic (its OS/2 and fvar/stat, the @font-face `font-style: italic`, and that `.fb-text` asks for italic so no
device synthesizes or picks upright), and the weight matches the Nov 29 stills (Black vs Bold) by rendering both at one size. Then:
the filter shadow on every title (no text-shadow left on titles; Chrome unchanged), font loading (no fallback frame, the file cached by
the service worker), said.ts (visit start and end, the battle-entrance exception, the select stage, rematch, solo and online, nothing
a different device shows differently where it matters), the new lines against docs/rules/writing.md and each boss's voice, the boss kit.
Write notes/review-folio-banner-lines.md on claude/director-notes: verdict first, findings with severity, where and the fix. If a fix is
small and certain (a CSS line), say exactly what; don't push to the PR branch.

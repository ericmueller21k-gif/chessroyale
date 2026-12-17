# Ten online specs that never ran (Nov 29, 2026)

Job B's review: ten tests carried two "run it once" marks, the `@phone-only` tag (the desktop project drops it) and a
`test.skip` off the desktop (the phone project skips it), so neither project ran them, on CI or locally, since Nov 6. Eric's OK
("Yes", Nov 29: one is the "Hollow online" guard): the tag goes from nine, which keep their desktop skip and so run once, on the
computer, as written. All nine pass. The tenth, `maia.spec.ts:97`, fails on main (the checking device never loads Maia): its tag goes
with its fix. The rule is on `docs/areas/ops.md`: one mark, never both.

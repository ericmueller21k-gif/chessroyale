**Lane:** light (one test; nothing in the game changes).

`e2e/shop.spec.ts:2666` ("a copy that never trades says Not tradeable…") needed a second try on main's run of 48879d79.

**Cause:** the test gives a copy an etching by adding it to what the page reads from the server. Wearing the copy answers with the whole inventory too, and that answer went through without the etching. So the tile lost its etching about 60 ms after the tap, and the test, which finds the tile by its etching, only passed if it looked before that.

**Fix:** the answer to wearing it carries the same etching.

**Proof:** with the check made to wait 0.7 s after the answer, the old test fails on phone and computer, and the new one passes on both.

Checks changed: none removed. The test now also checks that wearing the copy answers 200.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq

# Brief: the shop's Champions tab, on display (Dec 21)

Fresh helper, after champion-chromas has merged. Opus, effort high. Lane: targeted (no coins, no server). New branch:
`git fetch origin main && git checkout -B claude/champion-tab origin/main`. Read `notes/briefs/rules-common.md`, docs/areas/shop.md (the shop's
tabs, `ShopPage`, the odds text), god-king.md ("Champions"), docs/rules/writing.md, .claude/LESSONS.md. First `node scripts/impact.mjs <files>`.

Eric, Dec 21 (voice note, word for word): "I like the idea better than being able to pick your champion. I think you should just buy. I think
it's totally random. It shows you which. It's an even distribution for the normal ones [...] Yeah, actually let's do this. So it's always
random, but you can never get, if you get one that you already have with the same color, then you get or it rolls again until you get one
that you don't. But I want it to be like, it's just a one button, like a champion, like a random champion for now at least. Maybe we'll open
it up later. So there's a champion tab in the shop now, and when you click on it, it shows. So if you click the champion tab, it would show
like the name, and then underneath it it would be like a transparent background, and then all it would show is like the standing animation,
and then like once in a while it does like a moving animation of all of them, so they're kind of like on display then, and then so like it
would show you the champion tab, and then one like purchasable thing kind of across the center top, like where it says like, one random
champion, one random with a random color, and then obviously the odds, they're like a little blue thing that says like show odds, which pulls
up like a container that shows all the odds for everything and the colored odds, and that can just be regular text. But then on that page it
should show, and then like you can tap to any champion to preview it, and then it gives you like a nice cool looking kind of like window that
you can tap like any of their abilities to see what it would look like. [...] So like when you click that tab though, just give it, it can
load for a second. Like I think that's fine. Like while it's loading, it should just say like loading, like loading champions if it needs a
minute to load it or a few seconds."

Do (the buy itself is the next brief, champion-shop.md; here its button is in its place, greyed, "Buying opens soon"):
1. **A "Champions" tab in the shop.** While it loads it says "Loading champions" and nothing else; it opens only when every figure is
   drawn and ready, so nothing pops in, shifts or drops a frame. No time cap.
2. **Across the center top, one thing to buy:** "One random champion" with "in a random color", its price, and a small blue "Show odds".
3. **Show odds** opens a container of plain text: each champion's chance (even: 1 in however many there are, worked out from the
   registry), each color's chance (from `CHROMAS`), and "If you already have that champion in that color, it rolls again until you get one
   you don't have." The numbers come from the data, never typed in.
4. **Every champion on display:** his name, and under it his figure with no box behind him, standing in his idle; now and then one of
   them does a move, one at a time, at random. In his own look. The God King isn't here (he's free and never in the roll).
5. **Tap a champion: a preview window** that looks good on a stage of its own: he stands large, with a button for each thing he does, in
   players' words (his strike, playing a move, the Last Stand, taking the blows, falling, getting up). A tap plays it with his sounds; a
   tap on another cuts to it. Back or a tap outside closes it, one step (Eric's rule on Back).
6. **Animate only what's on screen,** stop when the tab is left or the page is hidden, and honor reduced motion.

**Mockup first:** the tab and the preview at phone 390 x 844 and laptop 1536 x 730, plus a short video of the display, to
`stills/champion-tab`; report it to the director and carry on. Then every key size for the tab, the odds and the preview, each cell checked.
Prove: typecheck, one e2e (loading, display, odds text equals the data, preview plays, Back), `@perf` on the tab once, `impact.mjs --diff`.
Push; PR body (36 lines at most) to notes/pr-body-champion-tab.md on claude/director-notes; report to the director
(session_01JuCWRvS8s1R844zXALBNfq) with send_message. About 2 hours.

Eric, Dec 21, on the two colors of each chroma: "I don't think what color you plan [play] matters [...] when you do have a chroma like that, you
can alternate between, like, we'll just call it like primary and like secondary color, and you can just like tap to swap it or something".
So the preview window has one "Swap colors" button: a tap changes him between his primary and secondary color, on the spot, mid-move or not.
The display shows everyone in his primary.

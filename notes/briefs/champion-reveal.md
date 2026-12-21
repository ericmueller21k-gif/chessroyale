# Brief: opening a champion, the big pawn lifted off him (Dec 21)

Fresh helper, after champion-chromas has merged. Opus, effort high (animation, light, sound). Lane: targeted (no coins, no server: it takes
a champion and a color and plays). New branch: `git fetch origin main && git checkout -B claude/champion-reveal origin/main`. Read
`notes/briefs/rules-common.md`, docs/areas/shop.md (the crate opening: its beam, rays, tier light, stings, timings, how it stays smooth),
god-king.md ("Champions"), .claude/LESSONS.md. First `node scripts/impact.mjs <files>`.

Eric, Dec 21 (voice note, word for word): "so when you do open one [heard as "OneNote"], it should also be like a cool open animation. Maybe
it's like a big pawn shape, and then it gets like, it's like all it's like a pawn that basically is hollowed out on the inside, like a big
one. So then it's like almost like it gets pulled off from its base, and then it's like reveals, like, you know, like a serving dish kind of
like style. And then like when you pull it off, then the champion is underneath it, and then that's like the reveal or whatever. But it
should have like some cool lighting and animation and stuff, and then when you reveal it, it should like, the champion should like move and
like make one of its noises and stuff."

The beats (the director's reading; better timing is yours to find):
1. **The big pawn** stands on its base on a dark stage, a spotlight on it. It's hollow: a thin line of light shows where body meets base.
2. **It stirs:** a rattle or two, light leaking brighter from the seam, a low build of sound.
3. **It's pulled off its base,** straight up and away like the lid of a serving dish, its hollow inside seen as it goes. Light and a little
   smoke spill out from under it, in the color's own light (its hex; Opal, Oceanic and Pearl both tones, Inferno embers).
4. **The champion is on the base,** first a dark shape against the light, then lit: he does his entrance or a strike and makes his own noise
   (his sound pack), then stands idle.
5. **His name, the color's name and its chance** come up under him, and a Done button. The rarer the color, the bigger the light (reuse
   the crate opening's power by rarity). About 4 to 5 seconds; a tap skips to the end. Reduced motion: a plain fade.

Reuse the crate opening's light, stings and helpers before writing new (Eric: simple beats flashy). Everything loads and draws before the
first beat; no dropped frame. The pawn is our own pawn's shape. He must be whole on screen at every size, at his real size against nothing else.
A test way to play it: testers' Settings, and `?champion-open=<champion>:<color>`.

**Mockup first:** a video with sound (phone 390 x 844) of one common and one rare color, plus a strip of its key frames, to
`stills/champion-reveal`; report it to the director and carry on. Then every key size at the pawn, the lift and the end, each cell checked.
Prove: typecheck, one e2e (plays, skips, ends on the right champion and color), `@perf` on it once, `impact.mjs --diff`. PR body to
notes/pr-body-champion-reveal.md; report to the director (session_01JuCWRvS8s1R844zXALBNfq) with send_message. About 2 hours.

Eric, Dec 21, on the two colors of each chroma: "I don't think what color you plan [play] matters [...] when you do have a chroma like that, you
can alternate between, like, we'll just call it like primary and like secondary color, and you can just like tap to swap it or something".
So the reveal shows him in his primary color.

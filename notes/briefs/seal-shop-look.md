# The seal's shop: an RPG shop page, not a menu (mockups first)

Model Opus, effort **high** (design and layout). Branch `claude/seal-shop-look` from `claude/tower-shop-tickets` (PR #1276), or from `main`
once #1276 merges. Mockups first; build only the direction Eric picks.

## Eric, Dec 5 (about #1276's card)
"The shop itself should look more like a traditional ... in-game RPG style shop. ... we can actually reuse, I think, the blue shop style
for this one. Or we can even keep the same color schemes you have here. ... maybe try a whole unique, different approach to what the shop
looks like. I don't think it's, like, bad this way, like it could ship this way ... I almost want it to ... feel ... not like a menu item,
but like an actual shop page."

## Do
1. Find what Eric means by "the blue shop style": look at every shop card and shop page in the game (the boss homes' Shopkeeper cards,
   the Shop tab, the crate pages, `docs/areas/shop.md`, `docs/areas/town-square.md` "Inside a shop") and name the one you think he means.
2. Mock up **three directions** for the seal's shop, each a real screen at phone size (390 x 844) and one computer still:
   - **A:** in the blue shop style you found.
   - **B:** #1276's colors, laid out as an RPG shop: the seal's portrait and a speech line at the top, wares on shelves or in a grid of
     item slots with icons and price tags, your tickets in a corner purse, a selected item's details below, a Buy button.
   - **C:** your own different idea (Eric: "a whole unique, different approach").
   Item icons can be simple placeholders drawn in code (the real item icons are a later job). Keep "Coming soon" and "Unlocks after
   floor N" greyed (nothing hidden), and keep Talk.
3. Push the stills to `claude/director-notes` under `notes/assets/seal-shop-look/` with a README (one line each) and report. Then wait:
   the director sends Eric's pick, and you build it (all key sizes, the battle-tower e2e spec, a short decision note).

Keep it light: CSS and markup over new logic (CLAUDE.md, "Simple beats flashy"). Commit messages end only with
`Claude-Session: <your session URL>`. Don't open a PR.

## Eric's pick (Dec 5, 23:40 UTC)
"B FOR THE SEAL IS CLEAN, why the talk button? Id make the buy for x in the center in the bottom card, remove talk it seems pointless?"
Build **B**. In the bottom card, "Buy for N" is centered alone; **remove the Talk button** from the shop page. His lines stay in his
speech bubble at the top (tapping the seal shows his next line, director's call), so nothing he says is lost.

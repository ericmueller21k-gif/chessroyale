import re
def sub(p,pairs):
    s=open(p).read()
    for a,b in pairs:
        assert s.count(a)==1,(p,a[:60],s.count(a)); s=s.replace(a,b)
    open(p,'w').write(s)
sub('packages/app/src/screens/Legal.tsx',[("""              Anything you agree to outside HunChess for a trade, such as money, is between you and the other player. We aren't part of
              it, we can't see it, and we can't refund or reverse it.""","""              Selling items for real money isn't allowed. Anything you agree to outside HunChess is between you and the other player. We
              aren't part of it, we can't see it, and we can't refund or reverse it."""),
 ("a deal made outside\n            the game is the players' own. Until then, the line before it. docs/decisions/2026-12-16-friend-trades.md.)","a deal made outside\n            the game is the players' own. Selling them for money isn't allowed (Eric, Dec 25). Until then, the line before it.\n            docs/decisions/2026-12-16-friend-trades.md, 2026-12-25-no-selling-items.md.)")])
sub('packages/app/src/handbook/content.ts',[("- **Anything you agree to outside HunChess, such as money, is between you and the other player.** We can't see it, and we can't refund or reverse it, even if they don't keep their side.","- **Selling items for real money isn't allowed.** Anything you agree to outside HunChess is between you and the other player. We can't see it, and we can't refund or reverse it, even if they don't keep their side.")])
sub('packages/app/test/handbook.test.ts',[("Anything you agree to outside HunChess, such as money, is between you and the other player. We can't see it, and we can't refund or reverse it","Selling items for real money isn't allowed. Anything you agree to outside HunChess is between you and the other player. We can't see it, and we can't refund or reverse it"),
 ("\"is between you and the other player. We aren't part of it, we can't see it, and we can't refund or reverse it.\"","\"Selling items for real money isn't allowed. Anything you agree to outside HunChess is between you and the other player. We aren't part of it, we can't see it, and we can't refund or reverse it.\"")])

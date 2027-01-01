def sub(p,pairs):
    s=open(p).read()
    for a,b in pairs:
        assert s.count(a)==1,(p,a[:60],s.count(a)); s=s.replace(a,b)
    open(p,'w').write(s)
N="2026-12-25-no-selling-items.md"
sub('docs/areas/shop.md',[("Any money is between\n  them, off our site. Kept","Selling items for\n  money isn't allowed ([Dec 25](../decisions/"+N+")). Kept")])
sub('reports/random-items-rules.md',[
 ("What the terms then say about selling items for money is Eric's open decision (the trades section below).","Eric decided on December 25 that the terms ban selling items for money (the trades section below)."),
 ("Nothing yet. The choices are in the next section | Open, before trades |","The ban stays: selling items for real money isn't allowed ([the note](../docs/decisions/"+N+")) | Decided December 25 |"),
 ("his call, and it isn't settled.** Trades are off, so nothing has to be decided now.","his call, and he made it on December 25: keep the ban** ([the note](../docs/decisions/"+N+"))."),
 ("(written now)","(written on December 16, replaced on December 25)")])
s=open('reports/random-items-rules.md').read()
i=s.index("The version written for trades replaces it with"); print(s[i-250:i+420])
sub('docs/decisions/2026-12-23-random-items-rules.md',[("**Before trades open, Eric's open decision:** whether","**Decided Dec 25: the terms ban it ([note]("+N+")).** The question was whether")])
open('docs/decisions/'+N,'w').write("""# Selling items for real money isn't allowed (Dec 25, 2026)

Eric, Dec 25, asked whether the terms should ban players from selling items to each other for real money: "Yes we can just say it's not
allowed, but not say we are going to ban you or anything, if they do it on their own methods it's outside our control".

- **The terms and the Handbook's Trades section** now say: "Selling items for real money isn't allowed. Anything you agree to outside
  HunChess is between you and the other player." Both show once `TRADES.enabled` is on, as before.
- **No punishment is named beside it**, as he asked. The terms' general line about accounts that break them is unchanged.
- **This replaces** his Dec 14 wish that players could sell items off our site. Why: he wants coin sales and trades both on at the
  opening, and paid random items that players can sell for cash are the center of New York v. Valve
  ([the report](../../reports/random-items-rules.md)).
- The confirm step's line in a trade already fits, so it stays.
""")

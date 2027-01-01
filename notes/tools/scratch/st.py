p='notes/STATUS.md'; s=open(p).read(); k="- **Random items rules** are done"
b="""- **06:28Z Dec 25: SIGN-UP IS READY: #1762 at 84b5bc99e, 2,159 passed, 0 failed, 2 retries with their cause read (tests' own: folio.spec.ts:103's player mated him before the fold; squads-play.spec.ts:728 measured the party card mid-slide; both being fixed in a test-only PR).** It waits ONLY for Eric's `PASSWORD_KEY`. Main's run on 332353159 (trade rules): 2,149 passed, 0 failed, 0 flaky. When he says the key is in: fits.sh, ready_for_review, merge, live look (sign-up page on phone and computer, Russian landing), then `notes/briefs/trade-check-in.md` and the translators' lists.
"""
assert k in s; s=s.replace(k,b+k,1); open(p,'w').write(s)

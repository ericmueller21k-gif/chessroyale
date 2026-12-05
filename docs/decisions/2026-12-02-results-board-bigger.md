# The result page's review board fills its column on a computer (Dec 2, 2026)

Eric, Dec 2, on a computer: "Why is this board so small ... is it because there's something missing? ... if not, that board should be
noticeably bigger so it doesn't look as ugly." Nothing was missing: the review's column only ever holds the review. Its board was capped
at 680 px ("about double" the phone's, set when the page was the 1100 px column), and the page has since grown to the whole window.

What changed (`styles.css`, a computer's boss result): no cap. The board is as wide as its column or the window's height less 200 px (the
heading, the stepper, Est. rating, two lines of caption and the page's padding; 234 with a brilliant line), so 880 px at 1920 × 1080 and
1240 at 2560 × 1440. The caption keeps two lines' height, so stepping never changes the column's height; the result's column sits in the
middle beside the now taller review. The call: two caption lines cost 16 px of board on a short window (400 at 1280 × 600, was 416),
since a solo caption wraps to two lines below about 650 px and would have scrolled. Check: `e2e/boss-review.spec.ts`, at 1920 × 1080.

# A champion's words pop in clear of a teammate (Jan 1, 2027)

Main's whole run on #2014 had two tests that needed a second try. One was real: in a 900 x 700 window, a party of four's champion speaks right above a teammate, and the bubble's pop-in starts 6 px low, so its last step lay 1 to 2 px over them for about 50 ms.

- **Fixed in the game:** where there's less room than that, the pop-in starts no lower than the gap there is (`dip`, `speech-place.ts`; `--pop-dip`, `styles.css`). Every other bubble pops in as before.
- **The Hidden Boss's heart cut** (`recluse.spec.ts`, a retry on #2016): the test timed his wind-up from the first frame it saw, and a busy machine showed the first one 230 ms in. It now reads how far the wind-up is from the glint itself, so the same rule holds (it takes at least 0.6 of `windMs`) however many frames are left out.

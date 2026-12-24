# A translated power banner is sized in its own font (Dec 24)

From the review of the languages work, before the Russian boss texts go in.

- **The miss:** a power banner measures its title and picks the size that fits. It asked whether its fonts were in without saying which
  words, so only the Latin files were asked about. A Russian title was measured in the phone's fallback, and once its own letters came it
  ran past its share of the banner (43.4 of 42 hundredths in the test).
- **Now** it asks with the title and the boss's name, and sizes them again once their files are in.
- **Fetched ahead:** a page in Russian loads the banners' Russian letters after it has loaded, as every page does the Latin ones. English
  loads what it did before.
- **Checks:** two in `e2e/banner-time.spec.ts`. The first swaps one English title for a Russian one, so it doesn't need the translation.

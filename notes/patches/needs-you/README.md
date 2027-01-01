# "Needs you" and the contact form: where everything is (Jan 1, 04:40Z)

Checked by rebuilding each local branch from what's on GitHub. The trees match.

| Local branch | Where it is on GitHub |
| --- | --- |
| `local/needs-you` (`1b6edc811`) | PR #2006, `claude/fairplay-runs-itself` at `5b7305890` |
| `local/needs-chat-reports` (`b02e6895d`) | The same PR. Also `contact-1`, `-2` and `-3.patch`, in that order on main `7c90a04da` |
| `local/contact-fixes` (`f3fd72386`) | The same PR |
| `local/needs-control` (`b587108fa`) | `control-needs-rows.patch`. Not reviewed yet |
| `local/review-closes` (`cde271fe2`, `9f9591ccf`) | `review-closes.patch`, on `500e16f13` (in `claude/fair-reviews`) |

**Putting `control-needs-rows.patch` on:** it applies to main `fcfc134ec` with #2006 merged in. That merge has one conflict, the imports in `alerts.ts`. Keep both:
`import { fairPlayDigest, noEmails } from "./admin.ts";` and `import { needsDigest } from "./needs.ts";`. Then `git apply --unidiff-zero`.

**Not built yet:** the last look's leftovers A, B and C, the comment at `alerts.ts:425`, and the alert's count of deleted accounts. The reviewer's probes are on
`review/contact-form` (`44af2ea14`).

**In this folder** (names and messages are made up; the scripts have this container's paths in them):
- `mockup/`: what drew the mockup's stills (the stills are on `stills/contact-form`).
- `real/`: what drew the built pages. `sheet.png` and `dark.png` are /contact; the three `.html` files are the admin pages.
- `bank.mts`: counts searches a move, for `notes/anticheat/by-itself.md`. `plan.mts`: the query plan for closing reviews.
- `pw.config.mts`: runs a browser test in a cloud container.

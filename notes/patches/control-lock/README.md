# claude/control-lock: what wasn't on a branch (saved Jan 1, 2027)

The guard itself is all pushed: `claude/control-lock` at `78be1dc1bc4dc2d44f4bf2c89d9339da38db4cc1`, PR #2004.

- **`0001-control-frame.patch`**: lets the Control Room's address show the game in a frame, for Change a page. Base: `78be1dc1b`. Apply with
  `git am`. It was the local branch `local/control-frame` (`2e51414c4`). The earlier `cbaea75b6` is replaced by it: its other edit, the words
  about a "note", is already in `78be1dc1b`. The director also has these edits by message, for part 3.
- **`check-frame.cjs`**: the browser check of that patch, every site faked locally, nothing live asked. `node check-frame.cjs "<the app's policy>"`;
  the policy is what `appCsp([])` in `packages/server/src/security-headers.ts` returns. Expected: control framed, the two others refused.

**Not written yet**, the review's two nits:
1. Adding a device whose passkey is already stored answers a 500. `addDevice` in `control-passkeys.ts` needs the sentence `setUp` has for it.
2. `DEPLOY.md`, "The Control Room", step 6: a USB security key has to be added from the phone first, before a computer without Bluetooth can use it.

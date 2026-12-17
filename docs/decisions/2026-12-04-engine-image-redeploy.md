# The engine server's new image (Dec 4, 2026)

- #1246 changed `engine/server.mjs`: the container now skips a search whose turn comes after its caller stopped waiting. The image
  is pinned by digest, so merging didn't reach production (the delta review's E3).
- The director built `engine/` from main at 7956f56b with Docker in a session, checked it with `engine-container.test.ts`
  (`ENGINE_IMAGE`, both tests pass), and pushed it as `chessroyale-engineserver:dec4-skip`
  (`sha256:82b93cad…9de5ab`). This change pins that digest. The container rolls out at the next deploy.

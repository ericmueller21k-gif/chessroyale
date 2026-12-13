/**
 * Saves a game's PGN as a file (Eric, Dec 13: "download the move list ... however normal chess sites read chess";
 * docs/decisions/2026-12-13-pgn-download.md): the 1 v 1 end page builds it from the game's moves here (chess's gamePgn); the match
 * history's rows link to the server's copy (`/api/1v1/games/<id>.pgn`).
 */
export function savePgn(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/x-chess-pgn" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // (Let the save begin before the address goes.)
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** The match history's link to one of your games' PGN (the server answers only its players). */
export const pgnHref = (game: string) => `/api/1v1/games/${encodeURIComponent(game)}.pgn`;

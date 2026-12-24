/**
 * The board keeper's list (the town shop, Dec 12; the mockup Eric approved Nov 28): his card, in the middle of the room, a list of his
 * fifteen boards (core's BOARD_SKINS: the seven rank boards, the five basics, then since Dec 19 the three winter boards), each with its
 * colors, its name, a line and one button: its price to buy, "Put on" for one you own, "✓ On" (greyed) for the one on your boards. A rank
 * board you haven't reached is greyed with "Reach <Rank> to buy"; a winter board, until you've beaten Santa, greyed with "Complete the
 * Holiday Dungeon to unlock" (Eric, Dec 19); short of coins, greyed with how many more you need; a guest, greyed with "Make a free account
 * to buy". Your coins at its top right.
 *
 * Buying asks first ("Buy the Walnut board for 150 coins?"), then says it's yours, with Put on (Eric, Dec 12: "what it should look like
 * when you actually purchase"): both over the list, the list's size kept. A tap on a board's colors or name opens its preview over the
 * list: the Italian on a loop on the game's own board (BoardPreview.tsx, a chunk of its own, "Loading preview…" in its place while it
 * loads). The server checks everything again: its price, the rank, the win against Santa, the coins (accounts.ts buyItem).
 */
import { useEffect, useState } from "preact/hooks";
import { BOARD_SKINS, boardFrame, boardItemId, canBuyBoard, reachLine, type BoardSkin } from "@chessroyale/core";
import { account, beatSantaOf, boardOn, buyBoard, itemPrice, limitedGuest, onAccountChange, peakTierOf, putOnBoard } from "../account.ts";
import { OnTop } from "../back-steps.ts";
import { Coin } from "../components/Coin.tsx";
import { chunk } from "../stale.ts";
import "./board-keeper.css";

/** "the Walnut board", "the Gold Board". */
const theBoard = (b: BoardSkin) => `the ${b.rank ? b.name : `${b.name} board`}`;
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** What a board's row says and offers now. */
export interface BoardRow {
  board: BoardSkin;
  item: string;
  price: number;
  /** "buy", "on" (Put on), "worn" (✓ On), or greyed: "rank" (a rank not reached), "dungeon" (a winter board, Santa not beaten), "short", "guest". */
  state: "buy" | "on" | "worn" | "rank" | "dungeon" | "short" | "guest";
  line: string;
}
/**
 * Each board's row, from what the account holds (`coins`, `owned`, the board `worn`, the best rank ever `peak`, whether it has beaten Santa
 * `santa`, a `guest`).
 */
export function boardRows(a: { coins: number; owned: readonly string[]; worn: string | null; peak: string | null; santa: boolean; guest: boolean }): BoardRow[] {
  return BOARD_SKINS.map((board) => {
    const item = boardItemId(board.id);
    // (The price the server last said, where it refused this page's own: account.ts itemPrice.)
    const price = itemPrice(item);
    const base = { board, item, price };
    if (a.owned.includes(item)) return a.worn === item ? { ...base, state: "worn", line: "On your board" } : { ...base, state: "on", line: "Yours" };
    // (A winter board says how to unlock it to a guest too: the dungeon comes before the account's buy.)
    if (board.unlock === "santa" && !a.santa) return { ...base, state: "dungeon", line: reachLine(board) };
    if (a.guest) return { ...base, state: "guest", line: "Make a free account to buy" };
    if (!canBuyBoard(board, a)) return { ...base, state: "rank", line: reachLine(board) };
    if (a.coins < price) return { ...base, state: "short", line: `You need ${price - a.coins} more coins` };
    return { ...base, state: "buy", line: board.rank ? `${board.rank}'s colors` : board.unlock ? "A winter board" : "A basic board" };
  });
}

/** A board's colors: four by four of its squares, in its frame (core boardFrame, as on the board). */
export function Swatch({ board }: { board: BoardSkin }) {
  return <span class="bk-swatch" aria-hidden="true" style={{ "--l": board.light, "--d": board.dark, "--e": boardFrame(board) }} />;
}

type Preview = typeof import("./BoardPreview.tsx");

export function BoardKeeper({ close }: { close: () => void }) {
  const [, changed] = useState(0);
  useEffect(() => onAccountChange(() => changed((n) => n + 1)), []);
  const shop = account().profile?.shop;
  const coins = shop?.coins ?? 0;
  const rows = boardRows({ coins, owned: shop?.owned ?? [], worn: boardOn(), peak: peakTierOf(), santa: beatSantaOf(), guest: !account().profile || limitedGuest() });
  /** The buy asked about, the one just bought, the board previewed (by its id). */
  const [ask, setAsk] = useState<string | null>(null);
  const [got, setGot] = useState<string | null>(null);
  const [view, setView] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  // (The preview's chunk, loaded the first time one opens.)
  const [P, setP] = useState<Preview | null>(null);
  useEffect(() => {
    if (view && !P) void chunk(import("./BoardPreview.tsx")).then(setP, () => setMsg("The preview didn't load. Try again."));
  }, [view, P]);
  const rowOf = (id: string | null) => rows.find((r) => r.board.id === id) ?? null;
  const asked = rowOf(ask);
  const bought = rowOf(got);
  const shown = rowOf(view);

  const buy = async (r: BoardRow) => {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      await buyBoard(r.item);
      setAsk(null);
      setGot(r.board.id);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "That didn't go through. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const putOn = async (r: BoardRow) => {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      await putOnBoard(r.item);
      setGot(null);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "That didn't go through. Try again.");
    } finally {
      setBusy(false);
    }
  };
  /** A row's button: its price (to buy, or greyed), Put on, or ✓ On (greyed). */
  const act = (r: BoardRow, wide = false) =>
    r.state === "on" ? (
      <button type="button" class="bk-act bk-put" disabled={busy} onClick={() => void putOn(r)}>
        Put on
      </button>
    ) : r.state === "worn" ? (
      <button type="button" class="bk-act bk-worn" disabled>
        ✓ On
      </button>
    ) : (
      <button type="button" class="bk-act bk-price" disabled={busy || r.state !== "buy"} aria-label={`Buy for ${r.price} coins`} onClick={() => (setMsg(""), setAsk(r.board.id))}>
        {wide && "Buy · "}
        <Coin size={16} />
        {r.price}
      </button>
    );

  return (
    <div class="bk">
      <p class="bk-coins" aria-label={`${coins} coins`}>
        <Coin size={18} />
        {coins}
      </p>
      <div class="bk-body">
        <ul class="bk-list" aria-label="Boards">
          {rows.map((r) => (
            <li key={r.board.id} class={`bk-row bk-${r.state}`} data-board={r.board.id} data-state={r.state}>
              <button type="button" class="bk-look" aria-label={`Preview ${r.board.name}`} onClick={() => (setMsg(""), setView(r.board.id))}>
                <Swatch board={r.board} />
                <span class="bk-text">
                  <strong>{r.board.name}</strong>
                  <span class="bk-line">{r.line}</span>
                </span>
              </button>
              {act(r)}
            </li>
          ))}
        </ul>
        {/* The preview over the list: the game's board, its colors, the Italian on a loop. */}
        {shown && (
          <div class="bk-over bk-preview" data-preview={shown.board.id}>
            <OnTop close={() => setView(null)} />
            {P ? <P.BoardPreview board={shown.board} /> : <div class="bk-loading">Loading preview…</div>}
            <p class="bk-name">
              <strong>{shown.board.name}</strong>
              <span class={`bk-line bk-${shown.state}`}>{shown.line}</span>
            </p>
            <div class="bk-buttons">
              {act(shown, true)}
              <button type="button" class="bk-act" onClick={() => setView(null)}>
                Back
              </button>
            </div>
          </div>
        )}
        {/* Buying: the question first. */}
        {asked && (
          <div class="bk-over bk-pop" role="alertdialog" aria-label="Buy">
            <OnTop close={() => !busy && setAsk(null)} />
            <Swatch board={asked.board} />
            <p class="bk-pop-text">
              Buy {theBoard(asked.board)} for {asked.price} coins?
            </p>
            {msg && <p class="bk-msg">{msg}</p>}
            <div class="bk-buttons">
              <button type="button" class="bk-act bk-yes" disabled={busy || asked.state !== "buy"} onClick={() => void buy(asked)}>
                Buy
              </button>
              <button type="button" class="bk-act" disabled={busy} onClick={() => setAsk(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
        {/* Bought: it's yours, the coins it took gone from the count, and Put on. */}
        {bought && (
          <div class="bk-over bk-pop" role="alertdialog" aria-label="Bought">
            <OnTop close={() => !busy && setGot(null)} />
            <Swatch board={bought.board} />
            <p class="bk-pop-text">{cap(theBoard(bought.board))} is yours.</p>
            <p class="bk-pop-sub">You have {coins} coins left.</p>
            {msg && <p class="bk-msg">{msg}</p>}
            <div class="bk-buttons">
              <button type="button" class="bk-act bk-yes" disabled={busy || bought.state !== "on"} onClick={() => void putOn(bought)}>
                Put on
              </button>
              <button type="button" class="bk-act" disabled={busy} onClick={() => setGot(null)}>
                Done
              </button>
            </div>
          </div>
        )}
        {msg && !asked && !bought && <p class="bk-msg bk-msg-low">{msg}</p>}
      </div>
      <button type="button" class="town-btn" onClick={close}>
        Close
      </button>
    </div>
  );
}

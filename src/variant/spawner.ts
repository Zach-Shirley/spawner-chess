// SPAWNER CHESS. Pieces that eat can spawn: a piece that captures is "fed", and a fed piece may
// spend a later turn making a smaller piece on an empty square beside it.
import { defineVariant, squareName, type Board, type GameState, type Move, type Piece, type PieceKind, type Player } from "../engine";

// Which rule decides who may spawn. Only the chosen one ships; the others are kept so the
// measurements in RESULTS.md can be repeated (tools/arena.ts).
//   fed      a piece may spawn once after each capture it makes
//   half     each officer may spawn once in its life, standing in the enemy half
//   deep     the same, but standing on the last three ranks
//   anywhere the same, but anywhere
export type SpawnRule = "fed" | "half" | "deep" | "anywhere";
export type SpawnExtra = {
  // fed: ids that may spawn now. Other rules: ids that already have, plus everything newborn.
  marked: string[];
  born: number;
};

// One step down the ladder. Kings and pawns spawn nothing.
export const CHILD: Partial<Record<PieceKind, PieceKind>> = { queen: "rook", rook: "bishop", bishop: "knight", knight: "pawn" };
const AROUND = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]] as const;
export const isSpawn = (move: { tag?: string }) => move.tag === "spawn";

export function ready(state: GameState<SpawnExtra>, piece: Piece, row: number, rule: SpawnRule): boolean {
  if (!CHILD[piece.kind]) return false;
  const marked = state.extra.marked.includes(piece.id);
  if (rule === "fed") return marked;
  if (marked) return false;
  const rank = piece.player === "white" ? 8 - row : row + 1;
  return rank >= (rule === "half" ? 5 : rule === "deep" ? 6 : 1);
}

// Pawns can't be born on either end row, nor one step from promoting.
const pawnMayStand = (player: Player, row: number) => {
  const rank = player === "white" ? 8 - row : row + 1;
  return rank >= 2 && rank <= 6;
};

function placeChild(state: GameState<SpawnExtra>, move: Move): Board {
  const board = state.board.slice();
  board[move.to.row] = board[move.to.row].slice();
  board[move.to.row][move.to.col] = { id: `n${state.extra.born + 1}`, player: move.player, kind: CHILD[move.pieceKind]! };
  return board;
}

export const makeSpawner = (rule: SpawnRule) =>
  defineVariant<SpawnExtra>({
    id: "spawner-chess",
    name: "Spawner Chess",
    tagline: "Foundry Chess",
    summary: "Chess where a capture feeds a piece, and a fed piece can spawn a smaller one.",
    rules: [
      { title: "Capture to feed", text: "A queen, rook, bishop or knight that captures anything is fed. A small red badge on the piece shows what it can spawn. Pawns and kings are never fed." },
      { title: "Spend a turn to spawn", text: "On any later turn, a fed piece may spawn instead of moving. It stays where it is and a smaller piece appears on an empty square touching it. It can wait as long as you like, but it's lost if the piece is captured first." },
      { title: "One step smaller", text: "A queen spawns a rook, a rook spawns a bishop, a bishop spawns a knight and a knight spawns a pawn." },
      { title: "One spawn per meal", text: "Spawning uses the meal up. The next capture feeds the piece again, and captures don't stack. New pieces can capture, get fed and spawn too." },
      { title: "Where pawns can appear", text: "Not on either end rank, and not one step from promoting. A new piece may block a check or give one." },
      { title: "How to do it", text: "Tap a fed piece to move it. Tap it again, or press Spawn, to see where the new piece can go." }
    ],
    credit: "An original variant by Foundry. Checkmate still wins. The first few captures decide a lot, so guard your pieces.",
    initExtra: () => ({ marked: [], born: 0 }),

    pieceMoves(state, piece, from, std, options) {
      const moves = std.pieceMoves(state, piece, from, options);
      if (options.tacticalOnly || !ready(state, piece, from.row, rule)) return moves;
      const child = CHILD[piece.kind]!;
      for (const [dr, dc] of AROUND) {
        const row = from.row + dr, col = from.col + dc;
        if (row < 0 || col < 0 || row > 7 || col > 7 || state.board[row][col]) continue;
        if (child === "pawn" && !pawnMayStand(piece.player, row)) continue;
        moves.push({ id: `+${squareName(from)}${squareName({ row, col })}`, pieceId: piece.id, pieceKind: piece.kind, player: piece.player, from, to: { row, col }, captures: [], tag: "spawn" });
      }
      return moves;
    },

    // A spawn leaves the parent where it is, so king safety is judged with the child on the board.
    isLegal(state, move, std) {
      if (!isSpawn(move)) return std.isLegal(state, move);
      return !std.isInCheck({ ...state, board: placeChild(state, move) }, move.player);
    },

    applyMove(state, move, std) {
      const { extra } = state;
      if (isSpawn(move)) {
        const born = extra.born + 1;
        const marked = rule === "fed" ? extra.marked.filter((id) => id !== move.pieceId) : [...extra.marked, move.pieceId, `n${born}`];
        return {
          ...state,
          board: placeChild(state, move),
          currentPlayer: move.player === "white" ? "black" : "white",
          enPassant: null,
          halfmoveClock: 0,
          fullmoveNumber: state.fullmoveNumber + (move.player === "black" ? 1 : 0),
          status: { phase: "playing", check: false, message: "" },
          extra: { marked, born }
        };
      }
      const next = std.applyBoardMove(state, move);
      if (rule !== "fed" || !move.captures.length) return next;
      const gone = move.captures.map((capture) => capture.pieceId);
      const kind = move.promotion ?? move.pieceKind;
      let marked = extra.marked.filter((id) => !gone.includes(id));
      if (CHILD[kind] && !marked.includes(move.pieceId)) marked = [...marked, move.pieceId];
      if (marked.length !== extra.marked.length || marked.some((id, i) => id !== extra.marked[i])) return { ...next, extra: { ...extra, marked } };
      return next;
    },

    // Too little material to mate means something else here: a fed knight can still make a pawn,
    // and any capture feeds. Only a lone unfed bishop or knight, or two bare kings, is hopeless.
    outcome(state, context, std) {
      const result = std.outcome(state, context);
      if (result?.reason !== "insufficient-material") return result;
      const officers = state.board.flat().filter((piece) => piece && piece.kind !== "king");
      if (officers.length <= 1 && !officers.some((piece) => state.extra.marked.includes(piece!.id))) return result;
      if ((state.positionCounts[std.positionKey(state)] ?? 0) >= 3) return { winner: null, reason: "threefold-repetition", message: "Draw by threefold repetition" };
      if (state.halfmoveClock >= 100) return { winner: null, reason: "fifty-move", message: "Draw by the fifty-move rule" };
      return null;
    },

    positionKeyExtra(state) {
      let key = "";
      state.board.forEach((row, r) => row.forEach((piece, c) => {
        if (piece && CHILD[piece.kind] && state.extra.marked.includes(piece.id)) key += squareName({ row: r, col: c });
      }));
      return key;
    },

    // A spawn that is ready is worth part of the piece it would make.
    evaluate(state, me, std) {
      let bonus = 0;
      state.board.forEach((row, r) => row.forEach((piece) => {
        if (!piece || !CHILD[piece.kind]) return;
        if (ready(state, piece, r, rule)) bonus += std.pieceValue(CHILD[piece.kind]!) * (piece.player === me ? 0.45 : -0.45);
      }));
      return std.evaluate(state, me) + bonus;
    },

    notation: (_state, move, san) => (isSpawn(move) ? `${{ queen: "Q", rook: "R", bishop: "B", knight: "N", pawn: "", king: "K" }[move.pieceKind]}${squareName(move.from)}+${{ rook: "R", bishop: "B", knight: "N", pawn: "", queen: "Q", king: "K" }[CHILD[move.pieceKind]!]}${squareName(move.to)}` : san)
  });

export const spawnerChess = makeSpawner("fed");

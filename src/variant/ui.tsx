// What the board shows about spawning. Presentation only; the rules are in spawner.ts.
import type { ReactNode } from "react";
import type { GameState, Piece, Player, PlayerView, Square } from "../engine";
import { pieceSprite } from "../ui/PieceToken";
import { CHILD } from "./spawner";

export type VariantUi = {
  pieceBadge?: (view: PlayerView, piece: Piece, square: Square, state: GameState) => ReactNode;
  squareClassName?: (view: PlayerView, square: Square, piece: Piece | null, state: GameState) => string;
  squareNote?: (piece: Piece | null, state: GameState) => string;
  panel?: (state: GameState, view: PlayerView, viewer: Player | null) => ReactNode;
  endNote?: (state: GameState) => string;
};

export const isFed = (state: GameState, piece: Piece | null) => Boolean(piece && CHILD[piece.kind] && state.extra?.marked.includes(piece.id));

const spawned = (state: GameState, player: Player) => state.moveLog.filter((entry) => entry.tag === "spawn" && entry.player === player).length;
const fed = (state: GameState, player: Player) => state.board.flat().filter((piece) => piece?.player === player && isFed(state, piece)).length;

export const VARIANT_UI: VariantUi = {
  pieceBadge: (_view, piece, _square, state) =>
    isFed(state, piece) ? <img className="fed-badge" src={pieceSprite(piece.player, CHILD[piece.kind]!)} alt="" draggable="false" /> : null,
  squareNote: (piece, state) => (piece && isFed(state, piece) ? `, fed, can spawn a ${CHILD[piece.kind]}` : ""),
  squareClassName: (_view, square, piece, state) => {
    const last = state.moveLog.at(-1);
    const born = last?.tag === "spawn" && last.to?.row === square.row && last.to?.col === square.col;
    return [isFed(state, piece) ? "fed-square" : "", born ? "born-square" : ""].filter(Boolean).join(" ");
  },
  panel: (state) => (
    <dl className="spawn-tally">
      {(["white", "black"] as const).map((player) => (
        <div key={player}>
          <dt>{player === "white" ? "White" : "Black"}</dt>
          <dd><strong>{fed(state, player)}</strong> fed</dd>
          <dd><strong>{spawned(state, player)}</strong> spawned</dd>
        </div>
      ))}
    </dl>
  ),
  endNote: (state) => `White spawned ${spawned(state, "white")} and Black spawned ${spawned(state, "black")}.`
};

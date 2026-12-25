// Captured pieces for the player bars. They come from the move log: counting what is missing from
// the board would be wrong here, because spawned pieces fill the gaps.
import { getMaterial, opponentOf, type MoveLogEntry, type Board, type PieceKind, type Player } from "./game";

export const materialOf = (board: Board, player: Player): number => getMaterial(board, []).score[player];

export const piecesLost = (moveLog: MoveLogEntry[], player: Player): PieceKind[] => getMaterial([], moveLog).captured[opponentOf(player)];

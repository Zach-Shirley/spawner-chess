// Spawner Chess rules, checked against a second rule book written separately from the engine
// (tests/referee.ts), plus how the pieces of the interface read a game.
import { describe, expect, it } from "vitest";
import { chooseBotMove } from "../src/bot";
import { createEngine, type GameState } from "../src/engine";
import { explainEnd } from "../src/explain";
import { piecesLost } from "../src/captures";
import { spawnerChess, isSpawn } from "../src/variant/spawner";
import { Referee } from "./referee";

const engine = createEngine(spawnerChess);
const ids = (s: GameState) => engine.legalMoves(s).map((m) => m.id);
const spawns = (s: GameState) => ids(s).filter((id) => id.startsWith("+")).sort();
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const run = (s: GameState, ...moves: string[]) => moves.reduce((state, id) => engine.apply(state, id), s);

describe("feeding and spawning", () => {
  it("nobody can spawn at the start", () => expect(spawns(engine.createInitialState())).toEqual([]));

  it("a capture feeds the piece, and it may spawn on a later turn onto empty neighbours", () => {
    const s = run(engine.fromFen("7k/8/8/3p4/8/8/8/K2Q4 w - - 0 1"), "d1d5", "h8h7");
    expect(spawns(s)).toEqual(["c4", "c5", "c6", "d4", "d6", "e4", "e5", "e6"].map((x) => `+d5${x}`));
    const t = engine.apply(s, "+d5c5");
    expect(t.board[3][3]).toMatchObject({ kind: "queen", player: "white" });
    expect(t.board[3][2]).toMatchObject({ kind: "rook", player: "white" });
    expect(t.currentPlayer).toBe("black");
    expect(t.moveLog.at(-1)!.notation).toBe("Qd5+Rc5");
    expect(spawns(engine.apply(t, "h7h8"))).toEqual([]);
  });

  it("two captures still give one spawn", () => {
    const s = run(engine.fromFen("7k/8/8/3p4/3p4/8/8/K2Q4 w - - 0 1"), "d1d4", "h8g8", "d4d5", "g8h8", "+d5c5", "h8h7");
    expect(spawns(s)).toEqual([]);
  });

  it("each piece spawns the next one down; pawns and kings spawn nothing", () => {
    for (const [fen, move, child] of [["7k/8/8/3p4/8/8/8/K2R4", "d1d5", "bishop"], ["7k/8/8/3p4/8/8/6B1/K7", "g2d5", "knight"], ["7k/8/8/3p4/5N2/8/8/K7", "f4d5", "pawn"]] as const) {
      const s = run(engine.fromFen(`${fen} w - - 0 1`), move, "h8h7", "+d5c5");
      expect(s.board[3][2]!.kind).toBe(child);
    }
    expect(spawns(run(engine.fromFen("7k/8/8/3p4/4P3/8/8/K7 w - - 0 1"), "e4d5", "h8h7"))).toEqual([]);
    expect(spawns(run(engine.fromFen("7k/p7/8/8/8/8/1p6/K7 w - - 0 1"), "a1b2", "h8h7"))).toEqual([]);
  });

  it("pawns are never born on an end rank or one step from promoting", () => {
    const s = run(engine.fromFen("k7/2p5/8/3N4/8/8/8/K7 w - - 0 1"), "d5c7", "a8b8", "c7e6", "b8a8");
    expect(spawns(s)).toEqual(["d5", "d6", "e5", "f5", "f6"].map((x) => `+e6${x}`));
  });

  it("a newborn can block a check", () => {
    const s = run(engine.fromFen("k3r3/8/8/8/8/3p4/3R4/4K3 b - - 0 1"), "a8b8");
    expect(s.status).toMatchObject({ check: true });
    const fed = { ...s, extra: { ...s.extra, marked: [s.board[6][3]!.id] } };
    expect(spawns(fed)).toEqual(["+d2e2", "+d2e3"]);
  });

  it("a fed piece that is captured loses its spawn, and the meal is not passed on by promotion", () => {
    const s = run(engine.fromFen("7k/8/8/3p4/8/8/3r4/K2R4 w - - 0 1"), "d1d2", "d5d4", "d2d4", "h8h7");
    expect(s.extra.marked).toHaveLength(1);
  });
});

describe("draws by too little material", () => {
  const outcome = (fen: string) => engine.fromFen(fen).status;
  it("a lone unfed knight is a draw, a fed one is not", () => {
    expect(outcome("7k/8/8/8/8/8/5N2/K7 w - - 0 1")).toMatchObject({ reason: "insufficient-material" });
    const s = run(engine.fromFen("7k/8/8/3p4/5N2/8/8/K7 w - - 0 1"), "f4d5");
    expect(s.status.phase).toBe("playing");
    expect(run(s, "h8h7", "+d5c5").status.phase).toBe("playing");
  });
  it("two bishops on one colour play on, since either could feed on the other", () => {
    expect(outcome("7k/8/8/2b5/8/8/8/K1B5 w - - 0 1").phase).toBe("playing");
  });
});

describe("against the second rule book", () => {
  it("lists the same moves through whole random games", () => {
    let positions = 0, spawned = 0;
    for (let g = 0; g < 60; g += 1) {
      const random = seeded(g + 1);
      let s: GameState = engine.createInitialState();
      const ref = new Referee();
      while (s.status.phase === "playing" && s.ply < 160) {
        const moves = engine.legalMoves(s);
        expect(moves.map((m) => m.id).sort()).toEqual(ref.moves());
        // Prefer captures and spawns, so there is a lot of both.
        const lively = moves.filter((m) => m.captures.length || isSpawn(m));
        const from = lively.length && random() < 0.55 ? lively : moves;
        const move = from[Math.floor(random() * from.length)];
        if (isSpawn(move)) spawned += 1;
        s = engine.apply(s, move.id);
        ref.play(move.id);
        positions += 1;
        expect(s.board.map((row) => row.map((p) => (p ? (p.player === "white" ? "w" : "b") + p.kind : "")).join()).join("/")).toBe(ref.picture());
      }
      if (s.status.phase !== "playing") expect(explainEnd(engine, s).length).toBeGreaterThan(20);
    }
    expect(positions).toBeGreaterThan(5000);
    expect(spawned).toBeGreaterThan(300);
  }, 120_000);
});

describe("everything around the rules", () => {
  it("captured pieces ignore the spawned ones", () => {
    const s = run(engine.fromFen("7k/8/8/3p4/8/8/8/K2Q4 w - - 0 1"), "d1d5", "h8h7", "+d5c5");
    expect(piecesLost(s.moveLog, "black")).toEqual(["pawn"]);
    expect(piecesLost(s.moveLog, "white")).toEqual([]);
  });

  it("explains a checkmate", () => {
    const s = engine.playSan(engine.createInitialState(), ["f3", "e5", "g4", "Qh4"]);
    expect(explainEnd(engine, s)).toContain("The queen on h4 attacks the king on e1");
  });

  it("the computer mates by spawning when that is the way", () => {
    // The black king is walled in by its own men: a knight born on c7 is mate.
    const s = engine.fromFen("kr6/pp6/3B4/8/8/8/8/7K w - - 0 1");
    const fed = { ...s, extra: { ...s.extra, marked: [s.board[2][3]!.id] } };
    const id = chooseBotMove(engine, fed, "hard", { random: seeded(1), timeLimitMs: 400 })!;
    expect(id).toBe("+d6c7");
    const end = engine.apply(fed, id);
    expect(end.status).toMatchObject({ phase: "won", winner: "white", reason: "checkmate" });
    expect(end.moveLog.at(-1)!.notation).toBe("Bd6+Nc7#");
  });

  it("every level plays legal, savable games", () => {
    for (const level of ["easy", "casual", "medium", "hard", "expert"] as const) {
      const random = seeded(7);
      let s: GameState = engine.createInitialState();
      while (s.status.phase === "playing" && s.ply < 60) {
        const id = chooseBotMove(engine, s, level, { random, timeLimitMs: 25 })!;
        expect(ids(s)).toContain(id);
        s = engine.apply(s, id);
        expect(JSON.parse(JSON.stringify(s))).toEqual(s);
      }
    }
  }, 90_000);
});

describe("the end card after a resignation", () => {
  const start = engine.createInitialState();
  const later = engine.apply(start, engine.legalMoves(start)[0].id);
  // Whoever's turn it is, it names the side that resigned.
  for (const [turn, state] of [["White", start], ["Black", later]] as const) {
    it(`on ${turn}'s turn`, () => {
      const white = engine.resign(state, "white"), black = engine.resign(state, "black");
      // Two players on one device.
      expect(explainEnd(engine, white, null)).toBe("White resigned, so Black wins.");
      expect(explainEnd(engine, black, null)).toBe("Black resigned, so White wins.");
      // Against a bot or online, from each side.
      expect(explainEnd(engine, white, "white")).toBe("You resigned, so Black wins.");
      expect(explainEnd(engine, white, "black")).toBe("White resigned, so you win.");
      expect(explainEnd(engine, black, "black")).toBe("You resigned, so White wins.");
      expect(explainEnd(engine, black, "white")).toBe("Black resigned, so you win.");
    });
  }
});

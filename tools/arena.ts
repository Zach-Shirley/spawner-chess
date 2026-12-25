// The computer against itself, to measure balance and length.
// npm run arena -- <rule> <games> <levelWhite> <levelBlack> [depth] [seed]
import os from "node:os";
import { createEngine } from "../src/engine";
import { makeSpawner, isSpawn, type SpawnRule } from "../src/variant/spawner";
import { standardChess } from "../src/variant/standard";
import { chooseBotMove, type BotLevel } from "../src/bot";
os.setPriority(19);
// "level" plays each level as it is, with a quarter of the clock for the two that use one.
const LIMIT: Record<string, number> = { easy: 1e9, casual: 1e9, medium: 1e9, hard: 300, expert: 800 };
const [rule, games = "20", a = "medium", b = a, depth = "2", seed = "1"] = process.argv.slice(2);
const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const engine = createEngine<any>(rule === "standard" ? standardChess : makeSpawner(rule as SpawnRule));
const tally = { white: 0, black: 0, draw: 0 } as Record<string, number>, why: Record<string, number> = {}, len: number[] = [], spawns: number[] = [], firsts: number[] = [], most: number[] = [];
const spawnedFirst = { games: 0, won: 0 }; const level: Record<string, number> = { [a]: 0, [b]: 0 }; const kinds: Record<string, number> = {};
for (let g = 0; g < +games; g++) {
  const random = rng(+seed * 1000 + g); let s = engine.createInitialState(); let n = 0, first = 0, peak = 32, firstSide = "";
  const side = g % 2 ? { white: b, black: a } : { white: a, black: b };
  while (s.status.phase === "playing" && s.ply < 400) {
    // Four half-moves chosen loosely, so every game is different.
    const moves = engine.legalMoves(s);
    const id = s.ply < 4 ? moves[Math.floor(random() * moves.length)].id : chooseBotMove(engine, s, side[s.currentPlayer] as BotLevel, { random, ...(depth === "clock" ? {} : depth === "level" ? { timeLimitMs: LIMIT[side[s.currentPlayer]] } : { timeLimitMs: 1e9, maxDepth: +depth }) })!;
    const m = moves.find((x) => x.id === id)!; if (isSpawn(m)) { n++; if (!first) firstSide = s.currentPlayer; first ||= s.ply + 1; kinds[m.pieceKind] = (kinds[m.pieceKind] ?? 0) + 1; }
    s = engine.apply(s, id); peak = Math.max(peak, s.board.flat().filter(Boolean).length);
  }
  const st: any = s.status, r = st.phase === "won" ? st.winner : "draw"; tally[r]++; why[st.reason ?? "too long"] = (why[st.reason ?? "too long"] ?? 0) + 1;
  if (firstSide && st.phase === "won") { spawnedFirst.games++; if (firstSide === st.winner) spawnedFirst.won++; }
  if (st.phase === "won") level[side[st.winner as "white" | "black"]]++;
  len.push(Math.ceil(s.ply / 2)); spawns.push(n); if (first) firsts.push(Math.ceil(first / 2)); most.push(peak);
}
const q = (l: number[], p: number) => [...l].sort((x, y) => x - y)[Math.floor((l.length - 1) * p)];
console.log(JSON.stringify({ rule, a, b, depth, seed, games: +games, ...tally, whiteScore: +((tally.white + tally.draw / 2) / +games).toFixed(2), level, why, spawnedFirst, moves: [q(len, .1), q(len, .5), q(len, .9)], spawns: [q(spawns, .1), q(spawns, .5), q(spawns, .9)], firstSpawn: q(firsts, .5), mostPieces: q(most, .5), kinds }));

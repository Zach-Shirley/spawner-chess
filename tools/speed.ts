// Processor time per reply at each level, so other programs on the PC don't affect the figures.
import { createEngine } from "../src/engine";
import { spawnerChess } from "../src/variant/spawner";
import { chooseBotMove, type BotLevel } from "../src/bot";
const engine = createEngine(spawnerChess);
let seed = 5; const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
for (const level of ["easy", "casual", "medium", "hard", "expert"] as BotLevel[]) {
  const times: number[] = [];
  for (let g = 0; g < 3; g++) { let s = engine.fromFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
    for (let i = 0; i < 80 && s.status.phase === "playing"; i++) {
      if (i > 3 && (i % 4 === 0 || level === "easy")) { const c = process.cpuUsage(); chooseBotMove(engine, s, level, { random }); const u = process.cpuUsage(c); times.push((u.user + u.system) / 1000); }
      s = engine.apply(s, chooseBotMove(engine, s, "casual", { random })!); } }
  times.sort((a, b) => a - b);
  console.log(level, "replies", times.length, "median ms", Math.round(times[times.length >> 1]), "slowest ms", Math.round(times.at(-1)!));
}

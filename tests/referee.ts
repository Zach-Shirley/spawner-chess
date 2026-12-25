// A second rule book for Spawner Chess, written on its own terms so it can disagree with the
// engine: a flat 64-letter board, make-the-move-and-look legality, no shared code.
type Cell = { k: string; w: boolean; fed: boolean } | null;
const DOWN: Record<string, string> = { q: "r", r: "b", b: "n", n: "p" };
const NAMES: Record<string, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const at = (name: string) => name.charCodeAt(0) - 97 + (Number(name[1]) - 1) * 8;
const name = (i: number) => "abcdefgh"[i % 8] + (Math.floor(i / 8) + 1);

export class Referee {
  b: Cell[] = Array(64).fill(null);
  white = true;
  castle = new Set(["K", "Q", "k", "q"]);
  skipped = -1;

  constructor() {
    "rnbqkbnr".split("").forEach((k, i) => {
      this.b[i] = { k, w: true, fed: false };
      this.b[i + 8] = { k: "p", w: true, fed: false };
      this.b[i + 48] = { k: "p", w: false, fed: false };
      this.b[i + 56] = { k, w: false, fed: false };
    });
  }

  picture() {
    const rows = [];
    for (let r = 7; r >= 0; r -= 1) rows.push(this.b.slice(r * 8, r * 8 + 8).map((c) => (c ? (c.w ? "w" : "b") + NAMES[c.k] : "")).join());
    return rows.join("/");
  }

  // Can the piece on `from` hit `to`, by geometry alone?
  hits(b: Cell[], from: number, to: number) {
    const p = b[from]!, dx = (to % 8) - (from % 8), dy = (to >> 3) - (from >> 3), ax = Math.abs(dx), ay = Math.abs(dy);
    if (!ax && !ay) return false;
    if (p.k === "p") return ax === 1 && dy === (p.w ? 1 : -1);
    if (p.k === "n") return ax * ay === 2;
    if (p.k === "k") return Math.max(ax, ay) === 1;
    if (ax && ay && ax !== ay) return false;
    if (p.k === "r" && ax && ay) return false;
    if (p.k === "b" && !(ax && ay)) return false;
    const step = Math.sign(dx) + 8 * Math.sign(dy);
    for (let i = from + step; i !== to; i += step) if (b[i]) return false;
    return true;
  }

  attacked(b: Cell[], square: number, byWhite: boolean) {
    return b.some((c, i) => c && c.w === byWhite && this.hits(b, i, square));
  }

  moves(): string[] {
    const out: string[] = [], me = this.white;
    for (let i = 0; i < 64; i += 1) {
      const p = this.b[i];
      if (!p || p.w !== me) continue;
      for (let j = 0; j < 64; j += 1) {
        const t = this.b[j];
        const near = Math.max(Math.abs((i % 8) - (j % 8)), Math.abs((i >> 3) - (j >> 3))) === 1;
        if (p.fed && near && !t) {
          const child = DOWN[p.k], rank = me ? (j >> 3) + 1 : 8 - (j >> 3);
          if (child !== "p" || (rank > 1 && rank < 7)) out.push(`+${name(i)}${name(j)}`);
        }
        if (t && t.w === me) continue;
        let can = this.hits(this.b, i, j);
        if (p.k === "p") {
          const up = me ? 8 : -8, home = me ? 1 : 6;
          can = (can && (Boolean(t) || j === this.skipped)) || (!t && j === i + up) || (!t && i >> 3 === home && j === i + 2 * up && !this.b[i + up]);
        }
        if (can) {
          if (p.k === "p" && (j >> 3 === 7 || j < 8)) for (const q of "qrbn") out.push(name(i) + name(j) + q);
          else out.push(name(i) + name(j));
        }
      }
      if (p.k === "k") {
        const row = me ? 0 : 56;
        const free = (...files: number[]) => files.every((f) => !this.b[row + f]);
        const calm = (...files: number[]) => files.every((f) => !this.attacked(this.b, row + f, !me));
        const rook = (f: number) => this.b[row + f]?.k === "r" && this.b[row + f]?.w === me;
        if (this.castle.has(me ? "K" : "k") && rook(7) && free(5, 6) && calm(4, 5)) out.push(name(row + 4) + name(row + 6));
        if (this.castle.has(me ? "Q" : "q") && rook(0) && free(1, 2, 3) && calm(4, 3)) out.push(name(row + 4) + name(row + 2));
      }
    }
    return out.filter((id) => {
      const next = this.after(id);
      return !this.attacked(next, next.findIndex((c) => c?.k === "k" && c.w === me), !me);
    }).sort();
  }

  after(id: string): Cell[] {
    const b = this.b.map((c) => c && { ...c });
    if (id[0] === "+") {
      const parent = b[at(id.slice(1, 3))]!;
      parent.fed = false;
      b[at(id.slice(3, 5))] = { k: DOWN[parent.k], w: parent.w, fed: false };
      return b;
    }
    const i = at(id.slice(0, 2)), j = at(id.slice(2, 4)), p = b[i]!;
    let ate = Boolean(b[j]);
    if (p.k === "p" && j === this.skipped && i % 8 !== j % 8) { b[j + (p.w ? -8 : 8)] = null; ate = true; }
    if (p.k === "k" && Math.abs(i - j) === 2) { const east = j > i; b[(i + j) / 2] = b[east ? i + 3 : i - 4]; b[east ? i + 3 : i - 4] = null; }
    b[i] = null;
    b[j] = p;
    if (id[4]) p.k = id[4];
    if (ate && DOWN[p.k]) p.fed = true;
    return b;
  }

  play(id: string) {
    const spawn = id[0] === "+", i = spawn ? -1 : at(id.slice(0, 2)), j = spawn ? -1 : at(id.slice(2, 4));
    const pawn = !spawn && this.b[i]!.k === "p";
    this.b = this.after(id);
    this.skipped = pawn && Math.abs(i - j) === 16 ? (i + j) / 2 : -1;
    for (const s of [i, j]) {
      if (s === 4) { this.castle.delete("K"); this.castle.delete("Q"); }
      if (s === 60) { this.castle.delete("k"); this.castle.delete("q"); }
      if (s === 0) this.castle.delete("Q");
      if (s === 7) this.castle.delete("K");
      if (s === 56) this.castle.delete("q");
      if (s === 63) this.castle.delete("k");
    }
    this.white = !this.white;
  }
}

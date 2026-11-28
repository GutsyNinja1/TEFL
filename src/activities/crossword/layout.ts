export type CrosswordWord = { word: string; clue: string; image?: string };
export type Dir = 'across' | 'down';
export type Placement = CrosswordWord & { row: number; col: number; dir: Dir; number: number };
export type CrosswordLayout = {
  /** Letters (lower case) or null for an empty square; empty edge rows/columns are trimmed. */
  grid: (string | null)[][];
  placements: Placement[];
  /** Words that could not cross anything; the puzzle still works without them. */
  unplaced: CrosswordWord[];
};

type Cell = { ch: string; across: boolean; down: boolean };
type Raw = CrosswordWord & { row: number; col: number; dir: Dir };

const step = (dir: Dir): [number, number] => (dir === 'across' ? [0, 1] : [1, 0]);
const k = (r: number, c: number) => `${r},${c}`;

/**
 * Lays words out as a connected crossword: longest first, the first across in the
 * middle, each next word at a crossing where every letter matches and no new letter
 * touches another word side by side. When a word cannot cross anything, earlier
 * choices are tried again (bounded search); words that still don't fit are returned
 * in `unplaced`.
 */
export function layoutCrossword(words: CrosswordWord[]): CrosswordLayout {
  const order = words
    .map((entry, i) => ({ entry, w: entry.word.trim().toLocaleLowerCase('en'), i }))
    .sort((a, b) => b.w.length - a.w.length || a.i - b.i);

  type State = { cells: Map<string, Cell>; placed: Raw[]; unplaced: CrosswordWord[] };
  let best: State | null = null;
  let budget = 20000;

  const fits = (cells: Map<string, Cell>, w: string, row: number, col: number, dir: Dir) => {
    const [dr, dc] = step(dir);
    // the squares just before and after the word must be empty
    if (cells.has(k(row - dr, col - dc)) || cells.has(k(row + dr * w.length, col + dc * w.length))) return false;
    let crossings = 0;
    for (let i = 0; i < w.length; i++) {
      const r = row + dr * i;
      const c = col + dc * i;
      const cell = cells.get(k(r, c));
      if (cell) {
        if (cell.ch !== w[i] || cell[dir]) return false;
        crossings++;
      } else if (cells.has(k(r + dc, c + dr)) || cells.has(k(r - dc, c - dr))) {
        return false; // a new letter would sit beside another word
      }
    }
    return crossings > 0;
  };

  const spots = (cells: Map<string, Cell>, w: string) => {
    const out: [number, number, Dir][] = [];
    for (const [key, cell] of cells) {
      const [r, c] = key.split(',').map(Number);
      for (let i = 0; i < w.length; i++) {
        if (w[i] !== cell.ch) continue;
        for (const dir of ['across', 'down'] as Dir[]) {
          const [dr, dc] = step(dir);
          if (fits(cells, w, r - dr * i, c - dc * i, dir)) out.push([r - dr * i, c - dc * i, dir]);
        }
      }
    }
    return out;
  };

  const put = (s: State, entry: CrosswordWord, w: string, row: number, col: number, dir: Dir): State => {
    const cells = new Map([...s.cells].map(([key, cell]) => [key, { ...cell }]));
    const [dr, dc] = step(dir);
    for (let i = 0; i < w.length; i++) {
      const key = k(row + dr * i, col + dc * i);
      const cell = cells.get(key) ?? { ch: w[i], across: false, down: false };
      cell[dir] = true;
      cells.set(key, cell);
    }
    return { cells, placed: [...s.placed, { ...entry, word: w, row, col, dir }], unplaced: s.unplaced };
  };

  type Item = (typeof order)[number];
  /** Depth-first: returns true once every word is placed. */
  const go = (s: State, remaining: Item[]): boolean => {
    const finishHere = () => {
      const end = { ...s, unplaced: [...s.unplaced, ...remaining.map((x) => x.entry)] };
      if (!best || end.placed.length > best.placed.length) best = end;
      return end.unplaced.length === 0;
    };
    if (remaining.length === 0) return finishHere();
    const first = remaining[0];
    if (s.placed.length === 0) {
      if (!first.w) return go({ ...s, unplaced: [...s.unplaced, first.entry] }, remaining.slice(1));
      return go(put(s, first.entry, first.w, 0, -Math.floor(first.w.length / 2), 'across'), remaining.slice(1));
    }
    // any word that crosses something now, longest first; words that can't cross yet wait for later words
    let placedAny = false;
    for (let idx = 0; idx < remaining.length; idx++) {
      const { entry, w } = remaining[idx];
      if (!w) continue;
      const rest = remaining.filter((_, i) => i !== idx);
      for (const [r, c, dir] of spots(s.cells, w)) {
        placedAny = true;
        if (--budget < 0) return finishHere();
        if (go(put(s, entry, w, r, c, dir), rest)) return true;
      }
    }
    return placedAny ? false : finishHere();
  };

  go({ cells: new Map(), placed: [], unplaced: [] }, order);
  // `best` is set inside go(); TypeScript cannot see that through the closure
  const found = best as State | null;
  const { cells, placed, unplaced } = found ?? { cells: new Map<string, Cell>(), placed: [], unplaced: [...words] };
  // keep the caller's order in the unplaced list
  unplaced.sort((a, b) => words.indexOf(a) - words.indexOf(b));

  if (placed.length === 0) return { grid: [], placements: [], unplaced };

  const keys = [...cells.keys()].map((s) => s.split(',').map(Number));
  const minR = Math.min(...keys.map(([r]) => r));
  const maxR = Math.max(...keys.map(([r]) => r));
  const minC = Math.min(...keys.map(([, c]) => c));
  const maxC = Math.max(...keys.map(([, c]) => c));
  const grid = Array.from({ length: maxR - minR + 1 }, (_, r) =>
    Array.from({ length: maxC - minC + 1 }, (_, c) => cells.get(k(r + minR, c + minC))?.ch ?? null),
  );

  // number start squares in reading order; an across and a down word starting together share a number
  const shifted = placed.map((p) => ({ ...p, row: p.row - minR, col: p.col - minC }));
  const startKeys = [...new Set([...shifted].sort((a, b) => a.row - b.row || a.col - b.col).map((p) => k(p.row, p.col)))];
  const placements = shifted.map((p) => ({ ...p, number: startKeys.indexOf(k(p.row, p.col)) + 1 }));

  return { grid, placements, unplaced };
}

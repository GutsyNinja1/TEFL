// @vitest-environment node
import { layoutCrossword, type CrosswordLayout } from '../../../src/activities/crossword/layout';

const words = (...ws: string[]) => ws.map((word) => ({ word, clue: '?' }));

const cellsOf = (p: CrosswordLayout['placements'][number]) =>
  [...p.word].map((_, i) => (p.dir === 'across' ? [p.row, p.col + i] : [p.row + i, p.col]) as [number, number]);

describe('layoutCrossword', () => {
  it("places all of ['cat','table','bed','box'] with every crossing letter matching", () => {
    const out = layoutCrossword(words('cat', 'table', 'bed', 'box'));
    expect(out.unplaced).toEqual([]);
    expect(out.placements.map((p) => p.word).sort()).toEqual(['bed', 'box', 'cat', 'table']);
    for (const p of out.placements) {
      cellsOf(p).forEach(([r, c], i) => expect(out.grid[r][c]).toBe(p.word[i]));
    }
    // every word after the first crosses something, so the puzzle is one connected piece
    const used = new Map<string, number>();
    for (const p of out.placements) for (const [r, c] of cellsOf(p)) used.set(`${r},${c}`, (used.get(`${r},${c}`) ?? 0) + 1);
    expect([...used.values()].filter((n) => n > 1).length).toBeGreaterThanOrEqual(3);
  });

  it('no two words touch side by side except at crossings', () => {
    const out = layoutCrossword(words('cat', 'table', 'bed', 'box', 'door', 'window', 'sofa', 'chair'));
    const owners = new Map<string, Set<number>>();
    out.placements.forEach((p, pi) => {
      for (const [r, c] of cellsOf(p)) {
        const k = `${r},${c}`;
        if (!owners.has(k)) owners.set(k, new Set());
        owners.get(k)!.add(pi);
      }
    });
    out.grid.forEach((row, r) =>
      row.forEach((ch, c) => {
        if (ch === null) {
          expect(owners.has(`${r},${c}`)).toBe(false);
          return;
        }
        expect(owners.has(`${r},${c}`)).toBe(true);
        for (const [dr, dc] of [[0, 1], [1, 0]]) {
          const n = owners.get(`${r + dr},${c + dc}`);
          if (!n) continue;
          const shared = [...owners.get(`${r},${c}`)!].some((pi) => n.has(pi));
          expect(shared, `cells ${r},${c} and ${r + dr},${c + dc} touch without being one word`).toBe(true);
        }
      }),
    );
  });

  it('returns unplaced words instead of throwing', () => {
    const out = layoutCrossword(words('cat', 'dog'));
    expect(out.placements.map((p) => p.word)).toEqual(['cat']);
    expect(out.unplaced.map((w) => w.word)).toEqual(['dog']);
  });

  it('numbers start cells in reading order and trims empty rows and columns', () => {
    const out = layoutCrossword(words('table', 'cat'));
    const rows = out.grid.length;
    const cols = out.grid[0].length;
    expect(out.grid[0].some((ch) => ch !== null)).toBe(true);
    expect(out.grid[rows - 1].some((ch) => ch !== null)).toBe(true);
    expect(out.grid.some((row) => row[0] !== null)).toBe(true);
    expect(out.grid.some((row) => row[cols - 1] !== null)).toBe(true);
    const starts = [...out.placements].sort((a, b) => a.row - b.row || a.col - b.col);
    expect(starts.map((p) => p.number)).toEqual([1, 2]);
  });
});

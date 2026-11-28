import { useRef, useState } from 'preact/hooks';
import type { z } from 'zod';
import type { CrosswordSchema } from '../../content/schema';
import { Picture } from '../Picture';
import type { ActivityProps } from '../types';
import { layoutCrossword, type Placement } from './layout';

export type CrosswordActivity = z.infer<typeof CrosswordSchema>;

const key = (r: number, c: number) => `${r},${c}`;
const cellsOf = (p: Placement) =>
  [...p.word].map((_, i) => (p.dir === 'across' ? key(p.row, p.col + i) : key(p.row + i, p.col)));

/** Picture clues, numbered squares; finishes by itself when every word is right, or on Check. */
export function Crossword({ activity, mode, onComplete }: ActivityProps<CrosswordActivity>) {
  const [{ grid, placements }] = useState(() => layoutCrossword(activity.words));
  const [typed, setTyped] = useState<Record<string, string>>({});
  const done = useRef(false);

  // label each square by the first word through it, e.g. "2 down letter 3"
  const labels = new Map<string, string>();
  const numbers = new Map<string, number>();
  for (const p of placements) {
    numbers.set(key(p.row, p.col), p.number);
    cellsOf(p).forEach((k, i) => {
      if (!labels.has(k)) labels.set(k, `${p.number} ${p.dir} letter ${i + 1}`);
    });
  }

  const score = (t: Record<string, string>) => {
    const mistakes = placements
      .filter((p) => !cellsOf(p).every((k, i) => (t[k] ?? '').trim().toLocaleLowerCase('en') === p.word[i]))
      .map((p) => p.word);
    return { correct: placements.length - mistakes.length, total: placements.length, mistakes };
  };
  const finish = (t: Record<string, string>) => {
    if (done.current) return;
    done.current = true;
    onComplete(score(t));
  };

  const print = mode === 'print';
  const sortedClues = [...placements].sort((a, b) => a.number - b.number || (a.dir === 'across' ? -1 : 1));

  return (
    <div class={`crossword${print ? ' crossword--print' : ''}`}>
      <table class="crossword__grid">
        <tbody>
          {grid.map((row, r) => (
            <tr key={r}>
              {row.map((ch, c) => {
                const k = key(r, c);
                if (ch === null) return <td key={c} class="crossword__cell crossword__cell--empty" />;
                const n = numbers.get(k);
                return (
                  <td key={c} class="crossword__cell crossword__cell--letter">
                    {n !== undefined && <span class="crossword__number">{n}</span>}
                    {!print && (
                      <input
                        class="crossword__input"
                        type="text"
                        inputMode="text"
                        autoComplete="off"
                        autoCapitalize="off"
                        maxLength={1}
                        aria-label={labels.get(k)}
                        data-cell={k}
                        value={typed[k] ?? ''}
                        onInput={(e) => {
                          const value = (e.currentTarget as HTMLInputElement).value;
                          const next = { ...typed, [k]: value };
                          setTyped(next);
                          if (score(next).mistakes.length === 0) finish(next);
                        }}
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ol class="crossword__clues">
        {sortedClues.map((p) => (
          <li key={`${p.number}-${p.dir}`} class="crossword__clue">
            <span class="crossword__clue-number">
              {p.number} {p.dir === 'across' ? '➡️' : '⬇️'}
            </span>
            <Picture image={p.image} emoji={p.clue} class="crossword__picture" />
          </li>
        ))}
      </ol>
      {!print && (
        <button type="button" class="tap-target crossword__check" onClick={() => finish(typed)}>
          Check ✅
        </button>
      )}
    </div>
  );
}

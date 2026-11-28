import { useState } from 'preact/hooks';
import type { z } from 'zod';
import type { MissingLettersSchema } from '../content/schema';
import { Picture } from './Picture';
import type { ActivityProps } from './types';

export type MissingLettersActivity = z.infer<typeof MissingLettersSchema>;

const key = (wi: number, li: number) => `${wi}:${li}`;
const same = (a: string, b: string) => a.trim().toLocaleLowerCase('en') === b.toLocaleLowerCase('en');

/** Fill the hidden letters of each word, then press Check. */
export function MissingLetters({ activity, mode, onComplete }: ActivityProps<MissingLettersActivity>) {
  const [typed, setTyped] = useState<Record<string, string>>({});

  if (mode === 'print') {
    return (
      <ol class="missing-letters missing-letters--print">
        {activity.words.map((w) => (
          <li key={w.word} class="missing-letters__word">
            <Picture image={w.image} emoji={w.emoji} class="missing-letters__picture" />
            <span class="missing-letters__blanks">
              {[...w.word].map((ch, i) => (w.hide.includes(i) ? '_' : ch)).join('')}
            </span>
          </li>
        ))}
      </ol>
    );
  }

  const check = () => {
    const mistakes = activity.words
      .filter((w, wi) => !w.hide.every((li) => same(typed[key(wi, li)] ?? '', w.word[li])))
      .map((w) => w.word);
    onComplete({ correct: activity.words.length - mistakes.length, total: activity.words.length, mistakes });
  };

  return (
    <div class="missing-letters">
      <ol>
        {activity.words.map((w, wi) => (
          <li key={w.word} class="missing-letters__word">
            <Picture image={w.image} emoji={w.emoji} class="missing-letters__picture" />
            <span class="missing-letters__letters">
              {[...w.word].map((ch, li) =>
                w.hide.includes(li) ? (
                  <input
                    key={li}
                    class="tap-target missing-letters__input"
                    type="text"
                    inputMode="text"
                    autoComplete="off"
                    autoCapitalize="off"
                    maxLength={1}
                    aria-label={`${w.word} letter ${li + 1}`}
                    value={typed[key(wi, li)] ?? ''}
                    onInput={(e) => {
                      const value = (e.currentTarget as HTMLInputElement).value;
                      setTyped((t) => ({ ...t, [key(wi, li)]: value }));
                    }}
                  />
                ) : (
                  <span key={li} class="missing-letters__letter">
                    {ch}
                  </span>
                ),
              )}
            </span>
          </li>
        ))}
      </ol>
      <button type="button" class="tap-target missing-letters__check" onClick={check}>
        Check ✅
      </button>
    </div>
  );
}

import { useState } from 'preact/hooks';
import type { z } from 'zod';
import type { GrammarChoiceSchema } from '../content/schema';
import { Choices } from './Choices';
import type { ActivityProps } from './types';

export type GrammarChoiceActivity = z.infer<typeof GrammarChoiceSchema>;

/** Pick the right word for each "___", then press Check. */
export function GrammarChoice({ activity, mode, onComplete }: ActivityProps<GrammarChoiceActivity>) {
  const [chosen, setChosen] = useState<Record<number, string>>({});

  if (mode === 'print') {
    return (
      <ol class="grammar-choice grammar-choice--print">
        {activity.items.map((it) => (
          <li key={it.sentence} class="grammar-choice__item">
            <span class="grammar-choice__sentence">{it.sentence}</span>{' '}
            <span class="grammar-choice__options">({it.options.join(' / ')})</span>
          </li>
        ))}
      </ol>
    );
  }

  const allChosen = activity.items.every((_, i) => chosen[i] !== undefined);
  const check = () => {
    const mistakes = activity.items.filter((it, i) => chosen[i] !== it.answer).map((it) => it.sentence);
    onComplete({ correct: activity.items.length - mistakes.length, total: activity.items.length, mistakes });
  };

  return (
    <div class="grammar-choice">
      <ol>
        {activity.items.map((it, i) => (
          <li key={it.sentence} class="grammar-choice__item">
            <p class="grammar-choice__sentence">{it.sentence.replace('___', chosen[i] ? `[${chosen[i]}]` : '___')}</p>
            <Choices
              label={it.sentence}
              options={it.options}
              chosen={chosen[i]}
              onChoose={(o) => setChosen((c) => ({ ...c, [i]: o }))}
            />
          </li>
        ))}
      </ol>
      <button type="button" class="tap-target grammar-choice__check" disabled={!allChosen} onClick={check}>
        Check ✅
      </button>
    </div>
  );
}

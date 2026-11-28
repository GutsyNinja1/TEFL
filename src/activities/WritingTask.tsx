import { useState } from 'preact/hooks';
import type { z } from 'zod';
import type { WritingSchema } from '../content/schema';
import type { ActivityProps, Rating } from './types';

export type WritingActivity = z.infer<typeof WritingSchema>;

const FACES: { rating: Rating; face: string; label: string }[] = [
  { rating: 'happy', face: '😀', label: 'Çok iyi' },
  { rating: 'ok', face: '🙂', label: 'İyi' },
  { rating: 'unsure', face: '😕', label: 'Emin değil' },
];

function Lines({ n }: { n: number }) {
  return (
    <div class="writing__lines" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} class="answer-line" />
      ))}
    </div>
  );
}

/** Writing on paper. The app never collects the child's text: it only records that it was done. */
export function WritingTask({ activity, mode, onComplete }: ActivityProps<WritingActivity>) {
  const [rating, setRating] = useState<Rating | undefined>();
  const prompt = <p class="writing__prompt" lang="en">{activity.prompt}</p>;

  if (mode === 'print') {
    return (
      <div class="writing writing--print">
        {prompt}
        <Lines n={activity.lines} />
      </div>
    );
  }

  const model = activity.model ? (
    <p class="writing__model">
      <span lang={mode === 'parent' ? 'tr' : 'en'}>{mode === 'parent' ? 'Örnek: ' : 'Example: '}</span>
      <span lang="en">{activity.model}</span>
    </p>
  ) : null;

  if (mode === 'parent') {
    return (
      <div class="writing writing--parent">
        {prompt}
        {model}
        <p lang="tr">Nasıl geçti?</p>
        <div class="choices" role="group" aria-label="Nasıl geçti?">
          {FACES.map((f) => (
            <button
              key={f.rating}
              type="button"
              class="tap-target choices__option"
              aria-label={f.label}
              aria-pressed={rating === f.rating}
              onClick={() => setRating(f.rating)}
            >
              {f.face}
            </button>
          ))}
        </div>
        <button
          type="button"
          class="tap-target writing__done"
          disabled={!rating}
          onClick={() => rating && onComplete({ correct: 1, total: 1, mistakes: [], rating })}
        >
          Bitti ✅
        </button>
      </div>
    );
  }

  return (
    <div class="writing">
      {prompt}
      {mode === 'lesson' ? model : null}
      <Lines n={activity.lines} />
      <button type="button" class="tap-target writing__done" onClick={() => onComplete({ correct: 1, total: 1, mistakes: [] })}>
        Done ✅
      </button>
    </div>
  );
}

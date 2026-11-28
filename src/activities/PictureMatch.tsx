import { useMemo, useState } from 'preact/hooks';
import type { z } from 'zod';
import type { PictureMatchSchema } from '../content/schema';
import { Picture } from './Picture';
import { seededShuffle } from './shuffle';
import type { ActivityProps } from './types';

export type PictureMatchActivity = z.infer<typeof PictureMatchSchema>;

/** Tap a word, then tap its picture. No dragging needed. Reports when every word is matched. */
export function PictureMatch({ activity, mode, onComplete }: ActivityProps<PictureMatchActivity>) {
  const pictures = useMemo(() => seededShuffle(activity.pairs, activity.id), [activity]);
  const [selected, setSelected] = useState<string | null>(null);
  const [matches, setMatches] = useState<Record<string, string>>({}); // word → picture's word

  if (mode === 'print') {
    return (
      <div class="picture-match picture-match--print">
        <ol class="picture-match__words">
          {activity.pairs.map((p) => (
            <li key={p.word}>{p.word}</li>
          ))}
        </ol>
        <ol class="picture-match__pictures" type="a">
          {pictures.map((p) => (
            <li key={p.word}>
              <Picture image={p.image} emoji={p.emoji} class="picture-match__picture" />
            </li>
          ))}
        </ol>
      </div>
    );
  }

  const usedPictures = new Set(Object.values(matches));

  const choosePicture = (pictureWord: string) => {
    if (!selected || usedPictures.has(pictureWord)) return;
    const next = { ...matches, [selected]: pictureWord };
    setMatches(next);
    setSelected(null);
    if (Object.keys(next).length === activity.pairs.length) {
      const mistakes = activity.pairs.filter((p) => next[p.word] !== p.word).map((p) => p.word);
      onComplete({ correct: activity.pairs.length - mistakes.length, total: activity.pairs.length, mistakes });
    }
  };

  return (
    <div class="picture-match">
      <div class="picture-match__words">
        {activity.pairs.map((p) => (
          <button
            key={p.word}
            type="button"
            class={`tap-target picture-match__word${selected === p.word ? ' is-selected' : ''}`}
            aria-pressed={selected === p.word}
            disabled={p.word in matches}
            onClick={() => setSelected(p.word)}
          >
            {p.word}
          </button>
        ))}
      </div>
      <div class="picture-match__pictures">
        {pictures.map((p, i) => (
          <button
            key={p.word}
            type="button"
            class="tap-target picture-match__picture"
            data-picture={p.word}
            aria-label={`picture ${i + 1}`}
            disabled={usedPictures.has(p.word)}
            onClick={() => choosePicture(p.word)}
          >
            <Picture image={p.image} emoji={p.emoji} />
          </button>
        ))}
      </div>
    </div>
  );
}

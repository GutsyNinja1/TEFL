import { useState } from 'preact/hooks';
import type { z } from 'zod';
import type { ReadingQuestionsSchema } from '../content/schema';
import { Choices, sameAnswer } from './Choices';
import type { ActivityProps } from './types';

export type ReadingQuestionsActivity = z.infer<typeof ReadingQuestionsSchema>;

function Glossary({ items }: { items: NonNullable<ReadingQuestionsActivity['glossary']> }) {
  return (
    <ul class="reading__glossary" aria-label="New words">
      {items.map((g) => (
        <li key={g.word}>
          <span lang="en">{g.word}</span> = <span lang="tr">{g.tr}</span>
        </li>
      ))}
    </ul>
  );
}

/** A short text (read together with a parent, or alone), then questions. */
export function ReadingQuestions({ activity, mode, onComplete }: ActivityProps<ReadingQuestionsActivity>) {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const text = <p class="reading__text" lang="en">{activity.text}</p>;
  const glossary = activity.glossary?.length ? <Glossary items={activity.glossary} /> : null;

  if (mode === 'print') {
    return (
      <div class="reading reading--print">
        {text}
        {glossary}
        <ol class="reading__questions">
          {activity.questions.map((q) => (
            <li key={q.q} class="reading__question">
              <p>{q.q}</p>
              {q.options ? <p class="reading__options">({q.options.join(' / ')})</p> : null}
              <div class="answer-line" aria-hidden="true" />
            </li>
          ))}
        </ol>
      </div>
    );
  }

  const check = () => {
    const mistakes = activity.questions.filter((q, i) => !sameAnswer(answers[i] ?? '', q.answer)).map((q) => q.q);
    onComplete({ correct: activity.questions.length - mistakes.length, total: activity.questions.length, mistakes });
  };
  const set = (i: number, v: string) => setAnswers((a) => ({ ...a, [i]: v }));

  return (
    <div class="reading">
      {text}
      {glossary}
      <ol class="reading__questions">
        {activity.questions.map((q, i) => (
          <li key={q.q} class="reading__question">
            <p>{q.q}</p>
            {q.options ? (
              <Choices label={q.q} options={q.options} chosen={answers[i]} onChoose={(o) => set(i, o)} />
            ) : (
              <input
                class="tap-target reading__input"
                type="text"
                autoComplete="off"
                aria-label={q.q}
                value={answers[i] ?? ''}
                onInput={(e) => set(i, (e.currentTarget as HTMLInputElement).value)}
              />
            )}
          </li>
        ))}
      </ol>
      <button type="button" class="tap-target reading__check" onClick={check}>
        Check ✅
      </button>
    </div>
  );
}

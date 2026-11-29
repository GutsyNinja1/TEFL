import { useState } from 'preact/hooks';
import { ActivityHost } from '../activities/ActivityHost';
import type { Lesson } from '../content/schema';

type Props = { lesson: Lesson; onExit(): void };

const ignore = () => {};

/** Steps through one lesson's activities in lesson mode, for a big screen with the child. */
export function LessonRunner({ lesson, onExit }: Props) {
  const [i, setI] = useState(0);
  const n = lesson.activities.length;
  const activity = lesson.activities[i];
  return (
    <main class="lesson-runner">
      <header class="lesson-runner__bar">
        <h1>{lesson.title}</h1>
        <span class="lesson-runner__count">{`${i + 1} / ${n}`}</span>
        <button type="button" onClick={onExit}>End lesson</button>
      </header>
      {activity ? <ActivityHost key={activity.id} activity={activity} mode="lesson" onResult={ignore} /> : <p>This lesson has no activities.</p>}
      <nav class="lesson-runner__nav">
        <button type="button" class="tap-target" disabled={i === 0} onClick={() => setI(i - 1)}>⬅️ Back</button>
        <button type="button" class="tap-target" disabled={i >= n - 1} onClick={() => setI(i + 1)}>Next ➡️</button>
      </nav>
    </main>
  );
}

import { useCallback, useRef } from 'preact/hooks';
import type { Activity } from '../content/schema';
import { speak, speechAvailable } from '../audio/speak';
import { getActivity } from './registry';
import type { ActivityProps, ActivityResult, Mode } from './types';

type Props = {
  activity: Activity;
  mode: Mode;
  onResult(r: ActivityResult): void;
};

/** Wraps one activity: instructions, audio, and a result reported at most once. */
export function ActivityHost({ activity, mode, onResult }: Props) {
  const done = useRef(false);
  const onComplete = useCallback<ActivityProps['onComplete']>(
    (r) => {
      if (done.current) return; // a child's double-tap must record only one result
      done.current = true;
      onResult({ ...r, activityId: activity.id, mode, at: new Date().toISOString() });
    },
    [activity.id, mode, onResult],
  );

  const Component = getActivity(activity.type);
  const showSpeaker = (mode === 'solo' || mode === 'lesson') && speechAvailable();

  return (
    <section class={`activity activity--${mode}`} data-activity-id={activity.id}>
      <header class="activity__instructions">
        {mode === 'parent' && activity.instructionTr ? (
          <p class="activity__instruction-tr" lang="tr">{activity.instructionTr}</p>
        ) : null}
        <p class="activity__instruction-en" lang="en">{activity.instructionEn}</p>
        {showSpeaker ? (
          <button type="button" class="activity__speak" aria-label="Listen" onClick={() => speak(activity.instructionEn)}>
            🔊
          </button>
        ) : null}
      </header>
      {Component ? (
        <Component activity={activity} mode={mode} onComplete={onComplete} />
      ) : (
        <div class="activity__fallback" role="status">
          <p>🙂 This game isn't ready yet. Ask Mr. Isaac!</p>
          <p lang="tr">Bu oyun henüz hazır değil. Mr. Isaac'a sorun.</p>
        </div>
      )}
    </section>
  );
}

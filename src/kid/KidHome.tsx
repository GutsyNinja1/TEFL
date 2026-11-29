import type { Activity } from '../content/schema';
import type { Mode } from '../activities/types';

export type KidItem = { activity: Activity; mode: Extract<Mode, 'solo' | 'parent'> };

type Props = {
  firstName: string;
  older: boolean;
  items: KidItem[];
  done: Set<string>;
  onOpen(item: KidItem): void;
};

/** Greets the child and shows the assigned practice as big cards. */
export function KidHome({ firstName, older, items, done, onOpen }: Props) {
  const allDone = items.length > 0 && items.every(i => done.has(i.activity.id));
  return (
    <>
      <h1 class="kid__hello">{`${older ? 'Hi' : 'Hello'}, ${firstName}!`}{older ? '' : ' 👋'}</h1>
      {items.length === 0 ? <p class="kid__empty">🙂 Nothing to do today.</p> : null}
      <ul class="kid__cards" aria-label="Practice">
        {items.map(({ activity, mode }) => (
          <li key={activity.id}>
            <button type="button" class={`kid__card kid__card--${mode} tap-target`} onClick={() => onOpen({ activity, mode })}>
              <span class="kid__card-who">{mode === 'parent' ? '👨‍👩‍👧' : '🧒'}</span>
              <span class="visually-hidden">{mode === 'parent' ? ' with a grown-up. ' : ' alone. '}</span>
              <span class="kid__card-en" lang="en">{activity.instructionEn}</span>
              {mode === 'parent' && activity.instructionTr ? (
                <span class="kid__card-tr" lang="tr">{activity.instructionTr}</span>
              ) : null}
              {done.has(activity.id) ? <span class="kid__card-star">⭐<span class="visually-hidden"> done</span></span> : null}
            </button>
          </li>
        ))}
      </ul>
      {allDone ? <p class="kid__all-done">{older ? '⭐ All done. Great work!' : '🎉 ⭐ All done! 🎉'}</p> : null}
    </>
  );
}

import { useCallback, useState } from 'preact/hooks';
import { ActivityHost } from '../activities/ActivityHost';
import type { ActivityResult } from '../activities/types';
import type { KidItem } from './KidHome';

type Props = {
  item: KidItem;
  older: boolean;
  onResult(r: ActivityResult): void;
  onHome(): void;
};

/** Runs one assigned activity in solo or parent mode; a star when it is finished. */
export function PracticeRunner({ item, older, onResult, onHome }: Props) {
  const [finished, setFinished] = useState(false);
  const handle = useCallback((r: ActivityResult) => {
    onResult(r);
    setFinished(true);
  }, [onResult]);
  return (
    <div class="kid__practice">
      <button type="button" class="kid__home tap-target" onClick={onHome}>🏠 Home</button>
      {finished ? (
        <div class="kid__star" role="status">
          <p class="kid__star-big" aria-hidden="true">⭐</p>
          <p>{older ? 'Well done!' : 'Great job! 🎉'}</p>
        </div>
      ) : (
        <ActivityHost key={item.activity.id} activity={item.activity} mode={item.mode} onResult={handle} />
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import type { Unit } from '../content/schema';
import type { ActivityResult } from '../activities/types';
import type { KidAssignment, ProgressStore } from '../store/types';
import { AskMrIsaac } from './AskMrIsaac';
import { KidHome, type KidItem } from './KidHome';
import { PracticeRunner } from './PracticeRunner';

export const KID_CODE_KEY = 'ylb.kid.code';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): StorageLike | null {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

function readCode(s: StorageLike | null): string {
  try { return s?.getItem(KID_CODE_KEY) ?? ''; } catch { return ''; }
}

function saveCode(s: StorageLike | null, code: string) {
  try { s?.setItem(KID_CODE_KEY, code); } catch { /* private mode: link still works this time */ }
}

type Props = {
  store: ProgressStore;
  units: Unit[];
  /** Code from the link (`#/k/<code>`); empty means "use the one saved on this tablet". */
  code: string;
  storage?: StorageLike | null;
};

type State = { status: 'loading' } | { status: 'unknown' } | { status: 'ready'; kid: KidAssignment };

/** The child's tablet: links the device to one child, then shows their practice. */
export function KidApp({ store, units, code, storage = defaultStorage() }: Props) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [open, setOpen] = useState<KidItem | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());

  useEffect(() => {
    let live = true;
    const fromLink = code.replace(/\s+/g, '').toUpperCase();
    const c = fromLink || readCode(storage);
    setState({ status: 'loading' });
    (c ? store.getAssignmentByCode(c) : Promise.resolve(null))
      .then(kid => {
        if (!live) return;
        if (!kid) return setState({ status: 'unknown' });
        if (fromLink) saveCode(storage, fromLink); // only a code that works replaces the saved one
        setState({ status: 'ready', kid });
      })
      .catch(() => live && setState({ status: 'unknown' }));
    return () => { live = false; };
  }, [store, code, storage]);

  const items = useMemo<KidItem[]>(() => {
    if (state.status !== 'ready') return [];
    const all = units.flatMap(u => u.lessons).flatMap(l => l.activities);
    return state.kid.assignment.activityIds.flatMap(id => {
      const activity = all.find(a => a.id === id);
      if (!activity) return []; // an activity removed from the book since it was sent
      return [{ activity, mode: activity.homework.includes('solo') ? 'solo' : 'parent' } as KidItem];
    });
  }, [state, units]);

  const assignmentId = state.status === 'ready' ? state.kid.assignment.id : '';
  const onResult = useCallback((r: ActivityResult) => {
    setDone(d => new Set(d).add(r.activityId));
    void store.recordResult(assignmentId, r).catch(() => { /* kept by the activity's star; sync retries later */ });
  }, [store, assignmentId]);

  if (state.status === 'loading') return <main class="kid kid--loading" aria-busy="true"><p>⏳</p></main>;
  if (state.status === 'unknown') return <AskMrIsaac />;

  const older = state.kid.student.grade >= 3;
  return (
    <main class={`kid ${older ? 'kid--older' : 'kid--young'}`}>
      {open ? (
        <PracticeRunner item={open} older={older} onResult={onResult} onHome={() => setOpen(null)} />
      ) : (
        <KidHome firstName={state.kid.student.firstName} older={older} items={items} done={done} onOpen={setOpen} />
      )}
    </main>
  );
}

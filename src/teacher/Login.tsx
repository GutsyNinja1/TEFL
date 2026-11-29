import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { ProgressStore } from '../store/types';

type Props = { store: ProgressStore; children: ComponentChildren };

/** Shows the teacher view only when the store says the teacher is logged in. */
export function TeacherGate({ store, children }: Props) {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    store.isTeacher().then(v => { if (live) setOk(v); }, () => { if (live) setOk(false); });
    return () => { live = false; };
  }, [store]);

  if (ok === null) return <p class="teacher__loading">Loading…</p>;
  if (!ok) {
    return (
      <main class="teacher-login">
        <h1>Teacher login</h1>
        <p>Only Mr. Isaac can open this page.</p>
      </main>
    );
  }
  return <>{children}</>;
}

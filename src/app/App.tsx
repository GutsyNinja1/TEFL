import { useEffect, useState } from 'preact/hooks';
import type { Unit } from '../content/schema';
import type { ProgressStore } from '../store/types';
import { TeacherApp } from '../teacher/TeacherApp';
import { KidApp } from '../kid/KidLink';
import { TeacherGate } from '../teacher/Login';
import { PrintView } from '../teacher/PrintView';
import { parseRoute, type Route } from './router';

type Props = { store: ProgressStore; units: Unit[] };

/** Picks the teacher or kid view from the URL hash and follows hash changes. */
export function App({ store, units }: Props) {
  const [route, setRoute] = useState<Route>(() => parseRoute(location.hash));
  useEffect(() => {
    const on = () => setRoute(parseRoute(location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  if (route.kind === 'kid') return <KidApp store={store} units={units} code={route.code} />;
  if (route.kind === 'print') {
    return (
      <TeacherGate store={store}>
        <PrintView units={units} unitId={route.unitId} lessonId={route.lessonId} />
      </TeacherGate>
    );
  }
  return <TeacherApp store={store} units={units} />;
}

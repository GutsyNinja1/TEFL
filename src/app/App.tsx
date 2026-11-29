import { useEffect, useState } from 'preact/hooks';
import type { Unit } from '../content/schema';
import type { ProgressStore } from '../store/types';
import { TeacherApp } from '../teacher/TeacherApp';
import { KidApp } from '../kid/KidLink';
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
  return route.kind === 'kid'
    ? <KidApp store={store} units={units} code={route.code} />
    : <TeacherApp store={store} units={units} />;
}

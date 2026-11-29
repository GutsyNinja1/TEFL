import { useState } from 'preact/hooks';
import type { Lesson, Unit } from '../content/schema';
import type { ProgressStore } from '../store/types';
import { TeacherGate } from './Login';
import { StudentList } from './StudentList';
import { StudentBook } from './StudentBook';
import { LessonRunner } from './LessonRunner';

type View = { kind: 'list' } | { kind: 'book'; id: string } | { kind: 'lesson'; id: string; lesson: Lesson };

type Props = { store: ProgressStore; units: Unit[] };

export function TeacherApp({ store, units }: Props) {
  const [view, setView] = useState<View>({ kind: 'list' });
  return (
    <TeacherGate store={store}>
      {view.kind === 'list' ? (
        <StudentList store={store} onOpen={id => setView({ kind: 'book', id })} />
      ) : view.kind === 'book' ? (
        <StudentBook
          store={store}
          studentId={view.id}
          units={units}
          onBack={() => setView({ kind: 'list' })}
          onRunLesson={lesson => setView({ kind: 'lesson', id: view.id, lesson })}
        />
      ) : (
        <LessonRunner lesson={view.lesson} onExit={() => setView({ kind: 'book', id: view.id })} />
      )}
    </TeacherGate>
  );
}

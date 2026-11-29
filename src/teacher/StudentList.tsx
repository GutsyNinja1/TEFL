import { useEffect, useState } from 'preact/hooks';
import type { Grade, ProgressStore, Student } from '../store/types';

type Props = { store: ProgressStore; onOpen(id: string): void };

export function StudentList({ store, onOpen }: Props) {
  const [students, setStudents] = useState<Student[] | null>(null);
  const [name, setName] = useState('');
  const [grade, setGrade] = useState<Grade>(2);
  const [error, setError] = useState('');

  const refresh = () => store.listStudents().then(setStudents);
  useEffect(() => { refresh(); }, [store]);

  const add = async (e: Event) => {
    e.preventDefault();
    if (!name.trim()) { setError('Type a first name.'); return; }
    setError('');
    await store.addStudent(name, grade);
    setName('');
    await refresh();
  };

  return (
    <main class="teacher student-list">
      <h1>My students</h1>
      {students === null ? <p>Loading…</p> : students.length === 0 ? <p>No students yet. Add one below.</p> : (
        <ul class="student-list__names" aria-label="Students">
          {students.map(s => (
            <li key={s.id}>
              <button type="button" class="tap-target student-list__name" onClick={() => onOpen(s.id)}>{s.firstName}</button>
            </li>
          ))}
        </ul>
      )}
      <form class="student-list__add" onSubmit={add}>
        <label>First name <input value={name} onInput={e => setName((e.target as HTMLInputElement).value)} /></label>
        <label>Grade{' '}
          <select value={String(grade)} onChange={e => setGrade(Number((e.target as HTMLSelectElement).value) as Grade)}>
            <option value="2">2</option><option value="3">3</option><option value="4">4</option>
          </select>
        </label>
        <button type="submit">Add student</button>
        {error ? <p role="alert">{error}</p> : null}
      </form>
    </main>
  );
}

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Activity, Lesson, Unit } from '../content/schema';
import type { Rating } from '../activities/types';
import type { ProgressStore, Student, StoredResult } from '../store/types';

type Props = {
  store: ProgressStore;
  studentId: string;
  units: Unit[];
  onBack(): void;
  onRunLesson(lesson: Lesson): void;
};

const RATING: Record<Rating, string> = { happy: '😀', ok: '🙂', unsure: '😕' };

/** Results of the assignment that has the most recent result. */
export function lastAssignmentResults(results: StoredResult[]): StoredResult[] {
  if (results.length === 0) return [];
  const latest = results.reduce((a, b) => (b.at >= a.at ? b : a));
  return results.filter(r => r.assignmentId === latest.assignmentId).sort((a, b) => a.at.localeCompare(b.at));
}

export function StudentBook({ store, studentId, units, onBack, onRunLesson }: Props) {
  const [student, setStudent] = useState<Student | null>(null);
  const [results, setResults] = useState<StoredResult[]>([]);
  const [missing, setMissing] = useState(false);
  const [placeAt, setPlaceAt] = useState('');
  const [off, setOff] = useState<Set<string>>(new Set());
  const [sentCode, setSentCode] = useState('');
  const [note, setNote] = useState('');

  const refresh = async () => {
    const s = (await store.listStudents()).find(x => x.id === studentId) ?? null;
    setMissing(!s);
    setStudent(s);
    if (s) setResults(await store.resultsFor(s.id));
  };
  useEffect(() => { refresh(); }, [store, studentId]);

  const activityById = useMemo(() => {
    const m = new Map<string, Activity>();
    for (const u of units) for (const l of u.lessons) for (const a of l.activities) m.set(a.id, a);
    return m;
  }, [units]);

  if (missing) return <main class="teacher"><p>This student was not found.</p><button type="button" onClick={onBack}>⬅️ Students</button></main>;
  if (!student) return <p>Loading…</p>;

  const unit = units.find(u => u.id === student.unitId);
  const lesson = unit?.lessons.find(l => l.id === student.lessonId);
  const homework = lesson ? lesson.activities.filter(a => a.homework.length > 0) : [];
  const chosen = homework.filter(a => !off.has(a.id)).map(a => a.id);
  const last = lastAssignmentResults(results);

  const place = async () => {
    const [u, l] = placeAt.split('/');
    if (!u || !l) return;
    await store.placeStudent(student.id, u, l);
    setOff(new Set());
    setSentCode('');
    await refresh();
  };

  const send = async () => {
    if (!lesson || chosen.length === 0) return;
    await store.assign(student.id, lesson.id, chosen);
    setSentCode(student.linkCode);
  };

  const toggle = (id: string) => {
    const next = new Set(off);
    if (next.has(id)) next.delete(id); else next.add(id);
    setOff(next);
    setSentCode('');
  };

  const addNote = async (e: Event) => {
    e.preventDefault();
    const text = note.trim();
    if (!text) return;
    await store.addNote(student.id, text);
    setNote('');
    await refresh();
  };

  return (
    <main class="teacher student-book">
      <button type="button" onClick={onBack}>⬅️ Students</button>
      <h2>{student.firstName}</h2>
      <p class="student-book__grade">Grade {student.grade}</p>

      <section class="student-book__where" aria-labelledby="sb-where">
        <h3 id="sb-where">In the book</h3>
        <p class="student-book__position">
          {unit && lesson ? `Unit ${unit.order}: ${unit.title} · Lesson: ${lesson.title}` : 'Not placed yet'}
        </p>
        {lesson ? <button type="button" class="tap-target" onClick={() => onRunLesson(lesson)}>▶️ Run lesson</button> : null}
        {unit && lesson ? (
          <a class="student-book__print" href={`#/print/${encodeURIComponent(unit.id)}/${encodeURIComponent(lesson.id)}`}>🖨️ Print pages</a>
        ) : null}
        <div class="student-book__place">
          <label>Place at{' '}
            <select value={placeAt} onChange={e => setPlaceAt((e.target as HTMLSelectElement).value)}>
              <option value="">Choose a lesson…</option>
              {units.map(u => u.lessons.map(l => (
                <option key={`${u.id}/${l.id}`} value={`${u.id}/${l.id}`}>{`Unit ${u.order} · ${l.title}`}</option>
              )))}
            </select>
          </label>
          <button type="button" disabled={!placeAt} onClick={place}>Place</button>
        </div>
      </section>

      {lesson ? (
        <section class="student-book__practice" aria-labelledby="sb-practice">
          <h3 id="sb-practice">Home practice for this lesson</h3>
          {homework.length === 0 ? <p>This lesson has no home practice.</p> : (
            <ul class="student-book__toggles">
              {homework.map(a => (
                <li key={a.id}>
                  <label>
                    <input type="checkbox" value={a.id} checked={!off.has(a.id)} onChange={() => toggle(a.id)} />{' '}
                    {a.homework.includes('solo') ? '🧒 ' : ''}{a.homework.includes('parent') ? '👨‍👩‍👧 ' : ''}{a.instructionEn}
                  </label>
                </li>
              ))}
            </ul>
          )}
          <button type="button" class="tap-target" disabled={chosen.length === 0} onClick={send}>📨 Send practice</button>
          {sentCode ? (
            <p class="student-book__sent" role="status">
              Sent! Link code: <strong>{sentCode}</strong> · <a href={`#/k/${sentCode}`}>{`#/k/${sentCode}`}</a>
            </p>
          ) : null}
        </section>
      ) : null}

      <section class="student-book__results" aria-labelledby="sb-results">
        <h3 id="sb-results">Last results</h3>
        {last.length === 0 ? <p>No results yet.</p> : (
          <ul>
            {last.map(r => (
              <li key={`${r.activityId}|${r.at}`} class="result">
                <span class="result__activity">{activityById.get(r.activityId)?.instructionEn ?? r.activityId}</span>{' '}
                <span class="result__score">{`${r.correct} / ${r.total}`}</span>{' '}
                <span class="result__mode">{r.mode === 'parent' ? '👨‍👩‍👧 with a grown-up' : r.mode === 'solo' ? '🧒 alone' : r.mode}</span>{' '}
                {r.rating ? <span class="result__rating" title={r.rating}>{RATING[r.rating]}</span> : null}
                {r.mistakes.length > 0 ? (
                  <span class="result__mistakes"> Mistakes: {r.mistakes.map((m, i) => <span key={i} class="mistake">{m}</span>)}</span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section class="student-book__notes" aria-labelledby="sb-notes">
        <h3 id="sb-notes">Notes</h3>
        {student.notes.length === 0 ? <p>No notes yet.</p> : (
          <ul>
            {[...student.notes].reverse().map(n => (
              <li key={n.at + n.text}><time dateTime={n.at}>{new Date(n.at).toLocaleDateString('tr-TR')}</time> <span lang="tr">{n.text}</span></li>
            ))}
          </ul>
        )}
        <form onSubmit={addNote}>
          <label>New note <textarea value={note} onInput={e => setNote((e.target as HTMLTextAreaElement).value)} /></label>
          <button type="submit">Add note</button>
        </form>
      </section>
    </main>
  );
}

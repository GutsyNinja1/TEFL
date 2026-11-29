import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import '../../src/activities';
import u01json from '../../content/book1/units/u01-where-things-are.json';
import { loadUnit } from '../../src/content/loader';
import { LocalProgressStore } from '../../src/store/localStore';
import { TeacherApp } from '../../src/teacher/TeacherApp';
import { StudentBook } from '../../src/teacher/StudentBook';
import { TeacherGate } from '../../src/teacher/Login';
import { LessonRunner } from '../../src/teacher/LessonRunner';

const u01 = loadUnit(u01json);
const units = [u01];

afterEach(() => cleanup());

describe('Teacher view', () => {
  it('student list shows Hüseyin Efe and Zümra correctly and opens their book', async () => {
    const store = new LocalProgressStore(null);
    await store.addStudent('Zümra', 3);
    await store.addStudent('Hüseyin Efe', 2);
    await store.addStudent('İpek', 4);
    await store.addStudent('Ilgın', 4);
    render(<TeacherApp store={store} units={units} />);
    const list = await screen.findByRole('list', { name: /students/i });
    const names = within(list).getAllByRole('button').map(b => b.textContent);
    expect(names).toEqual(['Hüseyin Efe', 'Ilgın', 'İpek', 'Zümra']);
    fireEvent.click(within(list).getByRole('button', { name: 'Hüseyin Efe' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Hüseyin Efe' })).toBeTruthy();
    expect(screen.getByText(/not placed yet/i)).toBeTruthy();
  });

  it('can add a student with a Turkish name from the list', async () => {
    const store = new LocalProgressStore(null);
    render(<TeacherApp store={store} units={units} />);
    fireEvent.input(await screen.findByLabelText(/first name/i), { target: { value: '  Şükrü ' } });
    fireEvent.click(screen.getByRole('button', { name: /add student/i }));
    expect(await screen.findByRole('button', { name: 'Şükrü' })).toBeTruthy();
    expect((await store.listStudents())[0].firstName).toBe('Şükrü');
  });

  it('place at unit moves the bookmark to the chosen lesson', async () => {
    const store = new LocalProgressStore(null);
    const s = await store.addStudent('Duru', 2);
    render(<StudentBook store={store} studentId={s.id} units={units} onBack={() => {}} onRunLesson={() => {}} />);
    fireEvent.change(await screen.findByLabelText(/place at/i), { target: { value: 'u01-where-things-are/u01-l2' } });
    fireEvent.click(screen.getByRole('button', { name: /^place$/i }));
    await waitFor(async () => expect((await store.listStudents())[0].lessonId).toBe('u01-l2'));
    await waitFor(() => expect(document.querySelector('.student-book__position')!.textContent).toMatch(/Next to, behind/));
  });

  it('send practice creates an assignment with only toggled-on activities and shows the link code', async () => {
    const store = new LocalProgressStore(null);
    const s = await store.addStudent('Zümra', 3);
    await store.placeStudent(s.id, 'u01-where-things-are', 'u01-l1');
    render(<StudentBook store={store} studentId={s.id} units={units} onBack={() => {}} onRunLesson={() => {}} />);
    const lesson = u01.lessons.find(l => l.id === 'u01-l1')!;
    const homework = lesson.activities.filter(a => a.homework.length > 0).map(a => a.id);
    expect(homework.length).toBeGreaterThan(1);
    const boxes = await screen.findAllByRole('checkbox');
    expect(boxes.map(b => (b as HTMLInputElement).value)).toEqual(homework);
    expect(boxes.every(b => (b as HTMLInputElement).checked)).toBe(true);
    fireEvent.click(boxes[0]); // switch the first one off
    fireEvent.click(screen.getByRole('button', { name: /send practice/i }));
    expect(await screen.findByText(s.linkCode)).toBeTruthy();
    const got = await store.getAssignmentByCode(s.linkCode);
    expect(got?.assignment.lessonId).toBe('u01-l1');
    expect(got?.assignment.activityIds).toEqual(homework.slice(1));
  });

  it('results panel lists mistakes from the last assignment', async () => {
    const store = new LocalProgressStore(null);
    const s = await store.addStudent('Kerem', 2);
    await store.placeStudent(s.id, 'u01-where-things-are', 'u01-l1');
    const old = await store.assign(s.id, 'u01-l1', ['u01-l1-words']);
    await store.recordResult(old.id, { activityId: 'u01-l1-words', correct: 1, total: 2, mistakes: ['lamp'], mode: 'solo', at: '2026-11-01T10:00:00.000Z' });
    const last = await store.assign(s.id, 'u01-l1', ['u01-l1-words', 'u01-l1-letters']);
    await store.recordResult(last.id, { activityId: 'u01-l1-words', correct: 4, total: 6, mistakes: ['bed', 'under'], mode: 'solo', at: '2026-11-08T10:00:00.000Z' });
    await store.recordResult(last.id, { activityId: 'u01-l1-letters', correct: 1, total: 1, mistakes: [], mode: 'parent', rating: 'unsure', at: '2026-11-08T10:05:00.000Z' });
    render(<StudentBook store={store} studentId={s.id} units={units} onBack={() => {}} onRunLesson={() => {}} />);
    const panel = await screen.findByRole('region', { name: /last results/i });
    await within(panel).findByText('bed');
    const mistakes = panel.querySelectorAll('.mistake');
    expect([...mistakes].map(m => m.textContent)).toEqual(['bed', 'under']);
    expect(within(panel).queryByText('lamp')).toBeNull();
    expect(within(panel).getByText(/4\s*\/\s*6/)).toBeTruthy();
    expect(within(panel).getByText(/with a grown-up/i)).toBeTruthy();
    expect(within(panel).getByText('😕')).toBeTruthy();
  });

  it('adds a note with Turkish text', async () => {
    const store = new LocalProgressStore(null);
    const s = await store.addStudent('Eymen', 4);
    render(<StudentBook store={store} studentId={s.id} units={units} onBack={() => {}} onRunLesson={() => {}} />);
    fireEvent.input(await screen.findByLabelText(/new note/i), { target: { value: 'Çok iyi, ığdır şişe' } });
    fireEvent.click(screen.getByRole('button', { name: /add note/i }));
    expect(await screen.findByText('Çok iyi, ığdır şişe')).toBeTruthy();
    expect((await store.listStudents())[0].notes[0].text).toBe('Çok iyi, ığdır şişe');
  });

  it('lesson runner steps through the lesson activities in lesson mode', () => {
    const lesson = u01.lessons[0];
    render(<LessonRunner lesson={lesson} onExit={() => {}} />);
    const first = document.querySelector('[data-activity-id]')!;
    expect(first.getAttribute('data-activity-id')).toBe(lesson.activities[0].id);
    expect(first.classList.contains('activity--lesson')).toBe(true);
    expect(screen.getByText(`1 / ${lesson.activities.length}`)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(document.querySelector('[data-activity-id]')!.getAttribute('data-activity-id')).toBe(lesson.activities[1].id);
  });

  it('login gate hides the teacher view when not logged in', async () => {
    const yes = new LocalProgressStore(null);
    const { unmount } = render(<TeacherGate store={yes}><p>secret list</p></TeacherGate>);
    expect(await screen.findByText('secret list')).toBeTruthy();
    unmount();
    const no = new LocalProgressStore(null);
    no.isTeacher = async () => false;
    render(<TeacherGate store={no}><p>secret list</p></TeacherGate>);
    expect(await screen.findByText(/teacher login/i)).toBeTruthy();
    expect(screen.queryByText('secret list')).toBeNull();
  });
  it('student book links to the print page for the current lesson', async () => {
    const store = new LocalProgressStore(null);
    const s = await store.addStudent('Zümra', 3);
    await store.placeStudent(s.id, 'u01-where-things-are', 'u01-l2');
    render(<StudentBook store={store} studentId={s.id} units={units} onBack={() => {}} onRunLesson={() => {}} />);
    const link = await screen.findByRole('link', { name: /print/i });
    expect(link.getAttribute('href')).toBe('#/print/u01-where-things-are/u01-l2');
  });
});

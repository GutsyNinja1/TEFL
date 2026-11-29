// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { SupabaseProgressStore, type SyncBackend } from '../../src/store/supabaseStore';
import type { ActivityResult } from '../../src/activities/types';
import type { Assignment, KidAssignment, Student, StoredResult } from '../../src/store/types';

class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.has(k) ? this.data.get(k)! : null; }
  setItem(k: string, v: string) { this.data.set(k, String(v)); }
}

const result = (over: Partial<ActivityResult> = {}): ActivityResult => ({
  activityId: 'u01-l1-a1', correct: 3, total: 4, mistakes: ['box'], mode: 'solo', at: '2026-11-29T10:00:00.000Z', ...over,
});

const kidAssignment: KidAssignment = {
  student: { firstName: 'Zümra', grade: 2 },
  assignment: { id: 'as1', studentId: 'st1', lessonId: 'u01-l1', activityIds: ['u01-l1-a1', 'u01-l1-a2'], createdAt: '2026-11-29T09:00:00.000Z' },
};

/** An in-memory server that behaves like the SQL: results are unique on (assignment_id, activity_id, at). */
function fakeBackend(opts: { teacher?: string | null } = {}) {
  const server = { students: [] as Student[], assignments: [] as Assignment[], results: [] as StoredResult[] };
  const key = (r: StoredResult) => `${r.assignmentId}|${r.activityId}|${r.at}`;
  let online = true;
  const offline = () => { if (!online) throw new TypeError('Failed to fetch'); };
  const b = {
    teacherEmail: vi.fn(async () => (opts.teacher === undefined ? null : opts.teacher)),
    sendLoginLink: vi.fn(async () => {}),
    signOut: vi.fn(async () => {}),
    listStudents: vi.fn(async () => { offline(); return server.students.map(s => ({ ...s })); }),
    insertStudent: vi.fn(async (s: Student) => {
      offline();
      if (server.students.some(x => x.linkCode === s.linkCode)) throw Object.assign(new Error('duplicate key'), { code: '23505' });
      server.students.push({ ...s });
    }),
    updateStudent: vi.fn(async (id: string, patch: Partial<Student>) => { offline(); Object.assign(server.students.find(s => s.id === id)!, patch); }),
    insertAssignment: vi.fn(async (a: Assignment) => { offline(); server.assignments.push({ ...a }); }),
    listAssignments: vi.fn(async (studentId: string) => { offline(); return server.assignments.filter(a => a.studentId === studentId); }),
    listResults: vi.fn(async (ids: string[]) => { offline(); return server.results.filter(r => ids.includes(r.assignmentId)); }),
    getAssignment: vi.fn(async (code: string): Promise<KidAssignment | null> => { offline(); return code === 'ABC234' ? kidAssignment : null; }),
    recordResult: vi.fn(async (_code: string, r: StoredResult): Promise<'ok' | 'duplicate'> => {
      offline();
      if (server.results.some(x => key(x) === key(r))) return 'duplicate';
      server.results.push({ ...r });
      return 'ok';
    }),
  } satisfies SyncBackend;
  return { b, server, setOnline: (v: boolean) => { online = v; } };
}

async function kidStore(storage = new MemoryStorage()) {
  const f = fakeBackend();
  const store = new SupabaseProgressStore(f.b, storage);
  await store.getAssignmentByCode('abc 234');
  return { ...f, store, storage };
}

describe('SupabaseProgressStore — kid sync', () => {
  it('flush sends pending results once and clears them', async () => {
    const { store, b, server, setOnline } = await kidStore();
    setOnline(false);
    await store.recordResult('as1', result());
    await store.recordResult('as1', result({ activityId: 'u01-l1-a2' }));
    expect(store.pendingSync()).toHaveLength(2);
    setOnline(true);
    b.recordResult.mockClear(); // forget the attempts that failed while offline
    // two flushes racing (the "online" event and app start) must still send each result once
    await Promise.all([store.flush(), store.flush()]);
    expect(b.recordResult).toHaveBeenCalledTimes(2);
    expect(server.results).toHaveLength(2);
    expect(store.pendingSync()).toEqual([]);
    await store.flush();
    expect(server.results).toHaveLength(2);
  });

  it('sends with the tablet code and the stored assignment id', async () => {
    const { store, b } = await kidStore();
    await store.recordResult('as1', result());
    expect(b.recordResult).toHaveBeenCalledWith('ABC234', { ...result(), assignmentId: 'as1' });
  });

  it('duplicate result is ignored by the unique key', async () => {
    const { store, server, b } = await kidStore();
    await store.recordResult('as1', result());
    await store.recordResult('as1', result()); // same (assignment, activity, at): a double tap
    expect(server.results).toHaveLength(1);
    // the server already has it (e.g. sent before the tablet crashed): "duplicate" still clears the queue
    server.results.push({ ...result({ activityId: 'u01-l1-a2' }), assignmentId: 'as1' });
    await store.recordResult('as1', result({ activityId: 'u01-l1-a2' }));
    expect(b.recordResult).toHaveBeenLastCalledWith('ABC234', expect.objectContaining({ activityId: 'u01-l1-a2' }));
    expect(server.results).toHaveLength(2);
    expect(store.pendingSync()).toEqual([]);
  });

  it('an offline result survives a reload and syncs later', async () => {
    const storage = new MemoryStorage();
    const first = await kidStore(storage);
    first.setOnline(false);
    await first.store.recordResult('as1', result());
    const f2 = fakeBackend();
    const reloaded = new SupabaseProgressStore(f2.b, storage);
    expect(reloaded.pendingSync()).toHaveLength(1);
    await reloaded.flush();
    expect(f2.server.results).toHaveLength(1);
    expect(reloaded.pendingSync()).toEqual([]);
  });

  it('the kid page works offline from the last assignment it saw', async () => {
    const storage = new MemoryStorage();
    const { setOnline, store } = await kidStore(storage);
    setOnline(false);
    expect(await store.getAssignmentByCode('ABC234')).toEqual(kidAssignment);
    expect(await store.getAssignmentByCode('ZZZ999')).toBeNull();
  });

  it('an unknown code is null, not an error', async () => {
    const { store } = await kidStore();
    expect(await store.getAssignmentByCode('ZZZ999')).toBeNull();
  });

  it('kid RPC cannot list students: without the teacher login nothing is read from the tables', async () => {
    const { store, b } = await kidStore();
    expect(await store.isTeacher()).toBe(false);
    await expect(store.listStudents()).rejects.toThrow(/teacher/i);
    await expect(store.resultsFor('st1')).rejects.toThrow(/teacher/i);
    expect(b.listStudents).not.toHaveBeenCalled();
    expect(b.listResults).not.toHaveBeenCalled();
  });
});

describe('SupabaseProgressStore — teacher', () => {
  const teacherStore = () => {
    const f = fakeBackend({ teacher: 'izzet@example.com' });
    return { ...f, store: new SupabaseProgressStore(f.b, new MemoryStorage()) };
  };

  it('is the teacher when logged in, and login/logout go to the backend', async () => {
    const { store, b } = teacherStore();
    expect(await store.isTeacher()).toBe(true);
    await store.signIn(' izzet@example.com ');
    expect(b.sendLoginLink).toHaveBeenCalledWith('izzet@example.com');
    await store.signOut();
    expect(b.signOut).toHaveBeenCalled();
  });

  it('adds students (Turkish names, Turkish sort) and retries a clashing link code', async () => {
    const { store, b, server } = teacherStore();
    b.insertStudent.mockRejectedValueOnce(Object.assign(new Error('duplicate key'), { code: '23505' }));
    const s = await store.addStudent('  Zümra ', 2);
    await store.addStudent('İpek', 3);
    await store.addStudent('Hüseyin Efe', 4);
    expect(s.firstName).toBe('Zümra');
    expect(server.students).toHaveLength(3);
    expect((await store.listStudents()).map(x => x.firstName)).toEqual(['Hüseyin Efe', 'İpek', 'Zümra']);
  });

  it('places, notes, assigns and reads results back', async () => {
    const { store, server } = teacherStore();
    const s = await store.addStudent('Zümra', 2);
    await store.placeStudent(s.id, 'u01', 'u01-l1');
    await store.addNote(s.id, 'Great with prepositions');
    const a = await store.assign(s.id, 'u01-l1', ['u01-l1-a1']);
    server.results.push({ ...result({ at: '2026-11-29T11:00:00.000Z' }), assignmentId: a.id }, { ...result(), assignmentId: a.id });
    const [st] = await store.listStudents();
    expect(st).toMatchObject({ unitId: 'u01', lessonId: 'u01-l1' });
    expect(st.notes.map(n => n.text)).toEqual(['Great with prepositions']);
    expect((await store.resultsFor(s.id)).map(r => r.at)).toEqual(['2026-11-29T10:00:00.000Z', '2026-11-29T11:00:00.000Z']);
  });

  it('shows the last list it loaded when the teacher is offline', async () => {
    const { store, setOnline } = teacherStore();
    await store.addStudent('Zümra', 2);
    await store.listStudents();
    setOnline(false);
    expect((await store.listStudents()).map(s => s.firstName)).toEqual(['Zümra']);
  });
});

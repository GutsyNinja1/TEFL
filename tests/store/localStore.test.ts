// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LocalProgressStore } from '../../src/store/localStore';
import { LINK_CODE_ALPHABET } from '../../src/store/types';
import type { ActivityResult } from '../../src/activities/types';

class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.has(k) ? this.data.get(k)! : null; }
  setItem(k: string, v: string) { this.data.set(k, String(v)); }
  removeItem(k: string) { this.data.delete(k); }
}

const throwingStorage = {
  getItem(): string | null { throw new Error('SecurityError'); },
  setItem(): void { throw new Error('QuotaExceededError'); },
  removeItem(): void { throw new Error('SecurityError'); },
};

const result = (over: Partial<ActivityResult> = {}): ActivityResult => ({
  activityId: 'u01-l1-a1', correct: 3, total: 4, mistakes: ['box'], mode: 'solo', at: '2026-11-29T10:00:00.000Z', ...over,
});

async function storeWithAssignment(storage = new MemoryStorage()) {
  const store = new LocalProgressStore(storage);
  const s = await store.addStudent('Zümra', 2);
  const a = await store.assign(s.id, 'u01-l1', ['u01-l1-a1', 'u01-l1-a2']);
  return { store, s, a, storage };
}

describe('LocalProgressStore', () => {
  it('students sort Turkish-aware: [Duru, Enver Efe, Eymen, Hüseyin Efe, Kerem, Yusuf Mert, Zümra]', async () => {
    const store = new LocalProgressStore(new MemoryStorage());
    for (const n of ['Zümra', 'Kerem', 'Hüseyin Efe', 'Eymen', 'Yusuf Mert', 'Duru', 'Enver Efe']) await store.addStudent(n, 3);
    expect((await store.listStudents()).map(s => s.firstName)).toEqual(['Duru', 'Enver Efe', 'Eymen', 'Hüseyin Efe', 'Kerem', 'Yusuf Mert', 'Zümra']);
  });

  it('keeps Turkish letters in names exactly (İ, ı, ş, ğ, ü)', async () => {
    const storage = new MemoryStorage();
    await new LocalProgressStore(storage).addStudent('  İlkay Işıl Şiğü ', 4);
    const [s] = await new LocalProgressStore(storage).listStudents();
    expect(s.firstName).toBe('İlkay Işıl Şiğü');
  });

  it('new students get a 6-character link code without lookalike letters', async () => {
    const store = new LocalProgressStore(new MemoryStorage());
    const codes = new Set<string>();
    for (let i = 0; i < 20; i++) codes.add((await store.addStudent(`Kid ${i}`, 2)).linkCode);
    expect(codes.size).toBe(20);
    for (const c of codes) expect(c).toMatch(new RegExp(`^[${LINK_CODE_ALPHABET}]{6}$`));
    expect(LINK_CODE_ALPHABET).not.toMatch(/[01ILO]/);
  });

  it('rejects an empty name or a grade outside 2–4', async () => {
    const store = new LocalProgressStore(new MemoryStorage());
    await expect(store.addStudent('   ', 2)).rejects.toThrow();
    await expect(store.addStudent('Duru', 5 as never)).rejects.toThrow();
  });

  it('placeStudent and addNote persist', async () => {
    const storage = new MemoryStorage();
    const store = new LocalProgressStore(storage);
    const s = await store.addStudent('Kerem', 3);
    await store.placeStudent(s.id, 'u01', 'u01-l2');
    await store.addNote(s.id, 'Çok iyi! "under" karışıyor.');
    const [again] = await new LocalProgressStore(storage).listStudents();
    expect(again.unitId).toBe('u01');
    expect(again.lessonId).toBe('u01-l2');
    expect(again.notes).toHaveLength(1);
    expect(again.notes[0].text).toBe('Çok iyi! "under" karışıyor.');
    await expect(store.addNote('nope', 'x')).rejects.toThrow();
  });

  it('getAssignmentByCode finds the latest assignment by code, ignoring case and spaces', async () => {
    const { store, s } = await storeWithAssignment();
    const latest = await store.assign(s.id, 'u01-l2', ['u01-l2-a1']);
    const found = await store.getAssignmentByCode(` ${s.linkCode.toLowerCase()} `);
    expect(found).not.toBeNull();
    expect(found!.student).toEqual({ firstName: 'Zümra', grade: 2 });
    expect(found!.assignment.id).toBe(latest.id);
    expect(found!.assignment.activityIds).toEqual(['u01-l2-a1']);
  });

  it('getAssignmentByCode returns null for unknown code', async () => {
    const { store } = await storeWithAssignment();
    expect(await store.getAssignmentByCode('ZZZZZZ')).toBeNull();
    expect(await store.getAssignmentByCode('')).toBeNull();
  });

  it('recordResult twice with same activityId+at stores once', async () => {
    const { store, s, a } = await storeWithAssignment();
    await store.recordResult(a.id, result());
    await store.recordResult(a.id, result());
    await store.recordResult(a.id, result({ at: '2026-11-29T10:05:00.000Z', correct: 4, mistakes: [] }));
    expect(await store.resultsFor(s.id)).toHaveLength(2);
    expect(store.pendingSync()).toHaveLength(2);
  });

  it('results recorded offline appear in pendingSync', async () => {
    const { a, storage } = await storeWithAssignment();
    await new LocalProgressStore(storage).recordResult(a.id, result({ mode: 'parent', rating: 'happy' }));
    // the tablet reloads while still offline: the result is still queued
    const pending = new LocalProgressStore(storage).pendingSync();
    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({ assignmentId: a.id, activityId: 'u01-l1-a1', rating: 'happy' });
  });

  it('resultsFor only returns that student\'s results', async () => {
    const { store, s, a } = await storeWithAssignment();
    const other = await store.addStudent('Duru', 2);
    const b = await store.assign(other.id, 'u01-l1', ['u01-l1-a1']);
    await store.recordResult(a.id, result());
    await store.recordResult(b.id, result({ at: '2026-11-29T11:00:00.000Z' }));
    expect((await store.resultsFor(s.id)).map(r => r.at)).toEqual(['2026-11-29T10:00:00.000Z']);
    await expect(store.recordResult('unknown', result())).rejects.toThrow();
  });

  it('still works in memory when localStorage throws', async () => {
    const store = new LocalProgressStore(throwingStorage);
    const s = await store.addStudent('Eymen', 2);
    const a = await store.assign(s.id, 'u01-l1', ['u01-l1-a1']);
    await store.recordResult(a.id, result());
    expect(await store.resultsFor(s.id)).toHaveLength(1);
    expect(store.pendingSync()).toHaveLength(1);
  });

  it('ignores corrupt saved data instead of crashing', async () => {
    const storage = new MemoryStorage();
    storage.setItem('ylb.progress.v1', '{not json');
    expect(await new LocalProgressStore(storage).listStudents()).toEqual([]);
  });
});

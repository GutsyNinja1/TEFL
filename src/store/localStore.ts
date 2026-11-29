import type { ActivityResult } from '../activities/types';
import {
  LINK_CODE_ALPHABET, LINK_CODE_LENGTH,
  type Assignment, type Grade, type KidAssignment, type ProgressStore, type Student, type StoredResult,
} from './types';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

type Data = {
  students: Student[];
  assignments: Assignment[];
  results: StoredResult[];
  /** Keys of results not yet synced (Task 14 clears these). */
  pending: string[];
};

const KEY = 'ylb.progress.v1';
const empty = (): Data => ({ students: [], assignments: [], results: [], pending: [] });
const resultKey = (r: Pick<StoredResult, 'assignmentId' | 'activityId' | 'at'>) => `${r.assignmentId}|${r.activityId}|${r.at}`;

function randomInt(n: number): number {
  const c = globalThis.crypto;
  if (c?.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0] % n;
  return Math.floor(Math.random() * n);
}

function newId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function defaultStorage(): StorageLike | null {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

/** Progress kept on this device. If localStorage is missing or throws, it keeps working in memory. */
export class LocalProgressStore implements ProgressStore {
  private data: Data;

  constructor(private storage: StorageLike | null = defaultStorage()) {
    this.data = this.load();
  }

  private load(): Data {
    try {
      const raw = this.storage?.getItem(KEY);
      if (!raw) return empty();
      const d = JSON.parse(raw) as Partial<Data>;
      return {
        students: Array.isArray(d.students) ? d.students : [],
        assignments: Array.isArray(d.assignments) ? d.assignments : [],
        results: Array.isArray(d.results) ? d.results : [],
        pending: Array.isArray(d.pending) ? d.pending : [],
      };
    } catch {
      return empty();
    }
  }

  private save(): void {
    try { this.storage?.setItem(KEY, JSON.stringify(this.data)); } catch { /* keep in memory */ }
  }

  private student(id: string): Student {
    const s = this.data.students.find(x => x.id === id);
    if (!s) throw new Error(`Unknown student ${id}`);
    return s;
  }

  private newLinkCode(): string {
    const taken = new Set(this.data.students.map(s => s.linkCode));
    for (;;) {
      let code = '';
      for (let i = 0; i < LINK_CODE_LENGTH; i++) code += LINK_CODE_ALPHABET[randomInt(LINK_CODE_ALPHABET.length)];
      if (!taken.has(code)) return code;
    }
  }

  async isTeacher(): Promise<boolean> {
    return true;
  }

  async listStudents(): Promise<Student[]> {
    return [...this.data.students].sort((a, b) => a.firstName.localeCompare(b.firstName, 'tr'));
  }

  async addStudent(firstName: string, grade: Grade): Promise<Student> {
    const name = firstName.trim().normalize('NFC');
    if (!name) throw new Error('First name is required');
    if (![2, 3, 4].includes(grade)) throw new Error('Grade must be 2, 3 or 4');
    const s: Student = { id: newId(), firstName: name, grade, unitId: '', lessonId: '', notes: [], linkCode: this.newLinkCode() };
    this.data.students.push(s);
    this.save();
    return { ...s };
  }

  async placeStudent(id: string, unitId: string, lessonId: string): Promise<void> {
    const s = this.student(id);
    s.unitId = unitId;
    s.lessonId = lessonId;
    this.save();
  }

  async addNote(id: string, text: string): Promise<void> {
    this.student(id).notes.push({ at: new Date().toISOString(), text });
    this.save();
  }

  async assign(studentId: string, lessonId: string, activityIds: string[]): Promise<Assignment> {
    this.student(studentId);
    const a: Assignment = { id: newId(), studentId, lessonId, activityIds: [...activityIds], createdAt: new Date().toISOString() };
    this.data.assignments.push(a);
    this.save();
    return { ...a, activityIds: [...a.activityIds] };
  }

  async getAssignmentByCode(code: string): Promise<KidAssignment | null> {
    const c = code.replace(/\s+/g, '').toUpperCase();
    if (!c) return null;
    const s = this.data.students.find(x => x.linkCode === c);
    if (!s) return null;
    // latest = last pushed (createdAt can tie within one millisecond)
    const mine = this.data.assignments.filter(a => a.studentId === s.id);
    const a = mine[mine.length - 1];
    if (!a) return null;
    return { student: { firstName: s.firstName, grade: s.grade }, assignment: { ...a, activityIds: [...a.activityIds] } };
  }

  async recordResult(assignmentId: string, r: ActivityResult): Promise<void> {
    if (!this.data.assignments.some(a => a.id === assignmentId)) throw new Error(`Unknown assignment ${assignmentId}`);
    const stored: StoredResult = { ...r, mistakes: [...r.mistakes], assignmentId };
    const key = resultKey(stored);
    if (this.data.results.some(x => resultKey(x) === key)) return;
    this.data.results.push(stored);
    this.data.pending.push(key);
    this.save();
  }

  async resultsFor(studentId: string): Promise<StoredResult[]> {
    const ids = new Set(this.data.assignments.filter(a => a.studentId === studentId).map(a => a.id));
    return this.data.results.filter(r => ids.has(r.assignmentId)).sort((a, b) => a.at.localeCompare(b.at)).map(r => ({ ...r }));
  }

  pendingSync(): StoredResult[] {
    const keys = new Set(this.data.pending);
    return this.data.results.filter(r => keys.has(resultKey(r))).map(r => ({ ...r }));
  }
}

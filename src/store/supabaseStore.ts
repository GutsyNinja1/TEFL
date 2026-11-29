import type { ActivityResult } from '../activities/types';
import {
  LINK_CODE_ALPHABET, LINK_CODE_LENGTH,
  type Assignment, type Grade, type KidAssignment, type ProgressStore, type Student, type StoredResult,
} from './types';

/**
 * What the store needs from the server. `supabaseBackend.ts` implements it with supabase-js;
 * tests use an in-memory fake. Table calls only work for the teacher (row level security);
 * kid tablets only ever use `getAssignment` and `recordResult`, which need the tablet's code.
 */
export interface SyncBackend {
  /** The logged-in teacher's email, or null when nobody is logged in on this device. */
  teacherEmail(): Promise<string | null>;
  sendLoginLink(email: string): Promise<void>;
  signOut(): Promise<void>;
  listStudents(): Promise<Student[]>;
  /** Rejects with `{ code: '23505' }` when the link code is already taken. */
  insertStudent(s: Student): Promise<void>;
  updateStudent(id: string, patch: Partial<Pick<Student, 'unitId' | 'lessonId' | 'notes'>>): Promise<void>;
  insertAssignment(a: Assignment): Promise<void>;
  listAssignments(studentId: string): Promise<Assignment[]>;
  listResults(assignmentIds: string[]): Promise<StoredResult[]>;
  getAssignment(code: string): Promise<KidAssignment | null>;
  /** 'duplicate' when the server already has this (assignmentId, activityId, at). */
  recordResult(code: string, r: StoredResult): Promise<'ok' | 'duplicate'>;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

type Cache = {
  /** Results waiting to be sent, with the tablet code that may send them. */
  queue: { code: string; result: StoredResult }[];
  /** Last assignment seen per code, so the kid page opens offline. */
  kid: Record<string, KidAssignment | null>;
  /** Which code an assignment came from. */
  codeOf: Record<string, string>;
  /** Teacher's last loaded student list, shown when offline. */
  students: Student[];
};

const KEY = 'ylb.sync.v1';
const empty = (): Cache => ({ queue: [], kid: {}, codeOf: {}, students: [] });
const resultKey = (r: Pick<StoredResult, 'assignmentId' | 'activityId' | 'at'>) => `${r.assignmentId}|${r.activityId}|${r.at}`;
const normCode = (code: string) => code.replace(/\s+/g, '').toUpperCase();
const byName = (a: Student, b: Student) => a.firstName.localeCompare(b.firstName, 'tr');

function defaultStorage(): StorageLike | null {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

function newId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  // RFC 4122 v4 shape, for old browsers
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
    const r = Math.floor(Math.random() * 16);
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function newLinkCode(): string {
  const c = globalThis.crypto;
  let code = '';
  for (let i = 0; i < LINK_CODE_LENGTH; i++) {
    const n = c?.getRandomValues ? c.getRandomValues(new Uint32Array(1))[0] : Math.floor(Math.random() * 2 ** 32);
    code += LINK_CODE_ALPHABET[n % LINK_CODE_ALPHABET.length];
  }
  return code;
}

/** A network failure (offline, timeout), as opposed to the server saying no. */
const isNetworkError = (e: unknown) =>
  e instanceof TypeError || (typeof e === 'object' && e !== null && /fetch|network/i.test(String((e as { message?: unknown }).message)));

/**
 * Progress kept in Supabase. The teacher reads and writes the tables (after the email login);
 * a kid tablet uses its code only. Kid results go into a local queue first and are sent by `flush()`,
 * so a result made offline is kept and sent later, once, keyed by (assignmentId, activityId, at).
 */
export class SupabaseProgressStore implements ProgressStore {
  private cache: Cache;
  private flushing: Promise<void> | null = null;

  constructor(private backend: SyncBackend, private storage: StorageLike | null = defaultStorage()) {
    this.cache = this.load();
  }

  private load(): Cache {
    try {
      const raw = this.storage?.getItem(KEY);
      if (!raw) return empty();
      const d = JSON.parse(raw) as Partial<Cache>;
      return {
        queue: Array.isArray(d.queue) ? d.queue : [],
        kid: d.kid && typeof d.kid === 'object' ? d.kid : {},
        codeOf: d.codeOf && typeof d.codeOf === 'object' ? d.codeOf : {},
        students: Array.isArray(d.students) ? d.students : [],
      };
    } catch {
      return empty();
    }
  }

  private save(): void {
    try { this.storage?.setItem(KEY, JSON.stringify(this.cache)); } catch { /* keep in memory */ }
  }

  private async requireTeacher(): Promise<void> {
    if (!(await this.isTeacher())) throw new Error('Teacher login required');
  }

  async isTeacher(): Promise<boolean> {
    try { return (await this.backend.teacherEmail()) !== null; } catch { return false; }
  }

  async signIn(email: string): Promise<void> {
    await this.backend.sendLoginLink(email.trim());
  }

  async signOut(): Promise<void> {
    await this.backend.signOut();
    this.cache.students = [];
    this.save();
  }

  async listStudents(): Promise<Student[]> {
    await this.requireTeacher();
    try {
      const list = (await this.backend.listStudents()).sort(byName);
      this.cache.students = list;
      this.save();
      return list.map(s => ({ ...s, notes: [...s.notes] }));
    } catch (e) {
      if (isNetworkError(e)) return [...this.cache.students].sort(byName);
      throw e;
    }
  }

  async addStudent(firstName: string, grade: Grade): Promise<Student> {
    await this.requireTeacher();
    const name = firstName.trim().normalize('NFC');
    if (!name) throw new Error('First name is required');
    if (![2, 3, 4].includes(grade)) throw new Error('Grade must be 2, 3 or 4');
    for (let tries = 0; ; tries++) {
      const s: Student = { id: newId(), firstName: name, grade, unitId: '', lessonId: '', notes: [], linkCode: newLinkCode() };
      try {
        await this.backend.insertStudent(s);
        return s;
      } catch (e) {
        const clash = typeof e === 'object' && e !== null && (e as { code?: string }).code === '23505';
        if (!clash || tries >= 5) throw e;
      }
    }
  }

  async placeStudent(id: string, unitId: string, lessonId: string): Promise<void> {
    await this.requireTeacher();
    await this.backend.updateStudent(id, { unitId, lessonId });
  }

  async addNote(id: string, text: string): Promise<void> {
    await this.requireTeacher();
    const s = (await this.backend.listStudents()).find(x => x.id === id);
    if (!s) throw new Error(`Unknown student ${id}`);
    await this.backend.updateStudent(id, { notes: [...s.notes, { at: new Date().toISOString(), text }] });
  }

  async assign(studentId: string, lessonId: string, activityIds: string[]): Promise<Assignment> {
    await this.requireTeacher();
    const a: Assignment = { id: newId(), studentId, lessonId, activityIds: [...activityIds], createdAt: new Date().toISOString() };
    await this.backend.insertAssignment(a);
    return a;
  }

  async getAssignmentByCode(code: string): Promise<KidAssignment | null> {
    const c = normCode(code);
    if (!c) return null;
    try {
      const ka = await this.backend.getAssignment(c);
      this.cache.kid[c] = ka;
      if (ka) this.cache.codeOf[ka.assignment.id] = c;
      this.save();
      return ka;
    } catch (e) {
      if (isNetworkError(e)) return this.cache.kid[c] ?? null;
      throw e;
    }
  }

  async recordResult(assignmentId: string, r: ActivityResult): Promise<void> {
    const code = this.cache.codeOf[assignmentId];
    if (!code) throw new Error(`Unknown assignment ${assignmentId}`);
    const result: StoredResult = { ...r, mistakes: [...r.mistakes], assignmentId };
    const key = resultKey(result);
    if (!this.cache.queue.some(q => resultKey(q.result) === key)) {
      this.cache.queue.push({ code, result });
      this.save();
    }
    await this.flush();
  }

  /** Sends queued results one by one; stops at the first network failure and keeps the rest. */
  flush(): Promise<void> {
    if (!this.flushing) {
      this.flushing = this.sendQueue().finally(() => { this.flushing = null; });
    }
    return this.flushing;
  }

  private async sendQueue(): Promise<void> {
    while (this.cache.queue.length > 0) {
      const { code, result } = this.cache.queue[0];
      try {
        await this.backend.recordResult(code, result); // 'ok' or 'duplicate': either way the server has it
      } catch (e) {
        if (isNetworkError(e)) return;
        // the server refused it (e.g. the assignment was deleted): drop it rather than block the queue forever
      }
      const key = resultKey(result);
      this.cache.queue = this.cache.queue.filter(q => resultKey(q.result) !== key);
      this.save();
    }
  }

  async resultsFor(studentId: string): Promise<StoredResult[]> {
    await this.requireTeacher();
    const ids = (await this.backend.listAssignments(studentId)).map(a => a.id);
    if (ids.length === 0) return [];
    return (await this.backend.listResults(ids)).sort((a, b) => a.at.localeCompare(b.at)).map(r => ({ ...r, mistakes: [...r.mistakes] }));
  }

  pendingSync(): StoredResult[] {
    return this.cache.queue.map(q => ({ ...q.result, mistakes: [...q.result.mistakes] }));
  }
}

import type { ActivityResult } from '../activities/types';

export type Grade = 2 | 3 | 4;

/** 6 characters, no lookalikes (no 0/O, 1/I/L). */
export const LINK_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const LINK_CODE_LENGTH = 6;

export type Note = { at: string; text: string };

export type Student = {
  id: string;
  firstName: string;
  grade: Grade;
  unitId: string;
  lessonId: string;
  notes: Note[];
  linkCode: string;
};

export type Assignment = {
  id: string;
  studentId: string;
  lessonId: string;
  activityIds: string[];
  createdAt: string;
};

/** A result as stored: the activity result plus the assignment it belongs to. */
export type StoredResult = ActivityResult & { assignmentId: string };

export type KidAssignment = {
  student: Pick<Student, 'firstName' | 'grade'>;
  assignment: Assignment;
};

export interface ProgressStore {
  /** True when the teacher is logged in (the local store has no login: always true). */
  isTeacher(): Promise<boolean>;
  /** Sorted by first name, Turkish collation. */
  listStudents(): Promise<Student[]>;
  addStudent(firstName: string, grade: Grade): Promise<Student>;
  placeStudent(id: string, unitId: string, lessonId: string): Promise<void>;
  addNote(id: string, text: string): Promise<void>;
  assign(studentId: string, lessonId: string, activityIds: string[]): Promise<Assignment>;
  /** The student's latest assignment, or null for an unknown code or no assignment yet. */
  getAssignmentByCode(code: string): Promise<KidAssignment | null>;
  /** Idempotent on (assignmentId, activityId, at). */
  recordResult(assignmentId: string, r: ActivityResult): Promise<void>;
  resultsFor(studentId: string): Promise<StoredResult[]>;
  /** Results not yet sent to the server (all of them, for the local-only store). */
  pendingSync(): StoredResult[];
  /** Online stores only: email the teacher a login link. */
  signIn?(email: string): Promise<void>;
  /** Online stores only: log the teacher out on this device. */
  signOut?(): Promise<void>;
}

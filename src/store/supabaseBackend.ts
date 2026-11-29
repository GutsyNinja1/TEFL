import type { SupabaseClient } from '@supabase/supabase-js';
import type { Assignment, KidAssignment, Student, StoredResult } from './types';
import type { SyncBackend } from './supabaseStore';

type StudentRow = {
  id: string; first_name: string; grade: 2 | 3 | 4; unit_id: string; lesson_id: string;
  notes: Student['notes']; link_code: string;
};
type AssignmentRow = { id: string; student_id: string; lesson_id: string; activity_ids: string[]; created_at: string };
type ResultRow = {
  assignment_id: string; activity_id: string; at: string; mode: StoredResult['mode'];
  correct: number; total: number; mistakes: string[]; rating: StoredResult['rating'] | null;
};

const toStudent = (r: StudentRow): Student => ({
  id: r.id, firstName: r.first_name, grade: r.grade, unitId: r.unit_id, lessonId: r.lesson_id, notes: r.notes ?? [], linkCode: r.link_code,
});
const toAssignment = (r: AssignmentRow): Assignment => ({
  id: r.id, studentId: r.student_id, lessonId: r.lesson_id, activityIds: r.activity_ids, createdAt: r.created_at,
});
const toResult = (r: ResultRow): StoredResult => ({
  assignmentId: r.assignment_id, activityId: r.activity_id, at: r.at, mode: r.mode, correct: r.correct, total: r.total,
  mistakes: r.mistakes ?? [], ...(r.rating ? { rating: r.rating } : {}),
});

/** Throws the Supabase error itself (it carries `code`, e.g. '23505' for a taken link code). */
function check<T>(res: { data?: T; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data as T;
}

/** The real server: supabase-js calls, mapped to the store's shapes. */
export function supabaseBackend(client: SupabaseClient): SyncBackend {
  return {
    async teacherEmail() {
      const { data } = await client.auth.getSession();
      return data.session?.user.email ?? null;
    },
    async sendLoginLink(email) {
      const redirect = `${location.origin}${location.pathname}`;
      check(await client.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect } }));
    },
    async signOut() {
      check(await client.auth.signOut());
    },
    async listStudents() {
      return (check(await client.from('students').select('*')) ?? []).map(r => toStudent(r as StudentRow));
    },
    async insertStudent(s) {
      check(await client.from('students').insert({
        id: s.id, first_name: s.firstName, grade: s.grade, unit_id: s.unitId, lesson_id: s.lessonId, notes: s.notes, link_code: s.linkCode,
      }));
    },
    async updateStudent(id, patch) {
      const row: Record<string, unknown> = {};
      if (patch.unitId !== undefined) row.unit_id = patch.unitId;
      if (patch.lessonId !== undefined) row.lesson_id = patch.lessonId;
      if (patch.notes !== undefined) row.notes = patch.notes;
      check(await client.from('students').update(row).eq('id', id));
    },
    async insertAssignment(a) {
      check(await client.from('assignments').insert({
        id: a.id, student_id: a.studentId, lesson_id: a.lessonId, activity_ids: a.activityIds, created_at: a.createdAt,
      }));
    },
    async listAssignments(studentId) {
      return (check(await client.from('assignments').select('*').eq('student_id', studentId)) ?? []).map(r => toAssignment(r as AssignmentRow));
    },
    async listResults(ids) {
      return (check(await client.from('results').select('*').in('assignment_id', ids)) ?? []).map(r => toResult(r as ResultRow));
    },
    async getAssignment(code) {
      return (check(await client.rpc('get_assignment', { p_code: code })) as KidAssignment | null) ?? null;
    },
    async recordResult(code, r) {
      return check(await client.rpc('record_result', { p_code: code, p_result: r })) as 'ok' | 'duplicate';
    },
  };
}

// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const sql = readFileSync(join(process.cwd(), 'supabase', 'schema.sql'), 'utf8').toLowerCase().replace(/\s+/g, ' ');

describe('supabase/schema.sql (row level security)', () => {
  const tables = ['students', 'assignments', 'results'];

  it('turns on RLS for every table and gives anonymous users no table access', () => {
    for (const t of tables) {
      expect(sql).toContain(`alter table public.${t} enable row level security`);
      expect(sql).toContain(`revoke all on public.${t} from anon`);
    }
    expect(sql).not.toMatch(/grant [a-z, ]+ on (table )?public\.(students|assignments|results) to [a-z, ]*anon/);
    expect(sql).not.toMatch(/create policy [^;]* to [a-z, ]*anon/);
  });

  it('kid RPC cannot list students: anon may only run get_assignment and record_result', () => {
    const anonGrants = [...sql.matchAll(/grant execute on function public\.([a-z_]+)\([^)]*\) to ([a-z, ]+);/g)]
      .filter(m => m[2].includes('anon'))
      .map(m => m[1])
      .sort();
    expect(anonGrants).toEqual(['get_assignment', 'record_result']);
    expect(sql).toContain('revoke execute on all functions in schema public from public');
    // get_assignment looks up one code and returns one student's first name and grade, never a list
    const fn = sql.slice(sql.indexOf('create or replace function public.get_assignment'), sql.indexOf('create or replace function public.record_result'));
    expect(fn).toContain('where s.link_code =');
    expect(fn).toContain('limit 1');
    expect(fn).not.toContain('notes');
  });

  it('results are unique on (assignment_id, activity_id, at) and record_result ignores duplicates', () => {
    expect(sql).toContain('unique (assignment_id, activity_id, at)');
    expect(sql).toContain('on conflict (assignment_id, activity_id, at) do nothing');
  });

  it('only the teacher email passes the policies', () => {
    expect(sql).toMatch(/create or replace function public\.is_teacher\(\)[^;]*auth\.jwt\(\) ->> 'email'/);
    for (const t of tables) expect(sql).toMatch(new RegExp(`create policy [^;]* on public\\.${t} [^;]*using \\(public\\.is_teacher\\(\\)\\) with check \\(public\\.is_teacher\\(\\)\\)`));
  });
});

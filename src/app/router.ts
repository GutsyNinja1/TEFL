export type Route =
  | { kind: 'teacher' }
  | { kind: 'kid'; code: string }
  | { kind: 'print'; unitId: string; lessonId: string };

function decode(s: string): string {
  try { return decodeURIComponent(s); } catch { return s; }
}

/** `#/k/<code>` is a child's tablet link, `#/print/<unitId>/<lessonId>` a print page; everything else opens the teacher view. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '');
  const m = /^\/k(?:\/(.*))?$/.exec(path);
  if (m) return { kind: 'kid', code: decode(m[1] ?? '').replace(/\s+/g, '').toUpperCase() };
  const p = /^\/print\/([^/]+)\/([^/]+)\/?$/.exec(path);
  if (p) return { kind: 'print', unitId: decode(p[1]!), lessonId: decode(p[2]!) };
  return { kind: 'teacher' };
}

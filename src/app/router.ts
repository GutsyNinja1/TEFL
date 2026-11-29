export type Route = { kind: 'teacher' } | { kind: 'kid'; code: string };

function decode(s: string): string {
  try { return decodeURIComponent(s); } catch { return s; }
}

/** `#/k/<code>` is a child's tablet link; everything else opens the teacher view. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '');
  const m = /^\/k(?:\/(.*))?$/.exec(path);
  if (m) return { kind: 'kid', code: decode(m[1] ?? '').replace(/\s+/g, '').toUpperCase() };
  return { kind: 'teacher' };
}

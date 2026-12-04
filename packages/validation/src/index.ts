export * from './env';
export * from './auth';
export * from './company';
export * from './team';
export * from './aggregate';
export * from './samples';
export * from './equipment';
export * from './quality';
export * from './production';
export * from './messages';

/** Flattens zod issues to { field: firstMessage } for form display. */
export function fieldErrors(issues: readonly { path: readonly PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? '_form');
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

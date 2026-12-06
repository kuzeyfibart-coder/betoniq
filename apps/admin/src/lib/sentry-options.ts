/**
 * Sentry settings shared by server and browser. The DSN is a public identifier (it is shipped to
 * browsers by design, it cannot read anything). Reporting runs in production builds only, so local
 * work and CI stay silent; NEXT_PUBLIC_SENTRY_DSN overrides it (an empty value switches it off).
 *
 * Errors only: no performance tracing, no session replay, and no personal data - user info, cookies,
 * headers, request bodies and URL query strings are never sent, so concrete data, e-mail addresses
 * and sign-in tokens cannot end up in an error report.
 */
const DEFAULT_DSN = 'https://f401e97fef0fb172265d327979ba363e@o4512555334696960.ingest.de.sentry.io/4512555341774928';

export function sentryOptions() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN ?? (process.env.NODE_ENV === 'production' ? DEFAULT_DSN : '');
  return {
    dsn: dsn || undefined,
    enabled: Boolean(dsn),
    tracesSampleRate: 0,
    environment: process.env.NODE_ENV,
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [] as never[], urlQueryParams: false },
  };
}
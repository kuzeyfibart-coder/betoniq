import * as Sentry from '@sentry/react-native';

/**
 * Crash and error reporting for the phone app (same Sentry project as the web panel, tagged
 * "mobile"). The DSN is a public identifier that cannot read anything. Reporting runs only in
 * release builds, so local work and Expo Go stay silent.
 *
 * Errors only, and no personal data: no user info, no request details, no breadcrumbs (they can
 * hold URLs), no performance tracing. Concrete data and e-mail addresses never reach a report.
 */
const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN ?? 'https://f401e97fef0fb172265d327979ba363e@o4512555334696960.ingest.de.sentry.io/4512555341774928';

Sentry.init({
  dsn: DSN || undefined,
  enabled: !__DEV__ && Boolean(DSN),
  environment: 'mobile',
  sendDefaultPii: false,
  tracesSampleRate: 0,
  beforeBreadcrumb: () => null,
  beforeSend(event) {
    delete event.user;
    delete event.request;
    return event;
  },
});

export const captureError = Sentry.captureException;
export const wrapRoot = Sentry.wrap;

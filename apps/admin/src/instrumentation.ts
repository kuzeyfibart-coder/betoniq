import * as Sentry from '@sentry/nextjs';

import { sentryOptions } from '@/lib/sentry-options';

export function register(): void {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  Sentry.init(sentryOptions());
}

export const onRequestError = Sentry.captureRequestError;

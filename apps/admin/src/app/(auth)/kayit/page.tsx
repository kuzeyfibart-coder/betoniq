import type { Metadata } from 'next';

import { getT } from '@/lib/i18n';

import { SignUpForm } from './signup-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('auth.signupMetaTitle') };
}

export default async function SignUpPage() {
  const t = await getT();
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-ink">{t('auth.signupTitle')}</h2>
        <p className="mt-1 text-sm text-ink-soft">{t('auth.signupIntro')}</p>
      </div>
      <SignUpForm />
    </div>
  );
}

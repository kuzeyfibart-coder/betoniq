import type { Metadata } from 'next';

import { SignUpForm } from './signup-form';

export const metadata: Metadata = { title: 'Hesap oluştur' };

export default function SignUpPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-graphite-900">Hesap oluşturun</h2>
        <p className="mt-1 text-sm text-concrete-500">14 gün ücretsiz deneyin. Kredi kartı gerekmez.</p>
      </div>
      <SignUpForm />
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/i18n/I18nProvider';
import { AuthShell, Field, FormError, SubmitButton, linkClass } from '@/components/auth/AuthShell';
import { destinationAfterSignIn, postJson } from '@/lib/auth-client';

export default function LoginPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { status } = await postJson('/api/auth/login', { email, password });
      if (status === 200) {
        router.push(await destinationAfterSignIn(t.events.defaultName));
        router.refresh();
        return;
      }
      setError(status === 401 ? t.auth.invalidCredentials : status === 429 ? t.auth.tooMany : t.auth.genericError);
    } catch {
      setError(t.auth.genericError);
    }
    setLoading(false);
  };

  return (
    <AuthShell
      title={t.auth.loginTitle}
      subtitle={t.auth.loginSubtitle}
      footer={
        <Link href="/" className={linkClass}>
          {t.auth.tryDemoInstead}
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field id="email" label={t.auth.email} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
        <Field id="password" label={t.auth.password} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        <FormError message={error} />
        <SubmitButton loading={loading} label={t.auth.loginSubmit} loadingLabel={t.auth.loggingIn} disabled={!email || !password} />
      </form>

      <div className="flex flex-col items-center gap-2 text-xs text-slate-500">
        <Link href="/recover" className={linkClass}>
          {t.auth.forgotPassword}
        </Link>
        <p>
          {t.auth.noAccount}{' '}
          <Link
            href="/signup"
            className={linkClass}
            onClick={(e) => {
              // Keep ?next= / ?claim= when switching to sign up
              e.preventDefault();
              router.push(`/signup${window.location.search}`);
            }}
          >
            {t.auth.signupLink}
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

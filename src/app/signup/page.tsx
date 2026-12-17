'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/i18n/I18nProvider';
import { AuthShell, Field, FormError, SubmitButton, linkClass } from '@/components/auth/AuthShell';
import { RecoveryCodeNotice } from '@/components/auth/RecoveryCodeNotice';
import { destinationAfterSignIn, postJson } from '@/lib/auth-client';
import { PASSWORD_MIN } from '@/lib/validation';

export default function SignupPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < PASSWORD_MIN) {
      setError(t.auth.passwordTooShort(PASSWORD_MIN));
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { status, data } = await postJson<{ recoveryCode?: string }>('/api/auth/signup', { email, password });
      if (status === 201 && data.recoveryCode) {
        setRecoveryCode(data.recoveryCode);
      } else if (status === 409) {
        setError(t.auth.emailTaken);
      } else if (status === 429) {
        setError(t.auth.tooMany);
      } else {
        setError(data.issues?.[0]?.message ?? t.auth.genericError);
      }
    } catch {
      setError(t.auth.genericError);
    }
    setLoading(false);
  };

  const finish = async () => {
    router.push(await destinationAfterSignIn(t.events.defaultName));
    router.refresh();
  };

  return (
    <AuthShell
      title={recoveryCode ? t.auth.codeTitle : t.auth.signupTitle}
      subtitle={recoveryCode ? email : t.auth.signupSubtitle}
      footer={!recoveryCode && <p>{t.auth.noEmailNote}</p>}
    >
      {recoveryCode ? (
        <RecoveryCodeNotice code={recoveryCode} onContinue={finish} />
      ) : (
        <>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field id="email" label={t.auth.email} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
            <Field
              id="password"
              label={t.auth.password}
              hint={t.auth.passwordHint(PASSWORD_MIN)}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
            <FormError message={error} />
            <SubmitButton loading={loading} label={t.auth.signupSubmit} loadingLabel={t.auth.creatingAccount} disabled={!email || !password} />
          </form>
          <p className="text-center text-xs text-slate-500">
            {t.auth.haveAccount}{' '}
            <Link href="/login" className={linkClass}>
              {t.auth.loginLink}
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}

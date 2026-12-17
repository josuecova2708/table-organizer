'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/i18n/I18nProvider';
import { AuthShell, Field, FormError, SubmitButton, linkClass } from '@/components/auth/AuthShell';
import { RecoveryCodeNotice } from '@/components/auth/RecoveryCodeNotice';
import { postJson } from '@/lib/auth-client';
import { PASSWORD_MIN } from '@/lib/validation';

export default function RecoverPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [nextCode, setNextCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < PASSWORD_MIN) {
      setError(t.auth.passwordTooShort(PASSWORD_MIN));
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { status, data } = await postJson<{ recoveryCode?: string }>('/api/auth/recover', {
        email,
        recoveryCode: code,
        newPassword,
      });
      if (status === 200 && data.recoveryCode) setNextCode(data.recoveryCode);
      else setError(status === 401 ? t.auth.invalidRecovery : status === 429 ? t.auth.tooMany : t.auth.genericError);
    } catch {
      setError(t.auth.genericError);
    }
    setLoading(false);
  };

  return (
    <AuthShell
      title={nextCode ? t.auth.codeTitle : t.auth.recoverTitle}
      subtitle={nextCode ? email : t.auth.recoverSubtitle}
      footer={!nextCode && <p>{t.auth.lostCode}</p>}
    >
      {nextCode ? (
        <RecoveryCodeNotice
          code={nextCode}
          replaced
          onContinue={() => {
            router.push('/events');
            router.refresh();
          }}
        />
      ) : (
        <>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field id="email" label={t.auth.email} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
            <Field
              id="recoveryCode"
              label={t.auth.recoveryCode}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
              autoComplete="off"
              spellCheck={false}
              required
            />
            <Field
              id="newPassword"
              label={t.auth.newPassword}
              hint={t.auth.passwordHint(PASSWORD_MIN)}
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
            <FormError message={error} />
            <SubmitButton loading={loading} label={t.auth.recoverSubmit} loadingLabel={t.auth.resetting} disabled={!email || !code || !newPassword} />
          </form>
          <p className="text-center text-xs">
            <Link href="/login" className={linkClass}>
              {t.auth.backToLogin}
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}

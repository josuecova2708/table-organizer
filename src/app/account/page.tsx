'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download, KeyRound, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import { AccountHeader } from '@/components/AccountHeader';
import { Field, FormError, SubmitButton } from '@/components/auth/AuthShell';
import { postJson } from '@/lib/auth-client';
import { PASSWORD_MIN } from '@/lib/validation';

const card = 'bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4';

export default function AccountPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [email, setEmail] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changing, setChanging] = useState(false);
  const [changeMessage, setChangeMessage] = useState({ ok: false, text: '' });

  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (!data.user) router.replace('/login?next=/account');
        else setEmail(data.user.email);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [router]);

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < PASSWORD_MIN) {
      setChangeMessage({ ok: false, text: t.auth.passwordTooShort(PASSWORD_MIN) });
      return;
    }
    setChanging(true);
    const { status } = await postJson('/api/auth/change-password', { currentPassword, newPassword });
    setChanging(false);
    if (status === 200) {
      setCurrentPassword('');
      setNewPassword('');
      setChangeMessage({ ok: true, text: t.account.changed });
    } else {
      setChangeMessage({
        ok: false,
        text: status === 401 ? t.account.wrongPassword : status === 429 ? t.auth.tooMany : t.auth.genericError,
      });
    }
  };

  const deleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirm(t.account.confirmDelete)) return;
    setDeleting(true);
    setDeleteError('');
    const res = await fetch('/api/account', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: deletePassword }),
    });
    setDeleting(false);
    if (res.ok) {
      router.push('/');
      router.refresh();
      return;
    }
    setDeleteError(res.status === 401 ? t.account.wrongPassword : res.status === 429 ? t.auth.tooMany : t.auth.genericError);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <AccountHeader />
      <main className="max-w-xl mx-auto px-4 py-10 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">{t.account.title}</h1>
          {email && <p className="text-sm text-slate-500">{t.account.signedInAs(email)}</p>}
        </div>

        <form onSubmit={changePassword} className={card}>
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-rose-500" />
            {t.account.changePassword}
          </h2>
          <Field id="currentPassword" label={t.account.currentPassword} type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" required />
          <Field id="newPassword" label={t.account.newPassword} hint={t.auth.passwordHint(PASSWORD_MIN)} type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" required />
          {changeMessage.ok ? (
            <p role="status" className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg p-2.5 text-center">
              {changeMessage.text}
            </p>
          ) : (
            <FormError message={changeMessage.text} />
          )}
          <SubmitButton loading={changing} label={t.account.changeSubmit} loadingLabel={t.account.changing} disabled={!currentPassword || !newPassword} />
        </form>

        <section className={card}>
          <h2 className="text-sm font-bold text-slate-800">{t.account.yourData}</h2>
          <p className="text-xs text-slate-500">{t.account.exportBody}</p>
          <a
            href="/api/account"
            download
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            <Download className="w-4 h-4" />
            {t.account.export}
          </a>
        </section>

        <form onSubmit={deleteAccount} className={`${card} border-red-200`}>
          <h2 className="text-sm font-bold text-red-700 flex items-center gap-1.5">
            <Trash2 className="w-4 h-4" />
            {t.account.deleteTitle}
          </h2>
          <p className="text-xs text-slate-500">{t.account.deleteBody}</p>
          <Field id="deletePassword" label={t.account.deletePassword} type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} autoComplete="current-password" required />
          <FormError message={deleteError} />
          <button
            type="submit"
            disabled={deleting || !deletePassword}
            className="w-full py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl cursor-pointer"
          >
            {deleting ? t.account.deleting : t.account.deleteSubmit}
          </button>
        </form>

        <p className="text-center text-xs">
          <Link href="/privacy" className="font-semibold text-slate-500 hover:text-slate-800">
            {t.account.privacy}
          </Link>
        </p>
      </main>
    </div>
  );
}

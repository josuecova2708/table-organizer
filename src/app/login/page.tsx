'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart, Lock, ArrowRight, ArrowLeft, Loader2 } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

export default function LoginPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success) {
        router.push('/planner');
        router.refresh();
      } else if (res.status === 401) {
        setError(t.login.incorrect);
      } else {
        // 429 (rate limited) and 503 (not configured) carry a specific message
        setError(data.error || t.login.genericError);
      }
    } catch {
      setError(t.login.genericError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-radial from-slate-50 via-rose-50/30 to-slate-100 p-4 gap-4">
      <div className="w-full max-w-md flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {t.login.backHome}
        </Link>
        <LanguageSwitcher />
      </div>

      <div className="w-full max-w-md bg-white border border-slate-200/80 shadow-xl rounded-2xl p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mx-auto shadow-xs">
            <Heart className="w-6 h-6 fill-rose-500" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">{t.login.title}</h1>
          <p className="text-xs text-slate-500">{t.login.subtitle}</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              {t.login.password}
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all"
              autoFocus
            />
          </div>

          {error && (
            <div
              role="alert"
              className="text-xs font-medium text-red-600 bg-red-50 border border-red-100 rounded-lg p-2.5 text-center"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !password}
            className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 group cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {t.login.verifying}
              </>
            ) : (
              <>
                {t.login.submit}
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </>
            )}
          </button>
        </form>

        <div className="text-center">
          <Link href="/" className="text-[11px] font-semibold text-rose-600 hover:text-rose-700">
            {t.login.tryDemoInstead}
          </Link>
        </div>
      </div>
    </div>
  );
}

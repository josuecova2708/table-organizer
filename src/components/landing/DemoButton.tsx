'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';

export function DemoButton() {
  const router = useRouter();
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const startDemo = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/demo', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        router.push('/planner');
        return;
      }
      setError(res.status === 429 && data.error ? data.error : t.landing.demoError);
    } catch {
      setError(t.landing.demoError);
    }
    setLoading(false);
  };

  return (
    <div className="flex flex-col items-center sm:items-start gap-2">
      <button
        type="button"
        onClick={startDemo}
        disabled={loading}
        className="group inline-flex items-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-bold rounded-xl shadow-lg transition-all cursor-pointer"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            {t.landing.startingDemo}
          </>
        ) : (
          <>
            {t.landing.tryDemo}
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </>
        )}
      </button>
      {error && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

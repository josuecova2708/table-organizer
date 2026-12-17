'use client';

import React, { useState } from 'react';
import { Check, Copy, KeyRound } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';

/** Shows a freshly issued recovery code once, and only lets the user go on after confirming it is saved. */
export function RecoveryCodeNotice({
  code,
  replaced = false,
  onContinue,
}: {
  code: string;
  replaced?: boolean;
  onContinue: () => void;
}) {
  const { t } = useI18n();
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      // Clipboard can be blocked; the code is selectable text anyway.
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-3">
        <KeyRound className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="text-sm font-bold text-amber-900">{t.auth.codeTitle}</p>
          <p className="text-xs text-amber-800">{replaced ? t.auth.codeNewBody : t.auth.codeBody}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <code
          data-testid="recovery-code"
          className="flex-1 text-center font-mono text-base font-bold tracking-wider bg-slate-50 border border-slate-200 rounded-xl py-3 select-all"
        >
          {code}
        </code>
        <button
          type="button"
          onClick={copy}
          className="px-3 py-3 text-xs font-semibold text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 flex items-center gap-1 cursor-pointer"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          {copied ? t.auth.copied : t.auth.copy}
        </button>
      </div>

      <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="w-4 h-4 accent-rose-600" />
        {t.auth.codeSaved}
      </label>

      <button
        type="button"
        disabled={!saved}
        onClick={onContinue}
        className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-sm font-bold rounded-xl shadow-md transition-all cursor-pointer"
      >
        {t.auth.continue}
      </button>
    </div>
  );
}

'use client';

import React from 'react';
import { useI18n } from '@/i18n/I18nProvider';
import { LOCALES } from '@/i18n/config';

export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t.common.language}
      className={`flex items-center bg-slate-100 p-0.5 rounded-md text-[11px] font-bold ${className}`}
    >
      {LOCALES.map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => code !== locale && setLocale(code)}
          aria-pressed={code === locale}
          className={`px-2 py-0.5 rounded uppercase transition-colors cursor-pointer ${
            code === locale ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {code}
        </button>
      ))}
    </div>
  );
}

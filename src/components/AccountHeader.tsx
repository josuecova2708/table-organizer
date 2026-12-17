'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarHeart, LogOut, Sparkles, UserRound } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

/** Top bar of the signed-in pages (events list, account). */
export function AccountHeader() {
  const router = useRouter();
  const { t } = useI18n();

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  };

  const link = 'text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1.5 px-2.5 py-1 hover:bg-slate-100 rounded-md transition-colors';

  return (
    <header className="h-12 bg-white border-b border-slate-200 px-4 flex items-center justify-between">
      <Link href="/" className="text-base font-extrabold text-slate-800 tracking-tight flex items-center gap-1.5">
        <Sparkles className="w-4 h-4 text-rose-500 fill-rose-500" />
        {t.common.appName}
      </Link>
      <nav className="flex items-center gap-1 sm:gap-2">
        <LanguageSwitcher />
        <Link href="/events" className={link}>
          <CalendarHeart className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t.events.myEvents}</span>
        </Link>
        <Link href="/account" className={link}>
          <UserRound className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t.account.title}</span>
        </Link>
        <button onClick={logout} className={`${link} hover:text-red-600 hover:bg-red-50 cursor-pointer`}>
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t.planner.logout}</span>
        </button>
      </nav>
    </header>
  );
}

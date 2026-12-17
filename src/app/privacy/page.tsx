import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { getDictionary } from '@/i18n/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

export default async function PrivacyPage() {
  const t = await getDictionary();
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-2xl mx-auto px-6 py-10 space-y-8">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800">
            <ArrowLeft className="w-3.5 h-3.5" />
            {t.privacy.back}
          </Link>
          <LanguageSwitcher />
        </div>
        <header className="space-y-2">
          <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-rose-500" />
            {t.privacy.title}
          </h1>
          <p className="text-sm text-slate-600">{t.privacy.intro}</p>
        </header>
        {t.privacy.sections.map((section) => (
          <section key={section.title} className="space-y-1">
            <h2 className="text-base font-bold text-slate-800">{section.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{section.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

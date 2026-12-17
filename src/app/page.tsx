import Link from 'next/link';
import { Heart, Lock, MousePointerClick, Palette, FileDown, Info, CalendarHeart } from 'lucide-react';
import { getSession } from '@/lib/auth';
import { getDictionary } from '@/i18n/server';
import { REPO_URL } from '@/lib/site';
import { DemoButton } from '@/components/landing/DemoButton';
import { PlannerPreview } from '@/components/landing/PlannerPreview';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a10.9 10.9 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.7 5.38-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

const FEATURE_ICONS = [MousePointerClick, Palette, FileDown];

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const t = await getDictionary();
  const { demo } = await searchParams;
  // Only the cookie is read here; the events page checks the account for real.
  const signedIn = Boolean((await getSession()).userId);

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-rose-50/60 via-white to-slate-50 flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-extrabold text-slate-800 tracking-tight">
          <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
          {t.common.appName}
        </span>
        <div className="flex items-center gap-3">
          <LanguageSwitcher />
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t.landing.viewSource}
            className="text-slate-500 hover:text-slate-900 transition-colors"
          >
            <GitHubIcon className="w-5 h-5" />
          </a>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 pb-16">
        {demo === 'expired' && (
          <div
            role="status"
            className="mb-6 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            <Info className="w-4 h-4 shrink-0" />
            {t.landing.demoExpired}
          </div>
        )}

        <section className="grid lg:grid-cols-2 gap-12 items-center pt-6 lg:pt-12">
          <div className="space-y-6 text-center sm:text-left">
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-slate-900">
              {t.common.appName}
            </h1>
            <p className="text-lg text-slate-600 leading-relaxed max-w-xl mx-auto sm:mx-0">
              {t.landing.tagline}
            </p>
            <DemoButton />
            <p className="text-xs text-slate-500">{t.landing.noSignup}</p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2 text-sm">
              <Link
                href={signedIn ? '/events' : '/login'}
                className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-slate-900"
              >
                {signedIn ? <CalendarHeart className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                {signedIn ? t.landing.myEvents : t.landing.privateLogin}
              </Link>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-slate-900"
              >
                <GitHubIcon className="w-3.5 h-3.5" />
                {t.landing.viewSource}
              </a>
            </div>
          </div>

          <PlannerPreview label={t.landing.previewLabel} />
        </section>

        <section className="grid sm:grid-cols-3 gap-6 mt-20">
          {t.landing.features.map((feature, i) => {
            const Icon = FEATURE_ICONS[i];
            return (
              <div key={feature.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <Icon className="w-5 h-5 text-rose-500 mb-3" />
                <h2 className="text-sm font-bold text-slate-900">{feature.title}</h2>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">{feature.body}</p>
              </div>
            );
          })}
        </section>
      </main>
      <footer className="w-full max-w-6xl mx-auto px-6 py-8 text-xs text-slate-400">
        <Link href="/privacy" className="hover:text-slate-700">
          {t.landing.privacy}
        </Link>
      </footer>
    </div>
  );
}

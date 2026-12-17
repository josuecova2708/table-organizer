'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarDays, Loader2, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import { AccountHeader } from '@/components/AccountHeader';
import type { EventSummary } from '@/lib/events';

const input =
  'px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500';

export default function EventsPage() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const [events, setEvents] = useState<EventSummary[] | null>(null);
  const [maxEvents, setMaxEvents] = useState(0);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string; date: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((key) => key + 1);

  const goToLogin = useCallback(() => router.replace('/login?next=/events'), [router]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/events')
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) return goToLogin();
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        if (cancelled) return;
        setEvents(data.events);
        setMaxEvents(data.maxEvents);
      })
      .catch(() => !cancelled && setError(t.events.loadFailed));
    return () => {
      cancelled = true;
    };
  }, [reloadKey, goToLogin, t.events.loadFailed]);

  const send = async (url: string, method: string, body?: unknown) => {
    const res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401) goToLogin();
    return { res, data: await res.json().catch(() => ({})) };
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    const { res, data } = await send('/api/events', 'POST', { name, eventDate: date || null });
    setCreating(false);
    if (res.status === 201 && data.id) {
      router.push(`/events/${data.id}`);
      return;
    }
    setError(data.error === 'event_limit' ? t.events.limitReached : data.issues?.[0]?.message ?? t.events.actionFailed);
  };

  const saveEdit = async () => {
    if (!editing) return;
    const { res, data } = await send(`/api/events/${editing.id}`, 'PATCH', {
      name: editing.name,
      eventDate: editing.date || null,
    });
    if (!res.ok) {
      setError(data.issues?.[0]?.message ?? t.events.actionFailed);
      return;
    }
    setEditing(null);
    reload();
  };

  const remove = async (event: EventSummary) => {
    if (!confirm(t.events.confirmDelete(event.name))) return;
    const { res } = await send(`/api/events/${event.id}`, 'DELETE');
    if (!res.ok) setError(t.events.actionFailed);
    reload();
  };

  const formatDate = (day: string | null) =>
    day
      ? new Date(`${day}T00:00:00Z`).toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'UTC' })
      : t.events.noDate;

  return (
    <div className="min-h-screen bg-slate-50">
      <AccountHeader />
      <main className="max-w-3xl mx-auto px-4 py-10 space-y-8">
        <div className="flex items-end justify-between gap-4">
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">{t.events.myEvents}</h1>
          {events && <span className="text-xs text-slate-500">{t.events.count(events.length, maxEvents)}</span>}
        </div>

        <form onSubmit={create} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-rose-500" />
            {t.events.newEvent}
          </h2>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              aria-label={t.events.name}
              className={`${input} flex-1`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.events.namePlaceholder}
              maxLength={100}
              required
            />
            <input aria-label={t.events.date} title={t.events.date} type="date" className={input} value={date} onChange={(e) => setDate(e.target.value)} />
            <button
              type="submit"
              disabled={creating || !name.trim()}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              {creating && <Loader2 className="w-4 h-4 animate-spin" />}
              {creating ? t.events.creating : t.events.create}
            </button>
          </div>
        </form>

        {error && (
          <div role="alert" className="text-xs font-medium text-red-600 bg-red-50 border border-red-100 rounded-lg p-2.5">
            {error}
          </div>
        )}

        {events === null && !error && (
          <div className="flex justify-center py-10">
            <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
          </div>
        )}

        {events?.length === 0 && <p className="text-sm text-slate-500 text-center py-10">{t.events.empty}</p>}

        <ul className="space-y-3">
          {events?.map((event) => (
            <li key={event.id} data-testid="event-card" className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
              {editing?.id === event.id ? (
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    aria-label={t.events.name}
                    className={`${input} flex-1`}
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    maxLength={100}
                    autoFocus
                  />
                  <input
                    aria-label={t.events.date}
                    type="date"
                    className={input}
                    value={editing.date}
                    onChange={(e) => setEditing({ ...editing, date: e.target.value })}
                  />
                  <button onClick={saveEdit} disabled={!editing.name.trim()} className="px-3 py-2 bg-slate-900 text-white text-sm font-bold rounded-lg disabled:opacity-50 cursor-pointer">
                    {t.events.save}
                  </button>
                  <button onClick={() => setEditing(null)} className="px-3 py-2 text-sm font-semibold text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer">
                    {t.events.cancel}
                  </button>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex-1 min-w-0 space-y-1">
                    <Link href={`/events/${event.id}`} className="text-base font-bold text-slate-900 hover:text-rose-600 truncate block">
                      {event.name}
                    </Link>
                    <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="flex items-center gap-1">
                        <CalendarDays className="w-3.5 h-3.5" />
                        {formatDate(event.eventDate)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {t.events.stats(event.seated, event.guests, event.tables)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Link href={`/events/${event.id}`} className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg">
                      {t.events.open}
                    </Link>
                    <button
                      onClick={() => setEditing({ id: event.id, name: event.name, date: event.eventDate ?? '' })}
                      className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg cursor-pointer"
                      title={t.events.edit}
                      aria-label={t.events.edit}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => remove(event)}
                      className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                      title={t.events.delete}
                      aria-label={t.events.delete}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

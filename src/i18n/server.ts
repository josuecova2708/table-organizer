import { cookies } from 'next/headers';
import { dictionaries, LOCALE_COOKIE, resolveLocale, type Dictionary, type Locale } from './config';

/** Locale from the `lang` cookie, defaulting to English. */
export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return resolveLocale(store.get(LOCALE_COOKIE)?.value);
}

export async function getDictionary(): Promise<Dictionary> {
  return dictionaries[await getLocale()];
}

import { cookies } from 'next/headers';
import { isSiteLang, LANG_COOKIE, SITE_DICTS, SiteLang } from './site-i18n';

/** The visitor's chosen language (cookie), else the given fallback (e.g. the user's bot language), else Uzbek. */
export async function getSiteLang(fallback?: string | null): Promise<SiteLang> {
  const chosen = (await cookies()).get(LANG_COOKIE)?.value;
  if (isSiteLang(chosen)) return chosen;
  return isSiteLang(fallback) ? fallback : 'uz';
}

export async function getSiteDict(fallback?: string | null) {
  const lang = await getSiteLang(fallback);
  return { lang, t: SITE_DICTS[lang] };
}

'use client';

import { createContext, useContext } from 'react';
import { useRouter } from 'next/navigation';
import { LANG_COOKIE, SITE_DICTS, SITE_LANGS, SiteLang } from '../../lib/site-i18n';

const Ctx = createContext<SiteLang>('uz');

export function I18nProvider({ lang, children }: { lang: SiteLang; children: React.ReactNode }) {
  return <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
}

export function useT() {
  const lang = useContext(Ctx);
  return { lang, t: SITE_DICTS[lang] };
}

/** Stores the choice in a cookie for a year and re-renders the server components in that language. */
export function LangSwitch({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const { lang, t } = useT();
  const router = useRouter();
  const pick = (next: SiteLang) => {
    if (next === lang) return;
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };
  return (
    <div className={`s-lang ${tone}`} role="group" aria-label={t.langLabel}>
      {SITE_LANGS.map(l => (
        <button key={l} type="button" lang={l} aria-pressed={l === lang} title={SITE_DICTS[l].langName} onClick={() => pick(l)}>
          {SITE_DICTS[l].langShort}
        </button>
      ))}
    </div>
  );
}

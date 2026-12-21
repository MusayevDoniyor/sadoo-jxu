import { Golos_Text, Tinos } from 'next/font/google';
import './site.css';
import { I18nProvider } from '../../components/site/i18n';
import { getSiteLang } from '../../lib/site-lang';

/** Golos Text: a public-service typeface (Latin + Cyrillic). Tinos: metric-compatible with Times New Roman, the face of our DOCX documents. */
const golos = Golos_Text({ subsets: ['latin', 'latin-ext', 'cyrillic'], display: 'swap', variable: '--font-golos' });
const tinos = Tinos({ subsets: ['latin', 'latin-ext', 'cyrillic'], weight: ['400', '700'], display: 'swap', variable: '--font-tinos' });

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const lang = await getSiteLang();
  return (
    <div className={`s-root ${golos.variable} ${tinos.variable}`} lang={lang}>
      <I18nProvider lang={lang}>{children}</I18nProvider>
    </div>
  );
}

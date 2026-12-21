import { Golos_Text, Tinos } from 'next/font/google';
import './site.css';

/** Golos Text: a public-service typeface (Latin + Cyrillic). Tinos: metric-compatible with Times New Roman, the face of our DOCX documents. */
const golos = Golos_Text({ subsets: ['latin', 'latin-ext', 'cyrillic'], display: 'swap', variable: '--font-golos' });
const tinos = Tinos({ subsets: ['latin', 'latin-ext', 'cyrillic'], weight: ['400', '700'], display: 'swap', variable: '--font-tinos' });

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <div className={`s-root ${golos.variable} ${tinos.variable}`}>{children}</div>;
}

import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Play } from 'lucide-react';
import { LangSwitch } from '../../components/site/i18n';
import { LandingMotion } from '../../components/site/landing-motion';
import { TgChat } from '../../components/site/tg-chat';
import { BOT_URL, REPO_URL } from '../../lib/site';
import { getSiteDict } from '../../lib/site-lang';
import './landing.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getSiteDict();
  return { title: t.meta.title, description: t.meta.description };
}

// Bar heights and delays are fixed so server and client render the same markup.
const BARS = [0.35, 0.6, 0.9, 0.5, 0.75, 1, 0.55, 0.8, 0.4, 0.95, 0.65, 0.3, 0.85, 1, 0.6, 0.45, 0.8, 0.5, 0.9, 0.35, 0.7, 0.55];

const i = (n: number) => ({ '--i': n }) as React.CSSProperties;

export default async function Landing() {
  const { t } = await getSiteDict();
  const s = t.hero.sheet;
  return (
    <div className="l-root">
      {/* Enables the reveal styles before first paint; without JS nothing is hidden. */}
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('rv-on')" }} />
      <LandingMotion />

      <header className="l-head">
        <div className="l-wrap">
          <Link href="/" className="s-logo" aria-label={t.nav.home}>
            <Image src="/logo-mark.png" alt="" width={30} height={30} priority />
            SADOO
          </Link>
          <nav className="l-nav" aria-label={t.nav.aria}>
            <a href="#qanday">{t.nav.how}</a>
            <a href="#hujjatlar">{t.nav.docs}</a>
            <a href="#guruh">{t.nav.group}</a>
            <a href="#xavfsizlik">{t.nav.security}</a>
          </nav>
          <div className="l-head-actions">
            <LangSwitch />
            <Link href="/kirish" className="l-link">
              {t.nav.signin}
            </Link>
            <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn solid sm">
              {t.nav.start}
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="l-hero">
          <div className="l-wrap">
            <div>
              <h1>
                <span className="ln">
                  <span>{t.hero.l1}</span>
                </span>
                <span className="ln">
                  <span>{t.hero.l2}</span>
                </span>
              </h1>
              <p className="lede l-in" style={i(4)}>
                {t.hero.lede}
              </p>
              <div className="l-cta l-in" style={i(5)}>
                <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn solid">
                  {t.nav.start}
                </a>
                <Link href="/kirish" className="l-link">
                  {t.nav.signin}
                </Link>
              </div>
              <p className="l-fine l-in" style={i(6)}>
                {t.hero.fine}
              </p>
            </div>

            <div className="l-in" style={i(2)}>
              <div className="l-stage">
                <div className="l-voice" aria-hidden="true">
                  <span className="l-play">
                    <Play size={14} fill="currentColor" />
                  </span>
                  <span className="l-bars">
                    {BARS.map((h, n) => (
                      <i key={n} style={{ '--h': h, '--d': `${(n % 7) * -0.17}s` } as React.CSSProperties} />
                    ))}
                  </span>
                  <small>0:42</small>
                </div>

                <div className="l-sheet" role="img" aria-label={t.hero.sheetAria}>
                  <div data-w="l1" className="ttl">
                    {s.title}
                  </div>
                  <div data-w="l2" className="sub">
                    {s.sub}
                  </div>
                  <p data-w="l3">
                    <b>{s.heardLabel}</b> {s.heard}
                  </p>
                  <p data-w="l4" style={{ marginBottom: 4 }}>
                    <b>{s.decidedLabel}</b>
                  </p>
                  <ol>
                    <li data-w="l5">{s.t1}</li>
                    <li data-w="l6">{s.t2}</li>
                  </ol>
                  <div data-w="l7" className="l-sign">
                    <span>{s.chair}</span>
                    <span>{s.secretary}</span>
                  </div>
                  <div className="l-stamp" aria-hidden="true">
                    <div>
                      SADOO
                      <small>{s.stamp}</small>
                    </div>
                  </div>
                </div>
              </div>
              <p className="l-caption">{t.hero.caption}</p>
            </div>
          </div>
        </section>

        <section className="l-sec" id="qanday">
          <div className="l-wrap l-split">
            <div>
              <h2 data-rv>{t.how.title}</h2>
              <p className="intro" data-rv style={i(1)}>
                {t.how.intro}
              </p>
            </div>
            <ol className="l-steps">
              {t.how.steps.map((step, n) => (
                <li key={step.title} data-rv style={i(n)}>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="l-sec alt" id="hujjatlar">
          <div className="l-wrap">
            <h2 data-rv>{t.docs.title}</h2>
            <table className="l-table">
              <thead>
                <tr data-rv style={i(1)}>
                  {t.docs.cols.map(col => (
                    <th scope="col" key={col}>
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {t.docs.rows.map(([name, from, inside], n) => (
                  <tr key={name} data-rv style={i(n + 2)}>
                    <td>{name}</td>
                    <td>{from}</td>
                    <td>{inside}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="l-aside" data-rv>
              {t.docs.aside}
            </p>
          </div>
        </section>

        <section className="l-sec l-band" id="guruh">
          <div className="l-wrap l-split">
            <div>
              <h2 data-rv>{t.group.title}</h2>
              <p className="intro" data-rv style={i(1)}>
                {t.group.intro}
              </p>
              <dl className="l-cmds">
                {t.group.cmds.map(([cmd, desc], n) => (
                  <div key={cmd} data-rv style={i(n + 2)}>
                    <dt>{cmd}</dt>
                    <dd>{desc}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div>
              <TgChat t={t.group.chat} />
              <p className="l-chat-note">{t.group.note}</p>
            </div>
          </div>
        </section>

        <section className="l-sec">
          <div className="l-wrap l-two">
            <div data-rv>
              <h2>{t.split.title}</h2>
              <p>{t.split.text}</p>
            </div>
            <div data-rv style={i(1)}>
              <p style={{ marginTop: 0 }}>{t.split.side}</p>
              <Link href="/kirish" className="s-btn solid">
                {t.nav.signin}
              </Link>
            </div>
          </div>
        </section>

        <section className="l-sec alt" id="xavfsizlik">
          <div className="l-wrap">
            <h2 data-rv>{t.security.title}</h2>
            <dl className="l-facts" style={{ marginTop: 40 }}>
              {t.security.facts.map(([term, desc], n) => (
                <div key={term} data-rv style={i(n)}>
                  <dt>{term}</dt>
                  <dd>{desc}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="l-final">
          <div className="l-wrap">
            <h2 data-rv>{t.final.title}</h2>
            <div className="l-cta" data-rv style={i(2)}>
              <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn solid">
                {t.nav.start}
              </a>
              <Link href="/kirish" className="l-link">
                {t.nav.signin}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="l-foot">
        <div className="l-wrap">
          <span>{t.footer.line}</span>
          <span style={{ display: 'flex', gap: 22 }}>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            <Link href="/login">{t.footer.admins}</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}

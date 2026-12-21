import Image from 'next/image';
import type { SiteDict } from '../../lib/site-i18n';

/**
 * A Telegram (night theme) group chat, drawn in HTML/CSS. Accent #8774E1, 15/5px bubble radii, 4/8/5px message padding,
 * 16px text and 40px inline buttons follow Telegram Web K's source; the wallpaper is our own dot pattern over Telegram's
 * night gradient colours (the original pattern artwork is not copied).
 */
const VOICE = [3, 6, 10, 7, 12, 16, 9, 13, 18, 11, 7, 14, 19, 12, 8, 15, 10, 6, 12, 17, 9, 5, 11, 14, 8, 4, 9, 6, 3, 5];
/** Rows reveal in sequence once the whole chat enters the viewport (see .tg.is-in in landing.css). */
const rv = (n: number) => ({ style: { '--i': n } as React.CSSProperties });

const Checks = () => (
  <svg className="tg-checks" viewBox="0 0 18 10" aria-hidden="true">
    <path d="M1 5.2l3 3L11 1.5M7.2 8.2L14.2 1.5" />
  </svg>
);
const Tail = ({ side }: { side: 'in' | 'out' }) => (
  <svg className={`tg-tail ${side}`} viewBox="0 0 11 20" aria-hidden="true">
    <path d={side === 'in' ? 'M11 0v20H1.2c3.6-.5 7.4-2.6 9.8-6.6z' : 'M0 0v20h9.8c-3.6-.5-7.4-2.6-9.8-6.6z'} />
  </svg>
);

export function TgChat({ t }: { t: SiteDict['group']['chat'] }) {
  return (
    <div className="tg" role="img" aria-label={t.aria} data-rv="">
      <div className="tg-top">
        <svg className="tg-ico tg-back" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
        <span className="tg-ava g-blue">{t.groupName.slice(0, 1)}</span>
        <div className="tg-title">
          <b>{t.groupName}</b>
          <small>
            <span className="tg-members">{t.members}</span>
            <span className="tg-typing">
              {t.typing}
              <i />
              <i />
              <i />
            </span>
          </small>
        </div>
        <svg className="tg-ico" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4 4" />
        </svg>
        <svg className="tg-ico dots" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="5.5" r="1.6" />
          <circle cx="12" cy="12" r="1.6" />
          <circle cx="12" cy="18.5" r="1.6" />
        </svg>
      </div>

      <div className="tg-body">
        <div className="tg-date">
          <span>{t.today}</span>
        </div>

        <div className="tg-row out" {...rv(0)}>
          <div className="tg-b out">
            {t.m1}
            <span className="tg-meta">
              09:41 <Checks />
            </span>
            <Tail side="out" />
          </div>
        </div>

        <div className="tg-row in" {...rv(1)}>
          <span className="tg-ava g-orange">K</span>
          <div className="tg-b in">
            <b className="tg-name c-orange">Karimov</b>
            <div className="tg-voice">
              <span className="tg-play">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5.5v13l10.5-6.5z" />
                </svg>
              </span>
              <span>
                <span className="tg-wave">
                  {VOICE.map((h, n) => (
                    <i key={n} style={{ height: h + 2 }} />
                  ))}
                </span>
                <small>1:24</small>
              </span>
            </div>
            <span className="tg-meta">09:42</span>
            <Tail side="in" />
          </div>
        </div>

        <div className="tg-row out" {...rv(2)}>
          <div className="tg-b out">
            <span className="tg-reply c-orange">
              <b>Karimov</b>
              <span>🎤 {t.voice}</span>
            </span>
            <span className="tg-cmd">/bayonnoma</span>
            <span className="tg-meta">
              09:43 <Checks />
            </span>
            <Tail side="out" />
          </div>
        </div>

        <div className="tg-row in bot" {...rv(7)}>
          <span className="tg-ava bot">
            <Image src="/logo-mark.png" alt="" width={22} height={22} />
          </span>
          <div className="tg-stack">
            <div className="tg-b in kb">
              <b className="tg-name c-green">SADOO</b>
              <span className="tg-reply c-violet">
                <b>{t.you}</b>
                <span>/bayonnoma</span>
              </span>
              <p>
                📋 <b>{t.botTitle}</b>
              </p>
              <p>{t.botSummary}</p>
              <p>
                📌 <b>{t.botTasks}</b>
                <br />
                1. {t.botT1}
                <br />
                2. {t.botT2}
              </p>
              <span className="tg-meta">09:43</span>
            </div>
            <div className="tg-kb">
              <div>
                <span>🙋 {t.btnClaim}</span>
              </div>
              <div>
                <span>📄 DOCX</span>
                <span>📑 PDF</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="tg-compose">
        <div className="tg-input">
          <svg className="tg-ico" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M8.5 14c.9 1.3 2.1 2 3.5 2s2.6-.7 3.5-2" />
            <circle cx="9.3" cy="10" r=".9" className="fill" />
            <circle cx="14.7" cy="10" r=".9" className="fill" />
          </svg>
          <span>{t.composer}</span>
          <svg className="tg-ico" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M16.5 7.5l-7.6 7.6a2 2 0 002.8 2.8l7.7-7.7a3.8 3.8 0 00-5.4-5.4l-7.8 7.8a5.6 5.6 0 007.9 7.9l6.4-6.4" />
          </svg>
        </div>
        <span className="tg-mic">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M6 11a6 6 0 0012 0M12 17v4" />
          </svg>
        </span>
      </div>
    </div>
  );
}

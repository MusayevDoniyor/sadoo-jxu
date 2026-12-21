import Image from 'next/image';
import type { SiteDict } from '../../lib/site-i18n';

/**
 * Telegram for Android (dark theme) in a phone frame. Colours were sampled from a real screenshot of the app:
 * incoming #252f39, outgoing gradient #4a9aa1 → #4184ae, header pills #262f38, inline buttons #1d2229, accent #3ba7e5.
 * The wallpaper doodles are our own drawing, not Telegram's artwork.
 */
const VOICE = [4, 7, 11, 8, 13, 17, 10, 14, 18, 12, 8, 15, 19, 13, 9, 16, 11, 7, 13, 17, 10, 6, 12, 15, 9, 5, 10, 7, 4, 6, 9, 5];
const rv = (n: number) => ({ style: { '--i': n } as React.CSSProperties });

const Checks = () => (
  <svg className="tg-checks" viewBox="0 0 18 10" aria-hidden="true">
    <path d="M1 5.2l3 3L11 1.5M7.2 8.2L14.2 1.5" />
  </svg>
);
const Tail = ({ side }: { side: 'in' | 'out' }) => (
  <svg className={`tg-tail ${side}`} viewBox="0 0 9 16" aria-hidden="true">
    <path d={side === 'in' ? 'M9 0v16H1c3-.6 6-2.6 8-6.4z' : 'M0 0v16h8c-3-.6-6-2.6-8-6.4z'} />
  </svg>
);
const Wave = ({ played }: { played: number }) => (
  <span className="tg-wave">
    {VOICE.map((h, n) => (
      <i key={n} className={n < played ? 'p' : undefined} style={{ height: h + 2 }} />
    ))}
  </span>
);

export function TgChat({ t }: { t: SiteDict['group']['chat'] }) {
  return (
    <div className="tgp" role="img" aria-label={t.aria}>
      <div className="tg" data-rv="">
        <div className="tg-status" aria-hidden="true">
          <span>9:43</span>
          <span className="tg-sicons">
            <svg viewBox="0 0 18 12">
              <path d="M1 11h2V8H1zm4 0h2V6H5zm4 0h2V3H9zm4 0h2V1h-2z" />
            </svg>
            <svg viewBox="0 0 16 12">
              <path d="M8 11.5l2.2-2.6a3.4 3.4 0 00-4.4 0zM3.5 6.6l1.5 1.7a4.7 4.7 0 016 0l1.5-1.7a7 7 0 00-9 0zM1 3.7l1.5 1.7a8.6 8.6 0 0111 0L15 3.7a10.8 10.8 0 00-14 0z" />
            </svg>
            <span className="tg-batt">
              <i />
            </span>
            72%
          </span>
        </div>

        <div className="tg-head">
          <span className="tg-circle">
            <svg className="tg-ico" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" />
            </svg>
          </span>
          <span className="tg-pill">
            <span className="tg-ava g-blue">{t.groupName.slice(0, 1)}</span>
            <span className="tg-title">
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
            </span>
          </span>
          <span className="tg-circle">
            <svg className="tg-ico dots" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="5.5" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="12" cy="18.5" r="1.8" />
            </svg>
          </span>
        </div>

        <div className="tg-body">
          <div className="tg-date">
            <span>{t.today}</span>
          </div>

          <div className="tg-row out" {...rv(0)}>
            <div className="tg-b out">
              {t.m1}
              <span className="tg-meta">
                9:41 <Checks />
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
                  <Wave played={0} />
                  <small>01:24</small>
                </span>
              </div>
              <span className="tg-meta">9:42</span>
              <Tail side="in" />
            </div>
          </div>

          <div className="tg-row out" {...rv(2)}>
            <div className="tg-b out">
              <span className="tg-reply">
                <b>Karimov</b>
                <span>🎤 {t.voice}</span>
              </span>
              <span className="tg-cmd">/bayonnoma</span>
              <span className="tg-meta">
                9:43 <Checks />
              </span>
              <Tail side="out" />
            </div>
          </div>

          <div className="tg-row in" {...rv(7)}>
            <span className="tg-ava bot">
              <Image src="/logo-mark.png" alt="" width={20} height={20} />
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
                  <br />
                  {t.botSummary}
                </p>
                <p>
                  📌 <b>{t.botTasks}</b>
                  <br />
                  1. {t.botT1}
                  <br />
                  2. {t.botT2}
                </p>
                <span className="tg-meta">9:43</span>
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
          <span className="tg-input">
            <svg className="tg-ico" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 12.5V8a4 4 0 00-4-4H8a4 4 0 00-4 4v8a4 4 0 004 4h4.5L20 12.5z" />
              <path d="M12.5 20v-3.5a4 4 0 014-4H20" />
              <circle cx="9" cy="10" r=".9" className="fill" />
              <circle cx="14" cy="10" r=".9" className="fill" />
            </svg>
            <span>{t.composer}</span>
            <svg className="tg-ico" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
              <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
              <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
              <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
            </svg>
            <svg className="tg-ico" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M16.5 7.5l-7.6 7.6a2 2 0 002.8 2.8l7.7-7.7a3.8 3.8 0 00-5.4-5.4l-7.8 7.8a5.6 5.6 0 007.9 7.9l6.4-6.4" />
            </svg>
          </span>
          <span className="tg-mic">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M6 11a6 6 0 0012 0M12 17v4" />
            </svg>
          </span>
        </div>
        <span className="tg-handle" aria-hidden="true" />
      </div>
    </div>
  );
}

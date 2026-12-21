import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { Send } from 'lucide-react';
import { DocumentCard, dueInfo, Empty, Meter, usagePct } from '../../../components/site/parts';
import { RetryButton } from '../../../components/site/retry';
import { Notice, State } from '../../../components/site/state';
import { fmtDate } from '../../../lib/format';
import { BOT_URL } from '../../../lib/site';
import { getMe, userApi, WebDocuments, WebMe, WebTasks } from '../../../lib/user-api';

export const metadata = { title: 'Kabinet | SADOO' };

/** A failing section should not take the whole page down; redirects (expired session) still propagate. */
async function settle<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    unstable_rethrow(e);
    return null;
  }
}

const RESOURCES: { key: keyof WebMe['usage']; label: string }[] = [
  { key: 'mediaMinutes', label: 'Audio/video daqiqalari' },
  { key: 'documents', label: 'Hujjatlar' },
  { key: 'conversations', label: 'Savol-javoblar' },
];

function PlanNotices({ me }: { me: WebMe }) {
  const full = RESOURCES.filter(r => usagePct(me.usage[r.key]) >= 100).map(r => r.label);
  const near = RESOURCES.filter(r => {
    const p = usagePct(me.usage[r.key]);
    return p >= 80 && p < 100;
  }).map(r => r.label);
  const daysLeft = me.plan.expiresAt ? Math.ceil((new Date(me.plan.expiresAt).getTime() - Date.now()) / 86_400_000) : null;
  return (
    <>
      {full.length > 0 && (
        <Notice tone="danger" title={`Limit tugadi: ${full.join(', ').toLowerCase()}`}>
          Yangi material qabul qilinmaydi. Tarifni kengaytirish uchun botdagi “Kabinet” bo‘limidan administratorga yozing.
        </Notice>
      )}
      {near.length > 0 && (
        <Notice tone="warn" title={`Limit tugashiga oz qoldi: ${near.join(', ').toLowerCase()}`}>
          80% dan ko‘pi ishlatilgan.
        </Notice>
      )}
      {daysLeft !== null && daysLeft <= 5 && (
        <Notice tone={daysLeft <= 1 ? 'danger' : 'warn'} title={daysLeft <= 0 ? 'Tarif muddati tugadi' : `Tarif ${daysLeft} kundan keyin tugaydi`}>
          Muddat: {fmtDate(me.plan.expiresAt)}.
        </Notice>
      )}
    </>
  );
}

export default async function Overview() {
  const [me, docs, tasks] = await Promise.all([getMe(), settle(userApi<WebDocuments>('/web/documents?page=1')), settle(userApi<WebTasks>('/web/tasks'))]);
  const first = (me.user.fullName || me.user.telegramUsername || '').split(/\s+/)[0];
  const planName = me.plan.i18n?.uz?.name || me.plan.name;
  const sub = [me.user.position, me.user.unit].filter(Boolean).join(', ');

  return (
    <>
      <div className="s-page-head s-enter">
        <h1>Salom{first ? `, ${first}` : ''}</h1>
        <p>{sub || 'Hujjatlaringiz, topshiriqlaringiz va tarif limitlaringiz.'}</p>
      </div>

      <div className="s-notices">
        <PlanNotices me={me} />
      </div>

      <div className="s-cols">
        <div>
          <div className="s-bot-cta s-enter" style={{ '--i': 1 } as React.CSSProperties}>
            <p>
              <b>Yangi materialni botda yuboring</b>
              Ovozli xabar, audio, video, PDF yoki matn yuboring, hujjat shu yerda paydo bo‘ladi.
            </p>
            <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn solid">
              <Send size={17} /> Botni ochish
            </a>
          </div>

          <div className="s-tiles s-enter" style={{ '--i': 2 } as React.CSSProperties}>
            <Link href="/app/hujjatlar" className="s-tile">
              <span>Materiallar</span>
              <b>{me.counts.documents}</b>
            </Link>
            <Link href="/app/topshiriqlar" className="s-tile">
              <span>Ochiq topshiriqlar</span>
              <b>{me.counts.openTasks}</b>
            </Link>
          </div>

          <section>
            <div className="s-box-head">
              <h2>So‘nggi hujjatlar</h2>
              {docs && docs.total > 0 && <Link href="/app/hujjatlar">Barchasi</Link>}
            </div>
            {!docs ? (
              <div className="s-box">
                <State kind="error" title="Hujjatlarni yuklab bo‘lmadi" text="Server javob bermadi. Bir ozdan so‘ng qayta urinib ko‘ring." action={<RetryButton />} compact />
              </div>
            ) : docs.items.length ? (
              docs.items.slice(0, 3).map((doc, i) => <DocumentCard key={doc.id} doc={doc} index={i + 3} />)
            ) : (
              <div className="s-box">
                <Empty title="Hozircha hujjat yo‘q" text="Botga birinchi materialingizni yuboring." cta />
              </div>
            )}
          </section>
        </div>

        <aside>
          <section className="s-box s-plan s-enter" style={{ '--i': 1 } as React.CSSProperties}>
            <span className="s-plan-tag">Tarif</span>
            <h2>{planName}</h2>
            <small>{me.plan.expiresAt ? `${fmtDate(me.plan.expiresAt)} gacha` : 'Muddatsiz'}</small>
            <div className="s-meters">
              <Meter label="Audio/video" usage={me.usage.mediaMinutes} unit="daq" />
              <Meter label="Hujjatlar" usage={me.usage.documents} />
              <Meter label="Savol-javob" usage={me.usage.conversations} />
            </div>
          </section>

          <section className="s-box s-enter" style={{ '--i': 2 } as React.CSSProperties}>
            <div className="s-box-head">
              <h2>Yaqin topshiriqlar</h2>
              {tasks && tasks.open.length > 0 && <Link href="/app/topshiriqlar">Barchasi</Link>}
            </div>
            {!tasks ? (
              <State kind="error" title="Topshiriqlarni yuklab bo‘lmadi" action={<RetryButton />} compact />
            ) : tasks.open.length ? (
              <div className="s-list">
                {tasks.open.slice(0, 5).map(task => {
                  const due = dueInfo(task);
                  return (
                    <Link href="/app/topshiriqlar" className="s-row link" key={task.id}>
                      <div className="s-row-body">
                        <div className="s-row-title">{task.title}</div>
                        <div className="s-row-meta">{due && <span className={due.cls ? `s-badge ${due.cls}` : undefined}>{due.text}</span>}</div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : tasks.done.length ? (
              <State kind="success" title="Hammasi bajarilgan" text="Ochiq topshiriq qolmadi." compact />
            ) : (
              <Empty title="Topshiriqlar yo‘q" text="Bayonnoma tayyorlanganda shu yerda paydo bo‘ladi." compact />
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

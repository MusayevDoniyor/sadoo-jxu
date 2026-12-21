import Link from 'next/link';
import { Send } from 'lucide-react';
import { DocumentCard, dueInfo, Empty, Meter } from '../../../components/site/parts';
import { fmtDate } from '../../../lib/format';
import { BOT_URL } from '../../../lib/site';
import { getMe, userApi, WebDocuments, WebTasks } from '../../../lib/user-api';

export const metadata = { title: 'Kabinet | SADOO' };

export default async function Overview() {
  const [me, docs, tasks] = await Promise.all([getMe(), userApi<WebDocuments>('/web/documents?page=1'), userApi<WebTasks>('/web/tasks')]);
  const first = (me.user.fullName || me.user.telegramUsername || '').split(/\s+/)[0];
  const planName = me.plan.i18n?.uz?.name || me.plan.name;
  const sub = [me.user.position, me.user.unit].filter(Boolean).join(' · ');

  return (
    <>
      <div className="s-page-head">
        <h1>Salom{first ? `, ${first}` : ''}</h1>
        <p>{sub || 'Hujjatlaringiz, topshiriqlaringiz va tarif limitlaringiz.'}</p>
      </div>

      <div className="s-cols">
        <div>
          <div className="s-bot-cta">
            <p>
              <b>Yangi materialni botda yuboring</b>
              Ovozli xabar, audio, video, PDF yoki matn yuboring, hujjat shu yerda paydo bo‘ladi.
            </p>
            <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn solid">
              <Send size={17} /> Botni ochish
            </a>
          </div>

          <div className="s-tiles">
            <div className="s-tile">
              <span>Materiallar</span>
              <b>{me.counts.documents}</b>
            </div>
            <div className="s-tile">
              <span>Ochiq topshiriqlar</span>
              <b>{me.counts.openTasks}</b>
            </div>
          </div>

          <section>
            <div className="s-box-head">
              <h2>So‘nggi hujjatlar</h2>
              <Link href="/app/hujjatlar">Barchasi →</Link>
            </div>
            {docs.items.length ? (
              docs.items.slice(0, 3).map(doc => <DocumentCard key={doc.id} doc={doc} />)
            ) : (
              <div className="s-box">
                <Empty title="Hozircha hujjat yo‘q" text="Botga birinchi materialingizni yuboring." cta />
              </div>
            )}
          </section>
        </div>

        <aside>
          <section className="s-box s-plan">
            <span className="s-plan-tag">Tarif</span>
            <h2>{planName}</h2>
            <small>{me.plan.expiresAt ? `${fmtDate(me.plan.expiresAt)} gacha` : 'Muddatsiz'}</small>
            <div className="s-meters">
              <Meter label="Audio/video" used={me.usage.mediaMinutes[0]} limit={me.usage.mediaMinutes[1]} unit="daq" />
              <Meter label="Hujjatlar" used={me.usage.documents[0]} limit={me.usage.documents[1]} />
              <Meter label="Savol-javob" used={me.usage.conversations[0]} limit={me.usage.conversations[1]} />
            </div>
          </section>

          <section className="s-box">
            <div className="s-box-head">
              <h2>Yaqin topshiriqlar</h2>
              <Link href="/app/topshiriqlar">Barchasi →</Link>
            </div>
            {tasks.open.length ? (
              <div className="s-list">
                {tasks.open.slice(0, 5).map(task => {
                  const due = dueInfo(task);
                  return (
                    <div className="s-row" key={task.id}>
                      <div className="s-row-body">
                        <div className="s-row-title">{task.title}</div>
                        <div className="s-row-meta">{due && <span className={due.cls ? `s-badge ${due.cls}` : undefined}>{due.text}</span>}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty title="Ochiq topshiriq yo‘q" text="Hammasi bajarilgan." />
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

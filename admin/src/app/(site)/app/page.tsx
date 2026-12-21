import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { Send } from 'lucide-react';
import { DocumentCard, dueInfo, Empty, Meter, usagePct } from '../../../components/site/parts';
import { RetryButton } from '../../../components/site/retry';
import { Notice, State } from '../../../components/site/state';
import { fmtDate } from '../../../lib/format';
import { BOT_URL } from '../../../lib/site';
import { fmt, type SiteDict } from '../../../lib/site-i18n';
import { getCabinetDict, getMe, userApi, WebDocuments, WebMe, WebTasks } from '../../../lib/user-api';

/** A failing section should not take the whole page down; redirects (expired session) still propagate. */
async function settle<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    unstable_rethrow(e);
    return null;
  }
}

function PlanNotices({ me, c }: { me: WebMe; c: SiteDict['cab'] }) {
  const resources = [
    { key: 'mediaMinutes', label: c.rMedia },
    { key: 'documents', label: c.rDocs },
    { key: 'conversations', label: c.rChat },
  ] as const;
  const full = resources.filter(r => usagePct(me.usage[r.key]) >= 100).map(r => r.label);
  const near = resources
    .filter(r => {
      const p = usagePct(me.usage[r.key]);
      return p >= 80 && p < 100;
    })
    .map(r => r.label);
  const daysLeft = me.plan.expiresAt ? Math.ceil((new Date(me.plan.expiresAt).getTime() - Date.now()) / 86_400_000) : null;
  return (
    <>
      {full.length > 0 && (
        <Notice tone="danger" title={fmt(c.limitFull, { list: full.join(', ') })}>
          {c.limitFullText}
        </Notice>
      )}
      {near.length > 0 && (
        <Notice tone="warn" title={fmt(c.limitNear, { list: near.join(', ') })}>
          {c.limitNearText}
        </Notice>
      )}
      {daysLeft !== null && daysLeft <= 5 && (
        <Notice tone={daysLeft <= 1 ? 'danger' : 'warn'} title={daysLeft <= 0 ? c.planEnded : fmt(c.planEnds, { n: daysLeft })}>
          {fmt(c.planDate, { date: fmtDate(me.plan.expiresAt) })}
        </Notice>
      )}
    </>
  );
}

const i = (n: number) => ({ '--i': n }) as React.CSSProperties;

export default async function Overview() {
  const [me, { lang, t }, docs, tasks] = await Promise.all([getMe(), getCabinetDict(), settle(userApi<WebDocuments>('/web/documents?page=1')), settle(userApi<WebTasks>('/web/tasks'))]);
  const c = t.cab;
  const first = (me.user.fullName || me.user.telegramUsername || '').split(/\s+/)[0];
  const planName = me.plan.i18n?.[lang]?.name || me.plan.name;
  const sub = [me.user.position, me.user.unit].filter(Boolean).join(', ');

  return (
    <>
      <div className="s-page-head s-enter">
        <h1>
          {c.hello}
          {first ? `, ${first}` : ''}
        </h1>
        <p>{sub || c.helloSub}</p>
      </div>

      <div className="s-notices">
        <PlanNotices me={me} c={c} />
      </div>

      <div className="s-cols">
        <div>
          <div className="s-bot-cta s-enter" style={i(1)}>
            <p>
              <b>{c.botCtaTitle}</b>
              {c.botCtaText}
            </p>
            <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn solid">
              <Send size={17} /> {c.openBot}
            </a>
          </div>

          <div className="s-tiles s-enter" style={i(2)}>
            <Link href="/app/hujjatlar" className="s-tile">
              <span>{c.materials}</span>
              <b>{me.counts.documents}</b>
            </Link>
            <Link href="/app/topshiriqlar" className="s-tile">
              <span>{c.openTasks}</span>
              <b>{me.counts.openTasks}</b>
            </Link>
          </div>

          <section>
            <div className="s-box-head">
              <h2>{c.recentDocs}</h2>
              {docs && docs.total > 0 && <Link href="/app/hujjatlar">{c.all}</Link>}
            </div>
            {!docs ? (
              <div className="s-box">
                <State kind="error" title={c.docsLoadFail} text={c.serverNoReply} action={<RetryButton />} compact />
              </div>
            ) : docs.items.length ? (
              docs.items.slice(0, 3).map((doc, n) => <DocumentCard key={doc.id} doc={doc} index={n + 3} c={c} />)
            ) : (
              <div className="s-box">
                <Empty title={c.noDocs} text={c.noDocsText} cta c={c} />
              </div>
            )}
          </section>
        </div>

        <aside>
          <section className="s-box s-plan s-enter" style={i(1)}>
            <span className="s-plan-tag">{c.plan}</span>
            <h2>{planName}</h2>
            <small>{me.plan.expiresAt ? fmt(c.until, { date: fmtDate(me.plan.expiresAt) }) : c.noExpiry}</small>
            <div className="s-meters">
              <Meter label={c.mMedia} usage={me.usage.mediaMinutes} unit={c.min} c={c} />
              <Meter label={c.mDocs} usage={me.usage.documents} c={c} />
              <Meter label={c.mChat} usage={me.usage.conversations} c={c} />
            </div>
          </section>

          <section className="s-box s-enter" style={i(2)}>
            <div className="s-box-head">
              <h2>{c.nearTasks}</h2>
              {tasks && tasks.open.length > 0 && <Link href="/app/topshiriqlar">{c.all}</Link>}
            </div>
            {!tasks ? (
              <State kind="error" title={c.tasksLoadFail} action={<RetryButton />} compact />
            ) : tasks.open.length ? (
              <div className="s-list">
                {tasks.open.slice(0, 5).map(task => {
                  const due = dueInfo(task, c);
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
              <State kind="success" title={c.allDone} text={c.allDoneText} compact />
            ) : (
              <Empty title={c.noTasks} text={c.noTasksText} compact c={c} />
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

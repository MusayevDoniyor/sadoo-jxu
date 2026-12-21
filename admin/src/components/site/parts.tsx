import { fmtDate, fmtDuration } from '../../lib/format';
import { BOT_URL } from '../../lib/site';
import { fmt, type SiteDict } from '../../lib/site-i18n';
import type { Usage, WebDocument, WebTask } from '../../lib/user-api';
import { DownloadGroup } from './download';
import { State } from './state';

type Cab = SiteDict['cab'];

export const usagePct = ([used, limit]: Usage) => (limit <= 0 ? 0 : Math.min(100, Math.round((used / limit) * 100)));

export function Meter({ label, usage, unit, c }: { label: string; usage: Usage; unit?: string; c: Cab }) {
  const [used, limit] = usage;
  const unlimited = limit <= 0;
  const pct = usagePct(usage);
  const u = unit ? ` ${unit}` : '';
  return (
    <div>
      <div className="s-meter-top">
        <span>{label}</span>
        <b>
          {used}
          {u} / {unlimited ? c.unlimited : `${limit}${u}`}
        </b>
      </div>
      <div className="s-meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={unlimited ? undefined : limit} aria-valuenow={used}>
        <i className={pct >= 100 ? 'full' : pct >= 80 ? 'warn' : ''} style={{ width: `${unlimited ? 6 : Math.max(pct, used > 0 ? 3 : 0)}%` }} />
      </div>
    </div>
  );
}

export function Empty({ title, text, cta, compact, c }: { title: string; text: string; cta?: boolean; compact?: boolean; c: Cab }) {
  return (
    <State
      title={title}
      text={text}
      compact={compact}
      action={
        cta && (
          <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn solid sm">
            {c.openBot}
          </a>
        )
      }
    />
  );
}

export function DocumentCard({ doc, index = 0, c }: { doc: WebDocument; index?: number; c: Cab }) {
  const status = { COMPLETED: { label: c.stReady, cls: 'ok' }, PROCESSING: { label: c.stProcessing, cls: 'info' }, FAILED: { label: c.stFailed, cls: 'bad' } }[doc.status as string] ?? { label: doc.status, cls: '' };
  const duration = fmtDuration(doc.durationSeconds);
  return (
    <article className="s-box s-doc-card s-enter" style={{ '--i': index } as React.CSSProperties}>
      <div className="s-doc-top">
        <div style={{ minWidth: 0 }}>
          <h3>{doc.title}</h3>
          <div className="s-row-meta">
            <span>{fmtDate(doc.createdAt)}</span>
            <span>{c.media[doc.mediaType] ?? doc.mediaType}</span>
            {duration && <span>{duration}</span>}
          </div>
        </div>
        <span className={`s-badge ${status.cls}`}>
          {doc.status === 'PROCESSING' && <i className="s-pulse-dot" aria-hidden="true" />}
          {status.label}
        </span>
      </div>
      {doc.status === 'PROCESSING' && (
        <div className="s-progress" aria-label={c.processingAria}>
          <i />
        </div>
      )}
      {doc.summary && <p className="sum">{doc.summary}</p>}
      {doc.status === 'FAILED' ? (
        <p className="s-hint bad">{c.failedHint}</p>
      ) : doc.documentTypes.length > 0 ? (
        <div className="s-dl">
          {doc.documentTypes.map(type => (
            <DownloadGroup key={type} lessonId={doc.id} type={type} label={c.docTypes[type] ?? type} />
          ))}
        </div>
      ) : (
        doc.status === 'COMPLETED' && <p className="s-hint">{c.noDocYet}</p>
      )}
    </article>
  );
}

export function dueInfo(task: WebTask, c: Cab, now = Date.now()) {
  if (!task.dueDate) return task.dueText ? { text: task.dueText, cls: '' } : null;
  const due = new Date(task.dueDate).getTime();
  const date = fmtDate(task.dueDate);
  if (task.status !== 'OPEN') return { text: date, cls: '' };
  if (due < now) return { text: fmt(c.dueOver, { date }), cls: 'bad' };
  if (due - now <= 2 * 86_400_000) return { text: fmt(c.dueSoon, { date }), cls: 'warn' };
  return { text: date, cls: '' };
}

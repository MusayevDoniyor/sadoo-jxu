import { DOC_LABELS, fmtDate, fmtDuration, mediaLabel } from '../../lib/format';
import { BOT_URL } from '../../lib/site';
import type { Usage, WebDocument, WebTask } from '../../lib/user-api';
import { DownloadGroup } from './download';
import { State } from './state';

export const usagePct = ([used, limit]: Usage) => (limit <= 0 ? 0 : Math.min(100, Math.round((used / limit) * 100)));

export function Meter({ label, usage, unit }: { label: string; usage: Usage; unit?: string }) {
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
          {u} / {unlimited ? 'cheksiz' : `${limit}${u}`}
        </b>
      </div>
      <div className="s-meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={unlimited ? undefined : limit} aria-valuenow={used}>
        <i className={pct >= 100 ? 'full' : pct >= 80 ? 'warn' : ''} style={{ width: `${unlimited ? 6 : Math.max(pct, used > 0 ? 3 : 0)}%` }} />
      </div>
    </div>
  );
}

export function Empty({ title, text, cta, compact }: { title: string; text: string; cta?: boolean; compact?: boolean }) {
  return (
    <State
      title={title}
      text={text}
      compact={compact}
      action={
        cta && (
          <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn solid sm">
            Botni ochish
          </a>
        )
      }
    />
  );
}

const STATUS: Record<string, { label: string; cls: string }> = {
  COMPLETED: { label: 'Tayyor', cls: 'ok' },
  PROCESSING: { label: 'Ishlanmoqda', cls: 'info' },
  FAILED: { label: 'Xatolik', cls: 'bad' },
};

export function DocumentCard({ doc, index = 0 }: { doc: WebDocument; index?: number }) {
  const status = STATUS[doc.status] ?? { label: doc.status, cls: '' };
  const duration = fmtDuration(doc.durationSeconds);
  return (
    <article className="s-box s-doc-card s-enter" style={{ '--i': index } as React.CSSProperties}>
      <div className="s-doc-top">
        <div style={{ minWidth: 0 }}>
          <h3>{doc.title}</h3>
          <div className="s-row-meta">
            <span>{fmtDate(doc.createdAt)}</span>
            <span>{mediaLabel(doc.mediaType)}</span>
            {duration && <span>{duration}</span>}
          </div>
        </div>
        <span className={`s-badge ${status.cls}`}>
          {doc.status === 'PROCESSING' && <i className="s-pulse-dot" aria-hidden="true" />}
          {status.label}
        </span>
      </div>
      {doc.status === 'PROCESSING' && (
        <div className="s-progress" aria-label="Material ishlanmoqda">
          <i />
        </div>
      )}
      {doc.summary && <p className="sum">{doc.summary}</p>}
      {doc.status === 'FAILED' ? (
        <p className="s-hint bad">Materialni qayta ishlab bo‘lmadi. Uni botga qayta yuboring.</p>
      ) : doc.documentTypes.length > 0 ? (
        <div className="s-dl">
          {doc.documentTypes.map(type => (
            <DownloadGroup key={type} lessonId={doc.id} type={type} label={DOC_LABELS[type] ?? type} />
          ))}
        </div>
      ) : (
        doc.status === 'COMPLETED' && <p className="s-hint">Hujjat hali tayyorlanmagan. Botda materialni oching va “📑 Hujjat tayyorlash” tugmasini bosing.</p>
      )}
    </article>
  );
}

export function dueInfo(task: WebTask, now = Date.now()) {
  if (!task.dueDate) return task.dueText ? { text: task.dueText, cls: '' } : null;
  const due = new Date(task.dueDate).getTime();
  const date = fmtDate(task.dueDate);
  if (task.status !== 'OPEN') return { text: date, cls: '' };
  if (due < now) return { text: `${date}, muddati o‘tgan`, cls: 'bad' };
  if (due - now <= 2 * 86_400_000) return { text: `${date}, muddat yaqin`, cls: 'warn' };
  return { text: date, cls: '' };
}

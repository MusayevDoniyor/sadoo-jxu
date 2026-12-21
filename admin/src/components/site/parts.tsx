import { Inbox } from 'lucide-react';
import { DOC_LABELS, fmtDate, fmtDuration, mediaLabel } from '../../lib/format';
import { BOT_URL } from '../../lib/site';
import type { WebDocument, WebTask } from '../../lib/user-api';

export function Meter({ label, used, limit, unit }: { label: string; used: number; limit: number; unit?: string }) {
  const unlimited = limit <= 0;
  const pct = unlimited ? 0 : Math.min(100, Math.round((used / limit) * 100));
  return (
    <div>
      <div className="s-meter-top">
        <span>{label}</span>
        <b>
          {used}
          {unit ? ` ${unit}` : ''} / {unlimited ? 'cheksiz' : `${limit}${unit ? ` ${unit}` : ''}`}
        </b>
      </div>
      <div className="s-meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={unlimited ? undefined : limit} aria-valuenow={used}>
        <i className={pct >= 100 ? 'full' : pct >= 80 ? 'warn' : ''} style={{ width: `${unlimited ? 6 : Math.max(pct, used > 0 ? 3 : 0)}%` }} />
      </div>
    </div>
  );
}

export function Empty({ title, text, cta }: { title: string; text: string; cta?: boolean }) {
  return (
    <div className="s-empty">
      <Inbox size={34} />
      <b>{title}</b>
      {text}
      {cta && (
        <div>
          <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn solid sm">
            Botni ochish
          </a>
        </div>
      )}
    </div>
  );
}

const STATUS: Record<string, { label: string; cls: string }> = {
  COMPLETED: { label: 'Tayyor', cls: 'ok' },
  PROCESSING: { label: 'Ishlanmoqda', cls: 'info' },
  FAILED: { label: 'Xatolik', cls: 'bad' },
};

export function DocumentCard({ doc }: { doc: WebDocument }) {
  const status = STATUS[doc.status] ?? { label: doc.status, cls: '' };
  const duration = fmtDuration(doc.durationSeconds);
  return (
    <article className="s-box s-doc-card">
      <div className="s-doc-top">
        <div style={{ minWidth: 0 }}>
          <h3>{doc.title}</h3>
          <div className="s-row-meta">
            <span>{fmtDate(doc.createdAt)}</span>
            <span>{mediaLabel(doc.mediaType)}</span>
            {duration && <span>{duration}</span>}
          </div>
        </div>
        <span className={`s-badge ${status.cls}`}>{status.label}</span>
      </div>
      {doc.summary && <p className="sum">{doc.summary}</p>}
      {doc.documentTypes.length > 0 ? (
        <div className="s-dl">
          {doc.documentTypes.map(type => (
            <span className="s-dl-group" key={type}>
              <span>{DOC_LABELS[type] ?? type}</span>
              <a href={`/api/exports/${doc.id}/documents/${type}?format=PDF`} aria-label={`${DOC_LABELS[type] ?? type} — PDF yuklab olish`}>
                PDF
              </a>
              <a href={`/api/exports/${doc.id}/documents/${type}?format=DOCX`} aria-label={`${DOC_LABELS[type] ?? type} — DOCX yuklab olish`}>
                DOCX
              </a>
            </span>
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
  const days = Math.ceil((due - now) / 86_400_000);
  const date = fmtDate(task.dueDate);
  if (task.status !== 'OPEN') return { text: date, cls: '' };
  if (due < now) return { text: `${date} · muddati o‘tgan`, cls: 'bad' };
  if (days <= 1) return { text: `${date} · bugun/ertaga`, cls: 'warn' };
  return { text: date, cls: '' };
}

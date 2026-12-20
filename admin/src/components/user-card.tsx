'use client';

import { useEffect, useState } from 'react';
import { FileText, Trash2 } from 'lucide-react';
import { Alert, Empty, Modal, SkeletonTable } from './ui';
import { clientApi } from '../lib/api';
import { DOC_LABELS, fmtDate, fmtDateTime } from '../lib/format';

type Lesson = { id: string; title: string; status: string; mediaType: string; durationSeconds: number | null; createdAt: string; summary: string | null; documents: string[] };
type Task = { id: string; title: string; owner: string | null; dueDate: string | null; dueText: string | null; status: 'OPEN' | 'DONE' | 'CANCELLED' };
type Activity = { lessons: Lesson[]; tasks: Task[] };

const MEDIA: Record<string, string> = { VOICE: 'Ovozli xabar', AUDIO: 'Audio', VIDEO: 'Video', VIDEO_NOTE: 'Video xabar', IMAGE: 'Rasm', PDF: 'PDF / matn', URL: 'Havola' };
const STATUS: Record<string, { label: string; cls: string }> = {
  COMPLETED: { label: 'Tayyor', cls: 'ok' },
  PROCESSING: { label: 'Jarayonda', cls: 'info' },
  FAILED: { label: 'Xato', cls: 'danger' },
};

/** Admin view of one bot user: their materials (with generated documents) and tasks. */
export function UserCard({ user, canManage, onClose, onChanged }: { user: { id: string; fullName: string | null; telegramUsername: string | null }; canManage: boolean; onClose: () => void; onChanged: () => void }) {
  const [tab, setTab] = useState<'lessons' | 'tasks'>('lessons');
  const [data, setData] = useState<Activity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    clientApi<Activity>(`/admin/users/${user.id}/activity`)
      .then(setData)
      .catch(e => setError(e instanceof Error ? e.message : 'Yuklab bo‘lmadi'));

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  const remove = async (id: string) => {
    try {
      setBusy(true);
      setError(null);
      await clientApi(`/admin/lessons/${id}`, { method: 'DELETE' });
      setConfirmId(null);
      await load();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'O‘chirib bo‘lmadi');
    } finally {
      setBusy(false);
    }
  };

  const now = Date.now();
  return (
    <Modal wide title={user.fullName || (user.telegramUsername ? `@${user.telegramUsername}` : 'Foydalanuvchi')} description="Materiallar, tayyorlangan hujjatlar va topshiriqlar" onClose={onClose}>
      <div className="form">
        <div className="seg">
          <button className={tab === 'lessons' ? 'on' : ''} onClick={() => setTab('lessons')}>Materiallar{data ? ` · ${data.lessons.length}` : ''}</button>
          <button className={tab === 'tasks' ? 'on' : ''} onClick={() => setTab('tasks')}>Topshiriqlar{data ? ` · ${data.tasks.length}` : ''}</button>
        </div>
        {error && <Alert>{error}</Alert>}
        {!data ? (
          !error && <SkeletonTable rows={4} cols={3} />
        ) : tab === 'lessons' ? (
          data.lessons.length === 0 ? (
            <Empty title="Materiallar yo‘q" text="Foydalanuvchi hali hech narsa yubormagan." />
          ) : (
            <div className="list">
              {data.lessons.map(l => {
                const st = STATUS[l.status] ?? { label: l.status, cls: '' };
                return (
                  <div className="list-row" key={l.id}>
                    <div className="list-main">
                      <div className="cell-main">{l.title}</div>
                      <div className="cell-sub">
                        {fmtDateTime(l.createdAt)} · {MEDIA[l.mediaType] ?? l.mediaType}
                        {l.durationSeconds ? ` · ${Math.max(1, Math.round(l.durationSeconds / 60))} daq` : ''}
                      </div>
                      {l.summary && <p className="list-text">{l.summary}</p>}
                      {l.documents.length > 0 && (
                        <div className="chips" style={{ marginTop: 6 }}>
                          {l.documents.map(d => (
                            <span key={d} className="badge accent">
                              <FileText size={12} /> {DOC_LABELS[d] ?? d}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="list-side">
                      <span className={`badge ${st.cls}`}>{st.label}</span>
                      {canManage &&
                        (confirmId === l.id ? (
                          <div className="confirm-inline">
                            <button className="btn sm" onClick={() => setConfirmId(null)}>Yo‘q</button>
                            <button className="btn sm primary danger-fill" disabled={busy} onClick={() => remove(l.id)}>
                              O‘chirish
                            </button>
                          </div>
                        ) : (
                          <button className="btn sm icon danger" title="Materialni o‘chirish" aria-label="Materialni o‘chirish" onClick={() => setConfirmId(l.id)}>
                            <Trash2 size={14} />
                          </button>
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : data.tasks.length === 0 ? (
          <Empty title="Topshiriqlar yo‘q" text="Bu xodimning hujjatlaridan topshiriq ajratilmagan." />
        ) : (
          <div className="list">
            {data.tasks.map(t => {
              const overdue = t.status === 'OPEN' && t.dueDate && new Date(t.dueDate).getTime() < now;
              const st = t.status === 'DONE' ? { label: 'Bajarilgan', cls: 'ok' } : t.status === 'CANCELLED' ? { label: 'Bekor qilingan', cls: '' } : overdue ? { label: 'Muddati o‘tgan', cls: 'danger' } : { label: 'Ochiq', cls: 'warn' };
              return (
                <div className="list-row" key={t.id}>
                  <div className="list-main">
                    <div className="cell-main" style={{ fontWeight: 500 }}>{t.title}</div>
                    <div className="cell-sub">{[t.owner && `Mas’ul: ${t.owner}`, (t.dueDate ? fmtDate(t.dueDate) : t.dueText) && `Muddat: ${t.dueDate ? fmtDate(t.dueDate) : t.dueText}`].filter(Boolean).join(' · ') || '—'}</div>
                  </div>
                  <div className="list-side">
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {confirmId && <p className="muted" style={{ fontSize: 12 }}>Material bilan birga undan ajratilgan topshiriqlar va yuklangan fayl ham o‘chiriladi.</p>}
      </div>
    </Modal>
  );
}

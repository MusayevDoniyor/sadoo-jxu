'use client';

import { useEffect, useState } from 'react';
import { Check, Pencil, RefreshCw, RotateCcw } from 'lucide-react';
import { Shell } from '../../../components/shell';
import { Alert, Card, Empty, Field, Modal, PageHeader, Pager, SkeletonTable } from '../../../components/ui';
import { Select } from '../../../components/select';
import { useMe } from '../../../lib/use-me';
import { clientApi, Paged } from '../../../lib/api';
import { fmtDate } from '../../../lib/format';

type Task = {
  id: string;
  title: string;
  owner: string | null;
  dueText: string | null;
  dueDate: string | null;
  status: 'OPEN' | 'DONE' | 'CANCELLED';
  createdAt: string;
  completedAt: string | null;
  user: { fullName: string | null; unit: string | null; position: string | null; telegramUsername: string | null };
};

const FILTERS = [
  { key: 'OPEN', label: 'Ochiq' },
  { key: 'OVERDUE', label: 'Muddati o‘tgan' },
  { key: 'DONE', label: 'Bajarilgan' },
  { key: '', label: 'Barchasi' },
];

export default function TasksPage() {
  const [status, setStatus] = useState('OPEN');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<Task> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ task: Task; status: Task['status']; dueDate: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const { can } = useMe();
  const canManage = can('tasks.manage');

  const load = async (s = status, p = page) => {
    try {
      setLoading(true);
      setError(null);
      setData(await clientApi<Paged<Task>>(`/admin/tasks?status=${s}&page=${p}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Xatolik');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);

  const patch = async (id: string, body: { status?: Task['status']; dueDate?: string }) => {
    setBusyId(id);
    try {
      await clientApi(`/admin/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
      await load();
      return true;
    } catch (e) {
      const text = e instanceof Error ? e.message : 'Saqlab bo‘lmadi';
      if (edit) setModalError(text);
      else setError(text);
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const now = Date.now();
  const state = (t: Task) => {
    if (t.status === 'DONE') return { label: 'Bajarilgan', cls: 'ok' };
    if (t.status === 'CANCELLED') return { label: 'Bekor qilingan', cls: '' };
    if (t.dueDate && new Date(t.dueDate).getTime() < now) return { label: 'Muddati o‘tgan', cls: 'danger' };
    return { label: 'Ochiq', cls: 'warn' };
  };

  return (
    <Shell>
      <PageHeader
        title="Topshiriqlar"
        description="Majlis bayonnomalari va kunlik hisobotlardan avtomatik ajratilgan topshiriqlar: mas’ul, muddat, ijro holati."
        actions={
          <button className="btn" onClick={() => load()} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Yangilash
          </button>
        }
      />
      {error && <Alert>{error}</Alert>}
      <Card flush>
        <div className="toolbar">
          <div className="seg">
            {FILTERS.map(f => (
              <button
                key={f.key}
                className={status === f.key ? 'on' : ''}
                onClick={() => {
                  setStatus(f.key);
                  setPage(1);
                  void load(f.key, 1);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
          {data && <span className="count">{data.total} ta</span>}
        </div>
        {!data ? (
          loading && <SkeletonTable rows={6} cols={5} />
        ) : data.items.length === 0 ? (
          <Empty title="Topshiriqlar yo‘q" text="Bu filtr bo‘yicha hech narsa topilmadi." />
        ) : (
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr>
                  <th style={{ width: '40%' }}>Topshiriq</th>
                  <th>Mas’ul</th>
                  <th>Muddat</th>
                  <th>Kiritgan xodim</th>
                  <th>Holat</th>
                  {canManage && <th />}
                </tr>
              </thead>
              <tbody>
                {data?.items.map(t => {
                  const s = state(t);
                  return (
                    <tr key={t.id}>
                      <td className="cell-main" style={{ fontWeight: 500 }}>{t.title}</td>
                      <td>{t.owner || <span className="muted">—</span>}</td>
                      <td style={{ whiteSpace: 'nowrap', color: s.cls === 'danger' ? 'var(--danger)' : undefined, fontWeight: s.cls === 'danger' ? 600 : 400 }}>
                        {t.dueDate ? fmtDate(t.dueDate) : t.dueText || <span className="muted">—</span>}
                      </td>
                      <td>
                        <div>{t.user.fullName || (t.user.telegramUsername ? `@${t.user.telegramUsername}` : '—')}</div>
                        <div className="cell-sub">{[t.user.position, t.user.unit].filter(Boolean).join(', ')}</div>
                      </td>
                      <td>
                        <span className={`badge ${s.cls}`}>{s.label}</span>
                      </td>
                      {canManage && (
                        <td className="right">
                          {t.status === 'OPEN' ? (
                            <button className="btn sm" disabled={busyId === t.id} onClick={() => patch(t.id, { status: 'DONE' })}>
                              <Check size={14} /> Bajarildi
                            </button>
                          ) : (
                            <button className="btn sm" disabled={busyId === t.id} onClick={() => patch(t.id, { status: 'OPEN' })}>
                              <RotateCcw size={14} /> Qayta ochish
                            </button>
                          )}{' '}
                          <button
                            className="btn sm icon"
                            title="Tahrirlash"
                            aria-label="Tahrirlash"
                            onClick={() => {
                              setModalError(null);
                              setEdit({ task: t, status: t.status, dueDate: t.dueDate ? t.dueDate.slice(0, 10) : '' });
                            }}
                          >
                            <Pencil size={14} />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pager page={page} pages={data.pages} total={data.total} onPage={p => { setPage(p); void load(status, p); }} />}
      </Card>

      {edit && (
        <Modal
          title="Topshiriqni tahrirlash"
          description={edit.task.title}
          onClose={() => setEdit(null)}
          footer={
            <>
              <button className="btn" onClick={() => setEdit(null)}>Bekor qilish</button>
              <button
                className="btn primary"
                disabled={busyId === edit.task.id}
                onClick={async () => {
                  if (await patch(edit.task.id, { status: edit.status, dueDate: edit.dueDate })) setEdit(null);
                }}
              >
                Saqlash
              </button>
            </>
          }
        >
          <div className="form">
            {modalError && <Alert>{modalError}</Alert>}
            <Field label="Holat">
              <Select
                value={edit.status}
                onChange={v => setEdit({ ...edit, status: v as Task['status'] })}
                options={[
                  { value: 'OPEN', label: 'Ochiq', hint: 'Ijro davom etmoqda' },
                  { value: 'DONE', label: 'Bajarilgan' },
                  { value: 'CANCELLED', label: 'Bekor qilingan', hint: 'Eslatmalar yuborilmaydi' },
                ]}
              />
            </Field>
            <Field label="Muddat" hint="Yangi muddat belgilansa, xodimga eslatma qaytadan yuboriladi. Bo‘sh — muddatsiz.">
              <input type="date" className="input" value={edit.dueDate} onChange={e => setEdit({ ...edit, dueDate: e.target.value })} />
            </Field>
          </div>
        </Modal>
      )}
    </Shell>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { Shell } from '../../../components/shell';
import { Select } from '../../../components/select';
import { Alert, Card, Empty, PageHeader, Pager, SkeletonTable } from '../../../components/ui';
import { ActivityLog, clientApi } from '../../../lib/api';
import { ACTION_LABELS, DOC_LABELS, fmtDateTime } from '../../../lib/format';

type LogsResponse = { items: ActivityLog[]; total: number; page: number; pages: number; admins: { id: string; name: string; email: string }[]; actions: string[] };
type Filter = { action: string; adminId: string; from: string; to: string };

const EMPTY: Filter = { action: '', adminId: '', from: '', to: '' };
const tone = (a: string) => (a.includes('FAILED') || a.includes('DELETED') || a.includes('ARCHIVED') ? 'danger' : a.includes('LOGIN') ? 'info' : a.includes('UPDATED') || a.includes('ASSIGNED') || a.includes('CREATED') ? 'warn' : 'accent');

/** Short human-readable summary of a log entry's details. */
function describe(log: ActivityLog) {
  const d = (log.details ?? {}) as Record<string, unknown>;
  const parts = [d.email, d.name, d.title, d.plan, typeof d.type === 'string' ? DOC_LABELS[d.type] ?? d.type : d.type, d.status, d.dueDate, d.text && `“${String(d.text).slice(0, 80)}”`, d.sent !== undefined && `yuborildi: ${d.sent}/${d.total}`]
    .filter(v => v !== undefined && v !== null && v !== '' && v !== false)
    .map(String);
  return parts.join(' · ');
}

export default function LogsPage() {
  const [data, setData] = useState<LogsResponse | null>(null);
  const [filter, setFilter] = useState<Filter>(EMPTY);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (f: Filter, p: number) => {
    try {
      setLoading(true);
      setError(null);
      const q = new URLSearchParams({ page: String(p), ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)) });
      setData(await clientApi<LogsResponse>(`/admin/logs?${q}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Xatolik');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(filter, page);
  }, [filter, page]);

  const set = (patch: Partial<Filter>) => {
    setPage(1);
    setFilter(f => ({ ...f, ...patch }));
  };
  const active = Object.values(filter).some(Boolean);

  return (
    <Shell>
      <PageHeader
        title="Faollik jurnali"
        description="Adminlar va tizim amallari: kirishlar, o‘chirishlar, tarif, topshiriq va ruxsat o‘zgarishlari, xabar tarqatish."
        actions={
          <button className="btn" onClick={() => load(filter, page)} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Yangilash
          </button>
        }
      />
      {error && <Alert>{error}</Alert>}
      <Card flush>
        <div className="toolbar filters">
          <div className="filter">
            <Select
              value={filter.action}
              onChange={v => set({ action: v })}
              options={[{ value: '', label: 'Barcha amallar' }, ...(data?.actions ?? []).map(a => ({ value: a, label: ACTION_LABELS[a] ?? a }))]}
            />
          </div>
          <div className="filter">
            <Select
              value={filter.adminId}
              onChange={v => set({ adminId: v })}
              options={[{ value: '', label: 'Barcha adminlar' }, ...(data?.admins ?? []).map(a => ({ value: a.id, label: a.name, hint: a.email }))]}
            />
          </div>
          <input type="date" className="input date" value={filter.from} max={filter.to || undefined} onChange={e => set({ from: e.target.value })} aria-label="Sanadan" />
          <input type="date" className="input date" value={filter.to} min={filter.from || undefined} onChange={e => set({ to: e.target.value })} aria-label="Sanagacha" />
          {active && (
            <button className="btn ghost sm" onClick={() => set(EMPTY)}>
              <X size={14} /> Tozalash
            </button>
          )}
          {data && <span className="count">{data.total} ta yozuv</span>}
        </div>
        {!data ? (
          loading && <SkeletonTable rows={8} cols={4} />
        ) : data.items.length === 0 ? (
          <Empty title={active ? 'Hech narsa topilmadi' : 'Jurnal bo‘sh'} text={active ? 'Filtrlarni o‘zgartirib ko‘ring.' : 'Hali hech qanday amal qayd etilmagan.'} />
        ) : (
          <div className="table-wrap" style={{ opacity: loading ? 0.6 : 1 }}>
            <table className="t">
              <thead>
                <tr>
                  <th>Vaqt</th>
                  <th>Amal</th>
                  <th>Kim</th>
                  <th>Tafsilot</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map(log => (
                  <tr key={log.id}>
                    <td className="muted" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(log.createdAt)}</td>
                    <td>
                      <span className={`badge ${tone(log.action)}`}>{ACTION_LABELS[log.action] ?? log.action}</span>
                    </td>
                    <td>
                      {log.admin ? (
                        <>
                          <div className="cell-main">{log.admin.name}</div>
                          <div className="cell-sub">{log.admin.email}</div>
                        </>
                      ) : (
                        <span className="muted">Tizim / bot</span>
                      )}
                    </td>
                    <td>
                      <div>{describe(log) || log.entity}</div>
                      {log.ip && <div className="cell-sub mono">IP {log.ip}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pager page={page} pages={data.pages} total={data.total} onPage={setPage} />}
      </Card>
    </Shell>
  );
}

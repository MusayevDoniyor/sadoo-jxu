'use client';

import { useEffect, useState } from 'react';
import { Ban, CheckCircle2, RefreshCw } from 'lucide-react';
import { Shell } from '../../../components/shell';
import { Alert, Card, Empty, PageHeader, SkeletonTable } from '../../../components/ui';
import { useMe } from '../../../lib/use-me';
import { clientApi } from '../../../lib/api';
import { fmtDate, LANG_LABELS } from '../../../lib/format';

type Group = {
  id: string;
  chatId: string;
  title: string;
  isActive: boolean;
  botPresent: boolean;
  language: string;
  deliverDocs: string;
  whoCanUse: string;
  groupReminders: boolean;
  createdAt: string;
  members: number;
  materials: number;
  openTasks: number;
};

export default function GroupsPage() {
  const [items, setItems] = useState<Group[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { can } = useMe();
  const canManage = can('users.manage');

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      setItems(await clientApi<Group[]>('/admin/groups'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Xatolik');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);

  const toggle = async (g: Group) => {
    setBusyId(g.id);
    try {
      await clientApi(`/admin/groups/${g.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !g.isActive }) });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Saqlab bo‘lmadi');
    } finally {
      setBusyId(null);
    }
  };

  const status = (g: Group) => {
    if (!g.isActive) return { label: 'Bloklangan', cls: 'danger' };
    if (!g.botPresent) return { label: 'Bot chiqarilgan', cls: '' };
    return { label: 'Faol', cls: 'ok' };
  };

  return (
    <Shell>
      <PageHeader
        title="Guruhlar"
        description="Bot qo‘shilgan Telegram guruhlari (bo‘lim chatlari). Bot guruhda faqat buyruq bilan chaqirilganda ishlaydi; bloklangan guruhda umuman javob bermaydi."
        actions={
          <button className="btn" onClick={() => load()} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Yangilash
          </button>
        }
      />
      {error && <Alert>{error}</Alert>}
      <Card flush>
        {!items ? (
          loading && <SkeletonTable rows={5} cols={6} />
        ) : items.length === 0 ? (
          <Empty title="Guruhlar yo‘q" text="Botni Telegram guruhiga qo‘shing — guruh shu yerda paydo bo‘ladi." />
        ) : (
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr>
                  <th style={{ width: '30%' }}>Guruh</th>
                  <th>Sozlamalar</th>
                  <th className="right">A’zolar</th>
                  <th className="right">Materiallar</th>
                  <th className="right">Ochiq topshiriqlar</th>
                  <th>Holat</th>
                  {canManage && <th />}
                </tr>
              </thead>
              <tbody>
                {items.map(g => {
                  const s = status(g);
                  return (
                    <tr key={g.id}>
                      <td>
                        <div className="cell-main" style={{ fontWeight: 500 }}>{g.title}</div>
                        <div className="cell-sub">ID {g.chatId} · qo‘shilgan {fmtDate(g.createdAt)}</div>
                      </td>
                      <td>
                        <div>{LANG_LABELS[g.language] ?? g.language} · fayllar {g.deliverDocs === 'group' ? 'guruhga' : 'shaxsiy chatga'}</div>
                        <div className="cell-sub">
                          {g.whoCanUse === 'admins' ? 'faqat adminlar' : 'barcha a’zolar'} · eslatmalar {g.groupReminders ? 'guruhda' : 'faqat shaxsiy'}
                        </div>
                      </td>
                      <td className="right">{g.members}</td>
                      <td className="right">{g.materials}</td>
                      <td className="right">{g.openTasks}</td>
                      <td>
                        <span className={`badge ${s.cls}`}>{s.label}</span>
                      </td>
                      {canManage && (
                        <td className="right">
                          <button className="btn sm" disabled={busyId === g.id} onClick={() => toggle(g)}>
                            {g.isActive ? (
                              <>
                                <Ban size={14} /> Bloklash
                              </>
                            ) : (
                              <>
                                <CheckCircle2 size={14} /> Faollashtirish
                              </>
                            )}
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
      </Card>
    </Shell>
  );
}

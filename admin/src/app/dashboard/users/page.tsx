'use client';

import { useEffect, useState } from 'react';
import { Search, RefreshCw, Settings2, Award, Trash2, Eye } from 'lucide-react';
import { Shell } from '../../../components/shell';
import { Alert, Card, CheckGrid, Empty, Field, Modal, PageHeader, Pager, SkeletonTable, Toggle } from '../../../components/ui';
import { Select } from '../../../components/select';
import { UserCard } from '../../../components/user-card';
import { useMe } from '../../../lib/use-me';
import { Catalog, clientApi, Paged, Plan } from '../../../lib/api';
import { fmtDate, fmtMoney, initials, LANG_LABELS } from '../../../lib/format';

type User = {
  id: string;
  fullName: string | null;
  phone: string | null;
  telegramUsername: string | null;
  position: string | null;
  unit: string | null;
  language: string;
  isActive: boolean;
  extraFeatures: string[];
  createdAt: string;
  subscriptions: { expiresAt: string | null; plan: { slug: string; name: string } }[];
  _count: { lessons: number; tasks: number };
};

export default function UsersPage() {
  const [data, setData] = useState<Paged<User> | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assignFor, setAssignFor] = useState<User | null>(null);
  const [assign, setAssign] = useState({ planSlug: '', durationDays: '' });
  const [editFor, setEditFor] = useState<User | null>(null);
  const [deleteFor, setDeleteFor] = useState<User | null>(null);
  const [viewFor, setViewFor] = useState<User | null>(null);
  const { can } = useMe();
  const canManage = can('users.manage');
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const load = async (p = page, q = search) => {
    try {
      setLoading(true);
      setError(null);
      setData(await clientApi<Paged<User>>(`/admin/users?page=${p}&search=${encodeURIComponent(q)}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yuklab bo‘lmadi');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(1, '');
    clientApi<Plan[]>('/admin/plans').then(setPlans).catch(() => setPlans([]));
    clientApi<Catalog>('/admin/catalog').then(setCatalog).catch(() => null);
  }, []);

  const submit = async (fn: () => Promise<unknown>, close: () => void) => {
    try {
      setBusy(true);
      setModalError(null);
      await fn();
      close();
      await load();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      setBusy(false);
    }
  };

  const activePlans = plans.filter(p => p.isActive);

  return (
    <Shell>
      <PageHeader
        title="Foydalanuvchilar"
        description="Botdan foydalanuvchi xodimlar: tarif biriktirish, qo‘shimcha ruxsatlar, lavozim va bloklash."
        actions={
          <button className="btn" onClick={() => load()} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Yangilash
          </button>
        }
      />
      {error && <Alert>{error}</Alert>}

      <Card flush>
        <form
          className="toolbar"
          onSubmit={e => {
            e.preventDefault();
            setPage(1);
            void load(1, search);
          }}
        >
          <div className="input-icon grow">
            <Search size={16} />
            <input className="input" placeholder="Ism, telefon, @username yoki bo‘linma" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button className="btn" type="submit">Qidirish</button>
          {data && <span className="count">{data.total} ta foydalanuvchi</span>}
        </form>

        {!data ? (
          loading && <SkeletonTable rows={5} cols={7} avatar />
        ) : data.items.length === 0 ? (
          <Empty title="Hech kim topilmadi" text="Qidiruv so‘zini o‘zgartirib ko‘ring." />
        ) : (
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr>
                  <th>Foydalanuvchi</th>
                  <th>Lavozim / bo‘linma</th>
                  <th>Tarif</th>
                  <th className="num">Materiallar</th>
                  <th className="num">Topshiriqlar</th>
                  <th>Holat</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data?.items.map(u => {
                  const sub = u.subscriptions[0];
                  return (
                    <tr key={u.id}>
                      <td>
                        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                          <div className="avatar">{initials(u.fullName || u.telegramUsername)}</div>
                          <div>
                            <div className="cell-main">{u.fullName || '—'}</div>
                            <div className="cell-sub">
                              {[u.telegramUsername && `@${u.telegramUsername}`, u.phone, LANG_LABELS[u.language]].filter(Boolean).join(' · ')}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div>{u.position || <span className="muted">—</span>}</div>
                        <div className="cell-sub">{u.unit}</div>
                      </td>
                      <td>
                        <span className={`badge ${sub ? 'accent' : ''}`}>{sub?.plan.name ?? 'Standart'}</span>
                        <div className="cell-sub">
                          {sub?.expiresAt ? `${fmtDate(sub.expiresAt)} gacha` : ''}
                          {u.extraFeatures.length > 0 ? ` +${u.extraFeatures.length} ruxsat` : ''}
                        </div>
                      </td>
                      <td className="num">{u._count.lessons}</td>
                      <td className="num">{u._count.tasks}</td>
                      <td>
                        <span className={`badge ${u.isActive ? 'ok' : 'danger'}`}>{u.isActive ? 'Faol' : 'Bloklangan'}</span>
                      </td>
                      <td className="right">
                        <button className="btn sm" onClick={() => setViewFor(u)}>
                          <Eye size={14} /> Ko‘rish
                        </button>{' '}
                        {canManage && (
                          <>
                            <button className="btn sm" onClick={() => { setModalError(null); setAssign({ planSlug: activePlans[0]?.slug ?? '', durationDays: '' }); setAssignFor(u); }}>
                              <Award size={14} /> Tarif
                            </button>{' '}
                            <button className="btn sm icon" onClick={() => { setModalError(null); setEditFor({ ...u }); }} title="Sozlash" aria-label="Sozlash">
                              <Settings2 size={14} />
                            </button>{' '}
                            <button className="btn sm icon danger" onClick={() => { setModalError(null); setConfirmText(''); setDeleteFor(u); }} title="O‘chirish" aria-label="O‘chirish">
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pager page={page} pages={data.pages} total={data.total} onPage={p => { setPage(p); void load(p); }} />}
      </Card>

      {viewFor && <UserCard user={viewFor} canManage={canManage} onClose={() => setViewFor(null)} onChanged={() => load()} />}

      {deleteFor && (
        <Modal
          title="Foydalanuvchini o‘chirish"
          description={deleteFor.fullName || deleteFor.telegramUsername || deleteFor.id}
          onClose={() => setDeleteFor(null)}
          footer={
            <>
              <button className="btn" onClick={() => setDeleteFor(null)}>Bekor qilish</button>
              <button
                className="btn primary danger-fill"
                disabled={busy || confirmText.trim().toUpperCase() !== 'OCHIRISH'}
                onClick={() => submit(() => clientApi(`/admin/users/${deleteFor.id}`, { method: 'DELETE' }), () => setDeleteFor(null))}
              >
                <Trash2 size={14} /> Butunlay o‘chirish
              </button>
            </>
          }
        >
          <div className="form">
            {modalError && <Alert>{modalError}</Alert>}
            <Alert>
              Foydalanuvchi bilan birga uning <b>{deleteFor._count.lessons} ta materiali</b>, <b>{deleteFor._count.tasks} ta topshirig‘i</b>, obunalari va yuklangan fayllari ham o‘chiriladi. Bu amalni qaytarib bo‘lmaydi.
              Vaqtincha to‘xtatish uchun o‘chirish o‘rniga «Sozlash» orqali bloklang.
            </Alert>
            <Field label="Tasdiqlash uchun OCHIRISH deb yozing">
              <input className="input" value={confirmText} onChange={e => setConfirmText(e.target.value)} autoComplete="off" />
            </Field>
          </div>
        </Modal>
      )}

      {assignFor && (
        <Modal
          title="Tarif biriktirish"
          description={assignFor.fullName || assignFor.telegramUsername || assignFor.id}
          onClose={() => setAssignFor(null)}
          footer={
            <>
              <button className="btn" onClick={() => setAssignFor(null)}>Bekor qilish</button>
              <button
                className="btn primary"
                disabled={busy || !assign.planSlug}
                onClick={() =>
                  submit(
                    () => clientApi(`/admin/users/${assignFor.id}/assign-plan`, { method: 'POST', body: JSON.stringify({ planSlug: assign.planSlug, ...(assign.durationDays !== '' ? { durationDays: Number(assign.durationDays) } : {}) }) }),
                    () => setAssignFor(null),
                  )
                }
              >
                Biriktirish
              </button>
            </>
          }
        >
          <div className="form">
            {modalError && <Alert>{modalError}</Alert>}
            <Field label="Tarif">
              <Select
                value={assign.planSlug}
                onChange={v => setAssign({ ...assign, planSlug: v })}
                options={activePlans.map(p => ({ value: p.slug, label: p.name, hint: `${Number(p.price) === 0 ? 'Bepul' : fmtMoney(p.price)} · ${p.durationDays} kun` }))}
              />
            </Field>
            <Field label="Muddat (kun)" hint="Bo‘sh qoldirilsa — tarifning standart muddati. 0 — muddatsiz.">
              <input type="number" min={0} className="input" value={assign.durationDays} onChange={e => setAssign({ ...assign, durationDays: e.target.value })} />
            </Field>
            <p className="muted" style={{ fontSize: 12 }}>Joriy faol obuna yakunlanadi va yangisi boshlanadi.</p>
          </div>
        </Modal>
      )}

      {editFor && (
        <Modal
          wide
          title={editFor.fullName || 'Foydalanuvchi'}
          description="Profil, til va tarifdan tashqari qo‘shimcha ruxsatlar"
          onClose={() => setEditFor(null)}
          footer={
            <>
              <button className="btn" onClick={() => setEditFor(null)}>Bekor qilish</button>
              <button
                className="btn primary"
                disabled={busy}
                onClick={() =>
                  submit(
                    () => clientApi(`/admin/users/${editFor.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: editFor.isActive, extraFeatures: editFor.extraFeatures, position: editFor.position ?? '', unit: editFor.unit ?? '', language: editFor.language }) }),
                    () => setEditFor(null),
                  )
                }
              >
                Saqlash
              </button>
            </>
          }
        >
          <div className="form">
            {modalError && <Alert>{modalError}</Alert>}
            <div className="grid g-3">
              <Field label="Lavozim">
                <input className="input" value={editFor.position ?? ''} onChange={e => setEditFor({ ...editFor, position: e.target.value })} />
              </Field>
              <Field label="Bo‘linma">
                <input className="input" value={editFor.unit ?? ''} onChange={e => setEditFor({ ...editFor, unit: e.target.value })} />
              </Field>
              <Field label="Bot tili">
                <Select value={editFor.language} onChange={v => setEditFor({ ...editFor, language: v })} options={Object.entries(LANG_LABELS).map(([k, v]) => ({ value: k, label: v }))} />
              </Field>
            </div>
            <div className="form-section">
              <h3>Qo‘shimcha ruxsatlar</h3>
              <CheckGrid options={catalog?.features ?? []} value={editFor.extraFeatures} onChange={v => setEditFor({ ...editFor, extraFeatures: v })} />
            </div>
            <Toggle label="Hisob faol" hint="O‘chirilsa, foydalanuvchi botdan foydalana olmaydi" checked={editFor.isActive} onChange={v => setEditFor({ ...editFor, isActive: v })} />
          </div>
        </Modal>
      )}
    </Shell>
  );
}

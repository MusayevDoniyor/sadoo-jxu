'use client';

import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Shell } from '../../../components/shell';
import { Alert, Card, CheckGrid, Field, Modal, PageHeader, Sk, Toggle } from '../../../components/ui';
import { Select } from '../../../components/select';
import { useMe } from '../../../lib/use-me';
import { Catalog, clientApi } from '../../../lib/api';
import { fmtDateTime, initials } from '../../../lib/format';

type AdminRow = { id: string; email: string; name: string; role: 'ADMIN' | 'SUPER_ADMIN'; permissions: string[]; isActive: boolean; lastLoginAt: string | null };
type Draft = { id?: string; email: string; name: string; password: string; role: 'ADMIN' | 'SUPER_ADMIN'; permissions: string[]; isActive: boolean };

export default function AdminsPage() {
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [removing, setRemoving] = useState<AdminRow | null>(null);
  const { me } = useMe();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const load = async () => {
    try {
      const [a, c] = await Promise.all([clientApi<AdminRow[]>('/admin/admins'), clientApi<Catalog>('/admin/catalog')]);
      setAdmins(a);
      setCatalog(c);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Xatolik');
    } finally {
      setLoaded(true);
    }
  };
  useEffect(() => {
    void load();
  }, []);

  const save = async () => {
    if (!draft) return;
    try {
      setBusy(true);
      setFormError(null);
      if (draft.id) {
        await clientApi(`/admin/admins/${draft.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ name: draft.name, role: draft.role, permissions: draft.permissions, isActive: draft.isActive, ...(draft.password ? { password: draft.password } : {}) }),
        });
      } else {
        await clientApi('/admin/admins', { method: 'POST', body: JSON.stringify({ email: draft.email, name: draft.name, password: draft.password, role: draft.role, permissions: draft.permissions }) });
      }
      setDraft(null);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      setBusy(false);
    }
  };

  const permLabel = (k: string) => catalog?.adminPermissions.find(p => p.key === k)?.label ?? k;
  const open = (d: Draft) => {
    setFormError(null);
    setDraft(d);
  };

  return (
    <Shell>
      <PageHeader
        title="Adminlar va rollar"
        description="Super admin barcha bo‘limlarga kira oladi. Admin faqat belgilangan ruxsatlar doirasida ishlaydi. Har bir amal jurnalga yoziladi."
        actions={
          <button className="btn primary" onClick={() => open({ email: '', name: '', password: '', role: 'ADMIN', permissions: ['dashboard.view', 'users.view'], isActive: true })}>
            <Plus size={14} /> Yangi admin
          </button>
        }
      />
      {error && <Alert>{error}</Alert>}
      <Card flush>
        <div className="table-wrap">
          <table className="t">
            <thead>
              <tr>
                <th>Admin</th>
                <th>Rol</th>
                <th style={{ width: '38%' }}>Ruxsatlar</th>
                <th>Oxirgi kirish</th>
                <th>Holat</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {!loaded &&
                [0, 1, 2].map(r => (
                  <tr key={`sk${r}`}>
                    {[0, 1, 2, 3, 4, 5].map(c => (
                      <td key={c}>
                        <Sk w={c === 0 ? '70%' : '55%'} />
                      </td>
                    ))}
                  </tr>
                ))}
              {admins.map(a => (
                <tr key={a.id}>
                  <td>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <div className="avatar">{initials(a.name)}</div>
                      <div>
                        <div className="cell-main">{a.name}</div>
                        <div className="cell-sub">{a.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${a.role === 'SUPER_ADMIN' ? 'info' : ''}`}>{a.role === 'SUPER_ADMIN' ? 'Super admin' : 'Admin'}</span>
                  </td>
                  <td>
                    {a.role === 'SUPER_ADMIN' ? (
                      <span className="muted">Barcha ruxsatlar</span>
                    ) : (
                      <div className="chips">
                        {a.permissions.map(p => (
                          <span key={p} className="badge">{permLabel(p)}</span>
                        ))}
                        {a.permissions.length === 0 && <span className="muted">—</span>}
                      </div>
                    )}
                  </td>
                  <td className="muted" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(a.lastLoginAt)}</td>
                  <td>
                    <span className={`badge ${a.isActive ? 'ok' : 'danger'}`}>{a.isActive ? 'Faol' : 'Bloklangan'}</span>
                  </td>
                  <td className="right">
                    <button className="btn sm" onClick={() => open({ ...a, password: '' })}>
                      <Pencil size={14} /> Tahrirlash
                    </button>
                    {me && me.id !== a.id && (
                      <>
                        {' '}
                        <button className="btn sm icon danger" title="O‘chirish" aria-label="O‘chirish" onClick={() => { setFormError(null); setRemoving(a); }}>
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {removing && (
        <Modal
          title="Adminni o‘chirish"
          description={`${removing.name} · ${removing.email}`}
          onClose={() => setRemoving(null)}
          footer={
            <>
              <button className="btn" onClick={() => setRemoving(null)}>Bekor qilish</button>
              <button
                className="btn primary danger-fill"
                disabled={busy}
                onClick={async () => {
                  try {
                    setBusy(true);
                    setFormError(null);
                    await clientApi(`/admin/admins/${removing.id}`, { method: 'DELETE' });
                    setRemoving(null);
                    await load();
                  } catch (err) {
                    setFormError(err instanceof Error ? err.message : 'O‘chirib bo‘lmadi');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Trash2 size={14} /> O‘chirish
              </button>
            </>
          }
        >
          <div className="form">
            {formError && <Alert>{formError}</Alert>}
            <p>Admin tizimga kira olmaydi. Uning jurnaldagi amallari tarix sifatida saqlanib qoladi. Vaqtincha to‘xtatish uchun «Tahrirlash» orqali bloklash kifoya.</p>
          </div>
        </Modal>
      )}

      {draft && (
        <Modal
          wide
          title={draft.id ? `Adminni tahrirlash: ${draft.name}` : 'Yangi admin'}
          onClose={() => setDraft(null)}
          footer={
            <>
              <button className="btn" onClick={() => setDraft(null)}>Bekor qilish</button>
              <button className="btn primary" onClick={save} disabled={busy || !draft.email || !draft.name || (!draft.id && draft.password.length < 8)}>
                {busy ? 'Saqlanmoqda…' : 'Saqlash'}
              </button>
            </>
          }
        >
          <div className="form">
            {formError && <Alert>{formError}</Alert>}
            <div className="grid g-2">
              <Field label="Email">
                <input type="email" className="input" value={draft.email} disabled={!!draft.id} onChange={e => setDraft({ ...draft, email: e.target.value })} />
              </Field>
              <Field label="Ism">
                <input className="input" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} />
              </Field>
              <Field label={draft.id ? 'Yangi parol' : 'Parol'} hint={draft.id ? 'O‘zgartirmaslik uchun bo‘sh qoldiring' : 'Kamida 8 belgi'}>
                <input type="password" className="input" value={draft.password} onChange={e => setDraft({ ...draft, password: e.target.value })} autoComplete="new-password" />
              </Field>
              <Field label="Rol">
                <Select
                  value={draft.role}
                  onChange={v => setDraft({ ...draft, role: v as Draft['role'] })}
                  options={[
                    { value: 'ADMIN', label: 'Admin', hint: 'Faqat belgilangan ruxsatlar' },
                    { value: 'SUPER_ADMIN', label: 'Super admin', hint: 'To‘liq huquq' },
                  ]}
                />
              </Field>
            </div>
            {draft.role === 'ADMIN' && (
              <div className="form-section">
                <h3>Ruxsatlar</h3>
                <CheckGrid showKey options={catalog?.adminPermissions ?? []} value={draft.permissions} onChange={v => setDraft({ ...draft, permissions: v })} />
              </div>
            )}
            {draft.id && <Toggle label="Hisob faol" hint="O‘chirilsa, admin tizimga kira olmaydi" checked={draft.isActive} onChange={v => setDraft({ ...draft, isActive: v })} />}
          </div>
        </Modal>
      )}
    </Shell>
  );
}

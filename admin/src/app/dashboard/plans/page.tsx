'use client';

import { useEffect, useState } from 'react';
import { Plus, RefreshCw, Pencil, Trash2 } from 'lucide-react';
import { Shell } from '../../../components/shell';
import { Alert, CheckGrid, Empty, Field, Modal, PageHeader, SkeletonCard, Toggle } from '../../../components/ui';
import { Catalog, clientApi, Plan } from '../../../lib/api';
import { fmtMoney } from '../../../lib/format';

type Draft = Omit<Plan, 'id' | '_count'> & { id?: string };

const empty: Draft = {
  slug: '',
  name: '',
  description: '',
  i18n: { en: { name: '' }, ru: { name: '' } },
  price: 0,
  yearlyPrice: null,
  durationDays: 30,
  mediaMinutesLimit: 60,
  youtubeLinksLimit: 0,
  conversationsLimit: 20,
  documentsLimit: 10,
  features: [],
  hasWatermark: true,
  aiModel: 'gemini-2.5-flash',
  isActive: true,
  isPublic: true,
  sortOrder: 0,
};

export default function PlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<Plan | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const [p, c] = await Promise.all([clientApi<Plan[]>('/admin/plans'), clientApi<Catalog>('/admin/catalog')]);
      setPlans(p);
      setCatalog(c);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yuklab bo‘lmadi');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => draft && setDraft({ ...draft, [key]: value });
  const setName = (lang: 'en' | 'ru', name: string) => draft && setDraft({ ...draft, i18n: { ...draft.i18n, [lang]: { ...draft.i18n?.[lang], name } } });

  const save = async () => {
    if (!draft) return;
    const id = draft.id;
    // Explicit whitelist: the API rejects unknown fields (createdAt, _count, …)
    const payload = {
      ...(id ? {} : { slug: draft.slug }),
      name: draft.name,
      description: draft.description || undefined,
      i18n: draft.i18n ?? undefined,
      price: Number(draft.price),
      yearlyPrice: draft.yearlyPrice === null || draft.yearlyPrice === '' ? undefined : Number(draft.yearlyPrice),
      durationDays: Number(draft.durationDays),
      mediaMinutesLimit: Number(draft.mediaMinutesLimit),
      youtubeLinksLimit: Number(draft.youtubeLinksLimit),
      conversationsLimit: Number(draft.conversationsLimit),
      documentsLimit: Number(draft.documentsLimit),
      features: draft.features,
      hasWatermark: draft.hasWatermark,
      aiModel: draft.aiModel,
      isActive: draft.isActive,
      isPublic: draft.isPublic,
      sortOrder: Number(draft.sortOrder),
    };
    try {
      setSaving(true);
      setFormError(null);
      await clientApi(id ? `/admin/plans/${id}` : '/admin/plans', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
      setDraft(null);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Saqlab bo‘lmadi');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p: Plan) => {
    try {
      setSaving(true);
      setNotice(null);
      const r = await clientApi<{ archived?: boolean }>(`/admin/plans/${p.id}`, { method: 'DELETE' });
      setNotice(r.archived ? `“${p.name}” tarifida obunachilar bor, shuning uchun u arxivlandi (nofaol).` : `“${p.name}” tarifi o‘chirildi.`);
      setRemoving(null);
      await load();
    } catch (err) {
      setRemoving(null);
      setError(err instanceof Error ? err.message : 'O‘chirib bo‘lmadi');
    } finally {
      setSaving(false);
    }
  };

  const featureLabel = (k: string) => catalog?.features.find(f => f.key === k)?.label ?? k;
  const open = (p?: Plan) => {
    setFormError(null);
    setDraft(p ? { ...p, i18n: { en: { ...p.i18n?.en }, ru: { ...p.i18n?.ru } } } : { ...empty });
  };

  return (
    <Shell>
      <PageHeader
        title="Tariflar"
        description="Narx, limit va har bir tarifda ochiq funksiyalar. O‘zgarishlar botda darhol kuchga kiradi."
        actions={
          <>
            <button className="btn" onClick={load} disabled={loading}>
              <RefreshCw size={14} className={loading ? 'spin' : ''} /> Yangilash
            </button>
            <button className="btn primary" onClick={() => open()}>
              <Plus size={14} /> Yangi tarif
            </button>
          </>
        }
      />
      {error && <Alert>{error}</Alert>}
      {notice && <Alert kind="ok">{notice}</Alert>}
      {!loading && !error && plans.length === 0 && <Empty title="Tariflar yo‘q" text="Birinchi tarifni yarating." />}
      {loading && plans.length === 0 && (
        <div className="grid g-3">
          {[0, 1, 2].map(i => (
            <SkeletonCard key={i} lines={6} height={380} />
          ))}
        </div>
      )}

      <div className="grid g-3">
        {plans.map(p => (
          <article key={p.id} className="card plan" style={{ opacity: p.isActive ? 1 : 0.65 }}>
            <div className="plan-top">
              <div className="plan-name">
                <h3>{p.name}</h3>
                <span className={`badge ${p.isActive ? 'ok' : ''}`}>{p.isActive ? 'Faol' : 'Nofaol'}</span>
              </div>
              <div className="plan-alt">
                {p.slug} · {p.i18n?.en?.name || '—'} · {p.i18n?.ru?.name || '—'}
              </div>
              <div className="plan-price">
                {Number(p.price) === 0 ? 'Bepul' : fmtMoney(p.price)} <small>/ {p.durationDays} kun</small>
              </div>
            </div>
            <div className="plan-limits">
              <div><b>{p.mediaMinutesLimit}</b><span>daqiqa media</span></div>
              <div><b>{p.documentsLimit > 0 ? p.documentsLimit : '∞'}</b><span>hujjat / oy</span></div>
              <div><b>{p.conversationsLimit}</b><span>savol / oy</span></div>
              <div><b>{p._count?.subscriptions ?? 0}</b><span>obuna</span></div>
            </div>
            <div className="plan-feats">
              <div className="chips">
                {p.features.map(f => (
                  <span key={f} className="badge accent">{featureLabel(f)}</span>
                ))}
                {p.features.length === 0 && <span className="muted">Funksiyalar yo‘q</span>}
              </div>
            </div>
            <div className="plan-foot">
              <span className="muted" style={{ fontSize: 12 }}>{p.hasWatermark ? 'Watermark bilan' : 'Watermarksiz'}</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn sm danger icon" onClick={() => setRemoving(p)} title="O‘chirish" aria-label="O‘chirish">
                  <Trash2 size={14} />
                </button>
                <button className="btn sm" onClick={() => open(p)}>
                  <Pencil size={14} /> Tahrirlash
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {removing && (
        <Modal
          title="Tarifni o‘chirish"
          description={removing.name}
          onClose={() => setRemoving(null)}
          footer={
            <>
              <button className="btn" onClick={() => setRemoving(null)}>Bekor qilish</button>
              <button className="btn primary danger-fill" disabled={saving} onClick={() => remove(removing)}>
                {saving ? 'O‘chirilmoqda…' : 'O‘chirish'}
              </button>
            </>
          }
        >
          <p>Tarifda obunachilar bo‘lsa, u o‘chirilmaydi — arxivlanadi (nofaol bo‘ladi) va mavjud obunalar saqlanadi.</p>
        </Modal>
      )}

      {draft && (
        <Modal
          wide
          title={draft.id ? `Tarifni tahrirlash: ${draft.name}` : 'Yangi tarif'}
          description="Narx so‘mda. Hujjatlar limiti 0 bo‘lsa — cheksiz."
          onClose={() => setDraft(null)}
          footer={
            <>
              <button className="btn" onClick={() => setDraft(null)}>Bekor qilish</button>
              <button className="btn primary" onClick={save} disabled={saving || !draft.name || !draft.slug}>
                {saving ? 'Saqlanmoqda…' : 'Saqlash'}
              </button>
            </>
          }
        >
          <div className="form">
            {formError && <Alert>{formError}</Alert>}
            <div className="form-section">
              <h3>Asosiy</h3>
              <div className="grid g-2">
                <Field label="Kod (slug)" hint="A–Z, 0–9, _. Keyin o‘zgartirilmaydi.">
                  <input className="input" value={draft.slug} disabled={!!draft.id} onChange={e => set('slug', e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''))} />
                </Field>
                <Field label="Nomi (o‘zbekcha)">
                  <input className="input" value={draft.name} onChange={e => set('name', e.target.value)} />
                </Field>
                <Field label="Nomi (inglizcha)">
                  <input className="input" value={draft.i18n?.en?.name ?? ''} onChange={e => setName('en', e.target.value)} />
                </Field>
                <Field label="Nomi (ruscha)">
                  <input className="input" value={draft.i18n?.ru?.name ?? ''} onChange={e => setName('ru', e.target.value)} />
                </Field>
              </div>
              <Field label="Tavsif">
                <input className="input" value={draft.description ?? ''} onChange={e => set('description', e.target.value)} />
              </Field>
            </div>

            <div className="form-section">
              <h3>Narx va muddat</h3>
              <div className="grid g-3">
                <Field label="Narx (so‘m)">
                  <input type="number" min={0} step={1000} className="input" value={Number(draft.price)} onChange={e => set('price', Number(e.target.value))} />
                </Field>
                <Field label="Yillik narx" hint="Ixtiyoriy">
                  <input type="number" min={0} step={1000} className="input" value={draft.yearlyPrice === null ? '' : Number(draft.yearlyPrice)} onChange={e => set('yearlyPrice', e.target.value === '' ? null : Number(e.target.value))} />
                </Field>
                <Field label="Muddat (kun)">
                  <input type="number" min={1} className="input" value={draft.durationDays} onChange={e => set('durationDays', Number(e.target.value))} />
                </Field>
              </div>
            </div>

            <div className="form-section">
              <h3>Oylik limitlar</h3>
              <div className="grid g-3">
                <Field label="Media (daqiqa)">
                  <input type="number" min={0} className="input" value={draft.mediaMinutesLimit} onChange={e => set('mediaMinutesLimit', Number(e.target.value))} />
                </Field>
                <Field label="Hujjatlar" hint="0 = cheksiz">
                  <input type="number" min={0} className="input" value={draft.documentsLimit} onChange={e => set('documentsLimit', Number(e.target.value))} />
                </Field>
                <Field label="Savollar">
                  <input type="number" min={0} className="input" value={draft.conversationsLimit} onChange={e => set('conversationsLimit', Number(e.target.value))} />
                </Field>
              </div>
            </div>

            <div className="form-section">
              <h3>Funksiyalar</h3>
              <CheckGrid options={catalog?.features ?? []} value={draft.features} onChange={v => set('features', v)} />
            </div>

            <div className="form-section">
              <h3>Holat</h3>
              <div>
                <Toggle label="Faol" hint="Nofaol tarifni biriktirib bo‘lmaydi" checked={draft.isActive} onChange={v => set('isActive', v)} />
                <Toggle label="Ommaviy" hint="Tariflar ro‘yxatida ko‘rinadi" checked={draft.isPublic} onChange={v => set('isPublic', v)} />
                <Toggle label="Watermark" hint="Eksport qilingan hujjatlarda brend belgisi" checked={draft.hasWatermark} onChange={v => set('hasWatermark', v)} />
              </div>
              <div className="grid g-2">
                <Field label="AI model">
                  <input className="input" value={draft.aiModel} onChange={e => set('aiModel', e.target.value)} />
                </Field>
                <Field label="Tartib raqami">
                  <input type="number" className="input" value={draft.sortOrder} onChange={e => set('sortOrder', Number(e.target.value))} />
                </Field>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </Shell>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { Shell } from '../../../components/shell';
import { Alert, Card, Field, PageHeader, SkeletonCard, Toggle } from '../../../components/ui';
import { Select } from '../../../components/select';
import { clientApi, Plan, SystemSettings } from '../../../lib/api';

export default function SystemPage() {
  const [s, setS] = useState<SystemSettings | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);

  useEffect(() => {
    clientApi<SystemSettings>('/admin/system').then(setS).catch(e => setMsg({ kind: 'danger', text: e.message }));
    clientApi<Plan[]>('/admin/plans').then(setPlans).catch(() => setPlans([]));
  }, []);

  const save = async () => {
    if (!s) return;
    try {
      setSaving(true);
      setMsg(null);
      const updated = await clientApi<SystemSettings>('/admin/system', {
        method: 'POST',
        body: JSON.stringify({
          maintenanceMode: s.maintenanceMode,
          registrationEnabled: s.registrationEnabled,
          botEnabled: s.botEnabled,
          defaultPlanSlug: s.defaultPlanSlug,
          referralBonusAmount: Number(s.referralBonusAmount),
          maxFileSizeMB: Number(s.maxFileSizeMB),
          mediaRetentionMonths: Number(s.mediaRetentionMonths),
        }),
      });
      setS(updated);
      setMsg({ kind: 'ok', text: 'Sozlamalar saqlandi. Bot 30 soniya ichida yangi qiymatlarni oladi.' });
    } catch (e) {
      setMsg({ kind: 'danger', text: e instanceof Error ? e.message : 'Saqlab bo‘lmadi' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Shell>
      <PageHeader
        title="Sozlamalar"
        description="Botning ishlash rejimi, ro‘yxatdan o‘tish, standart tarif va saqlash siyosati."
        actions={
          <button className="btn primary" onClick={save} disabled={!s || saving}>
            <Save size={14} /> {saving ? 'Saqlanmoqda…' : 'Saqlash'}
          </button>
        }
      />
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      {!s && !msg && (
        <div className="grid g-2">
          {[0, 1].map(i => (
            <SkeletonCard key={i} lines={5} height={260} />
          ))}
        </div>
      )}
      {s && (
        <div className="grid g-2">
          <Card title="Bot holati" description="Darhol barcha foydalanuvchilarga ta’sir qiladi">
            <Toggle label="Bot yoqilgan" hint="O‘chirilsa, bot faqat texnik ishlar haqida xabar beradi" checked={s.botEnabled} onChange={v => setS({ ...s, botEnabled: v })} />
            <Toggle label="Texnik ishlar rejimi" hint="Vaqtincha barcha so‘rovlarni to‘xtatish" checked={s.maintenanceMode} onChange={v => setS({ ...s, maintenanceMode: v })} />
            <Toggle label="Yangi ro‘yxatdan o‘tish" hint="O‘chirilsa, faqat mavjud foydalanuvchilar kira oladi" checked={s.registrationEnabled} onChange={v => setS({ ...s, registrationEnabled: v })} />
          </Card>
          <Card title="Tarif va limitlar">
            <div className="form">
              <Field label="Standart tarif" hint="Obunasi yo‘q foydalanuvchilarga qo‘llanadi">
                <Select value={s.defaultPlanSlug} onChange={v => setS({ ...s, defaultPlanSlug: v })} options={plans.filter(p => p.isActive).map(p => ({ value: p.slug, label: p.name, hint: p.slug }))} />
              </Field>
              <div className="grid g-2">
                <Field label="Maks. fayl hajmi (MB)" hint="Telegram bot uchun amalda 20 MB">
                  <input type="number" min={1} className="input" value={s.maxFileSizeMB} onChange={e => setS({ ...s, maxFileSizeMB: Number(e.target.value) })} />
                </Field>
                <Field label="Media saqlash (oy)">
                  <input type="number" min={1} className="input" value={s.mediaRetentionMonths} onChange={e => setS({ ...s, mediaRetentionMonths: Number(e.target.value) })} />
                </Field>
              </div>
              <Field label="Referal bonusi (so‘m)" hint="2 ta faol taklif uchun">
                <input type="number" min={0} step={1000} className="input" value={s.referralBonusAmount} onChange={e => setS({ ...s, referralBonusAmount: Number(e.target.value) })} />
              </Field>
            </div>
          </Card>
        </div>
      )}
    </Shell>
  );
}

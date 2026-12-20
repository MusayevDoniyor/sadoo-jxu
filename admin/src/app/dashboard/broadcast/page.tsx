'use client';

import { useState } from 'react';
import { Megaphone, Send } from 'lucide-react';
import { Shell } from '../../../components/shell';
import { Select } from '../../../components/select';
import { Alert, Card, Field, Modal, PageHeader } from '../../../components/ui';
import { clientApi } from '../../../lib/api';
import { LANG_LABELS } from '../../../lib/format';

const MAX = 3500;

export default function BroadcastPage() {
  const [text, setText] = useState('');
  const [language, setLanguage] = useState('all');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);

  const send = async () => {
    try {
      setBusy(true);
      setMsg(null);
      const r = await clientApi<{ recipients: number }>('/admin/broadcast', { method: 'POST', body: JSON.stringify({ text: text.trim(), language }) });
      setMsg({ kind: 'ok', text: `Yuborish boshlandi: ${r.recipients} ta foydalanuvchi. Natija (yetkazilgan / xato) «Faollik jurnali»da ko‘rinadi.` });
      setText('');
    } catch (e) {
      setMsg({ kind: 'danger', text: e instanceof Error ? e.message : 'Yuborib bo‘lmadi' });
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  const audience = language === 'all' ? 'barcha faol foydalanuvchilarga' : `bot tili ${LANG_LABELS[language]} bo‘lgan foydalanuvchilarga`;
  const valid = text.trim().length >= 2 && text.length <= MAX;

  return (
    <Shell>
      <PageHeader title="Xabar tarqatish" description="Botdan foydalanuvchilarga e’lon yuborish: yangilanishlar, texnik ishlar, yo‘riqnomalar. Bloklangan foydalanuvchilarga yuborilmaydi." />
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <div className="grid g-2">
        <Card title="Yangi xabar" description="Oddiy matn sifatida yuboriladi (formatlashsiz)">
          <div className="form">
            <Field label="Kimlarga">
              <Select
                value={language}
                onChange={setLanguage}
                options={[{ value: 'all', label: 'Barcha foydalanuvchilar' }, ...Object.entries(LANG_LABELS).map(([k, v]) => ({ value: k, label: v, hint: 'Bot tili bo‘yicha' }))]}
              />
            </Field>
            <Field label="Matn" hint={`${text.length} / ${MAX}`}>
              <textarea className="input textarea" rows={8} value={text} maxLength={MAX} onChange={e => setText(e.target.value)} placeholder="Masalan: Bot yangilandi — endi kunlik hisobotni ovozli xabar orqali tayyorlash mumkin." />
            </Field>
            <button className="btn primary" disabled={!valid || busy} onClick={() => setConfirming(true)}>
              <Send size={14} /> Yuborish
            </button>
          </div>
        </Card>
        <Card title="Ko‘rinishi" description="Foydalanuvchi Telegram’da shunday ko‘radi">
          <div className="tg-preview">
            <div className="tg-bubble">{text.trim() ? `📢 ${text}` : <span className="muted">Matn kiriting…</span>}</div>
          </div>
        </Card>
      </div>

      {confirming && (
        <Modal
          title="Xabarni yuborish"
          description={`Xabar ${audience} yuboriladi`}
          onClose={() => setConfirming(false)}
          footer={
            <>
              <button className="btn" onClick={() => setConfirming(false)}>Bekor qilish</button>
              <button className="btn primary" disabled={busy} onClick={send}>
                <Megaphone size={14} /> {busy ? 'Yuborilmoqda…' : 'Tasdiqlash va yuborish'}
              </button>
            </>
          }
        >
          <p>Yuborilgan xabarni qaytarib olib bo‘lmaydi. Davom etasizmi?</p>
        </Modal>
      )}
    </Shell>
  );
}

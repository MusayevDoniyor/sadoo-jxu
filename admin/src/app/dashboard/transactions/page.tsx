import { CreditCard, Hash } from 'lucide-react';
import { Shell } from '../../../components/shell';
import { Alert, Card, Empty, PageHeader, Stat } from '../../../components/ui';
import { api, Transaction } from '../../../lib/api';
import { fmtDateTime, fmtMoney, TX_LABELS } from '../../../lib/format';

export default async function TransactionsPage() {
  let items: Transaction[] = [];
  let error: string | null = null;
  try {
    items = (await api<{ items: Transaction[] }>('/admin/transactions')).items;
  } catch (e) {
    error = e instanceof Error ? e.message : 'Xatolik';
  }
  const total = items.reduce((acc, t) => acc + Number(t.amount || 0), 0);

  return (
    <Shell>
      <PageHeader title="Tranzaksiyalar" description="Tarif biriktirishlar, referal bonuslari va qo‘lda kiritilgan hisob-kitoblar." />
      {error && <Alert>{error}</Alert>}
      <div className="grid g-4">
        <Stat label="Jami summa" value={fmtMoney(total)} meta="Oxirgi 50 ta yozuv" icon={<CreditCard size={16} />} />
        <Stat label="Yozuvlar" value={items.length} icon={<Hash size={16} />} />
      </div>
      <Card flush>
        {items.length === 0 ? (
          <Empty title="Tranzaksiyalar yo‘q" text="Tarif biriktirilganda bu yerda yozuv paydo bo‘ladi." />
        ) : (
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr>
                  <th>Sana</th>
                  <th>Foydalanuvchi</th>
                  <th>Turi</th>
                  <th>Izoh</th>
                  <th className="num">Summa</th>
                </tr>
              </thead>
              <tbody>
                {items.map(t => (
                  <tr key={t.id}>
                    <td className="muted" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(t.createdAt)}</td>
                    <td>
                      <div className="cell-main">{t.user?.fullName || '—'}</div>
                      {t.user?.phone && <div className="cell-sub">{t.user.phone}</div>}
                    </td>
                    <td>
                      <span className="badge">{TX_LABELS[t.type] ?? t.type}</span>
                    </td>
                    <td className="muted">{t.note || '—'}</td>
                    <td className="num cell-main">{fmtMoney(t.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </Shell>
  );
}

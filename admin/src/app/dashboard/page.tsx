import Link from 'next/link';
import { Users, FileText, ListChecks, AlertTriangle, Award } from 'lucide-react';
import { Shell } from '../../components/shell';
import { DonutChart, HBarChart } from '../../components/charts';
import { Alert, Card, PageHeader, Stat } from '../../components/ui';
import { api, Dashboard } from '../../lib/api';
import { CATEGORY_LABELS, DOC_LABELS, LANG_LABELS, URGENCY_LABELS } from '../../lib/format';

const URGENCY_COLORS: Record<string, string> = { low: '#4aa05c', medium: '#f79009', high: '#d92d20', critical: '#7a271a' };

export default async function DashboardPage() {
  let data: Dashboard | null = null;
  let error: string | null = null;
  try {
    data = await api<Dashboard>('/admin/dashboard');
  } catch (e) {
    error = e instanceof Error ? e.message : 'Xatolik';
  }
  const totalDocs = Object.values(data?.documentsByType ?? {}).reduce((a, b) => a + b, 0);
  const allTasks = (data?.tasks.open ?? 0) + (data?.tasks.done ?? 0);
  const doneRate = allTasks ? Math.round(((data?.tasks.done ?? 0) / allTasks) * 100) : 0;

  return (
    <Shell>
      <PageHeader title="Dashboard" description="Hujjatlar, topshiriqlar ijrosi va fuqarolar murojaatlari bo‘yicha umumiy holat." />
      {error && <Alert>Ma’lumotni yuklab bo‘lmadi: {error}</Alert>}
      {data && (
        <>
          <section className="hero">
            <div>
              <h2>Topshiriqlar ijrosi: {doneRate}%</h2>
              <p>
                {data.tasks.done} ta topshiriq bajarilgan, {data.tasks.open} tasi ochiq.{' '}
                {data.tasks.overdue ? `${data.tasks.overdue} tasining muddati o‘tgan — nazorat talab qiladi.` : 'Muddati o‘tgan topshiriq yo‘q.'}
              </p>
              <div className="progress" role="progressbar" aria-valuenow={doneRate} aria-valuemin={0} aria-valuemax={100}>
                <i style={{ width: `${doneRate}%` }} />
              </div>
            </div>
            <div className="hero-kpis">
              <div className="hero-kpi">
                <b>{totalDocs}</b>
                <span>AI hujjat loyihasi</span>
              </div>
              <div className="hero-kpi">
                <b>{data.completed}</b>
                <span>Qayta ishlangan material</span>
              </div>
              <div className="hero-kpi">
                <b>{data.activeUsers}</b>
                <span>Shu oy faol xodim</span>
              </div>
            </div>
          </section>

          <div className="grid g-5">
            <Stat label="Foydalanuvchilar" value={data.users} meta={`${data.activeUsers} tasi shu oy faol`} icon={<Users size={18} />} tone="info" />
            <Stat label="Hujjatlar" value={totalDocs} meta={`${data.completed} ta material qayta ishlangan`} icon={<FileText size={18} />} />
            <Stat label="Ochiq topshiriqlar" value={data.tasks.open} meta={`${data.tasks.done} tasi bajarilgan`} icon={<ListChecks size={18} />} tone="warn" />
            <Stat label="Muddati o‘tgan" value={data.tasks.overdue} meta={data.tasks.overdue ? 'Nazorat talab qiladi' : 'Kechikish yo‘q'} icon={<AlertTriangle size={18} />} tone={data.tasks.overdue > 0 ? 'danger' : 'ok'} />
            <Stat label="Faol obunalar" value={data.activePlans} meta="Biriktirilgan tariflar" icon={<Award size={18} />} tone="ok" />
          </div>

          <div className="grid g-2">
            <Card title="Hujjat turlari" description="AI tayyorlagan hujjat loyihalari soni" actions={<Link className="btn sm" href="/dashboard/tasks">Topshiriqlar</Link>}>
              <HBarChart data={data.documentsByType} labels={DOC_LABELS} />
            </Card>
            <Card title="Murojaatlar shoshilinchligi" description="Xavf darajasi bo‘yicha taqsimot">
              <DonutChart data={data.appealUrgency} labels={URGENCY_LABELS} colors={URGENCY_COLORS} unit="murojaat" />
            </Card>
            <Card title="Murojaatlar toifasi" description="Fuqaro murojaati kartochkalari bo‘yicha">
              <HBarChart data={data.appealCategories} labels={CATEGORY_LABELS} />
            </Card>
            <Card title="Foydalanuvchilar tili" description="Bot interfeysi tili">
              <DonutChart data={data.usersByLanguage} labels={LANG_LABELS} unit="xodim" />
            </Card>
          </div>
        </>
      )}
    </Shell>
  );
}

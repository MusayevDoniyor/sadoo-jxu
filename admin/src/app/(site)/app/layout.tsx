import type { Metadata } from 'next';
import { CabinetNav } from '../../../components/site/cabinet-nav';
import { Toaster } from '../../../components/site/toast';
import { getMe } from '../../../lib/user-api';

export const metadata: Metadata = { title: 'Kabinet | SADOO', robots: { index: false, follow: false } };

export default async function CabinetLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  const name = me.user.fullName || me.user.telegramUsername || 'Foydalanuvchi';
  return (
    <>
      <CabinetNav name={name} handle={me.user.telegramUsername} openTasks={me.counts.openTasks} />
      <main className="s-page">
        <div className="s-wrap">{children}</div>
      </main>
      <Toaster />
    </>
  );
}

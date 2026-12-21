import type { Metadata } from 'next';
import { CabinetNav } from '../../../components/site/cabinet-nav';
import { I18nProvider } from '../../../components/site/i18n';
import { Toaster } from '../../../components/site/toast';
import { getCabinetDict, getMe } from '../../../lib/user-api';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getCabinetDict();
  return { title: t.meta.cabinet, robots: { index: false, follow: false } };
}

export default async function CabinetLayout({ children }: { children: React.ReactNode }) {
  const [me, { lang, t }] = await Promise.all([getMe(), getCabinetDict()]);
  const name = me.user.fullName || me.user.telegramUsername || t.cab.user;
  return (
    <I18nProvider lang={lang}>
      <div lang={lang} style={{ display: 'contents' }}>
        <CabinetNav name={name} handle={me.user.telegramUsername} openTasks={me.counts.openTasks} />
        <main className="s-page">
          <div className="s-wrap">{children}</div>
        </main>
        <Toaster />
      </div>
    </I18nProvider>
  );
}

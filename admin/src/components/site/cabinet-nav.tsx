'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { FileText, LayoutGrid, ListChecks, LogOut } from 'lucide-react';
import { apiBase } from '../../lib/api';
import { initials } from '../../lib/format';
import { LangSwitch, useT } from './i18n';

const TABS = [
  { href: '/app', key: 'overview', icon: LayoutGrid },
  { href: '/app/hujjatlar', key: 'docs', icon: FileText },
  { href: '/app/topshiriqlar', key: 'tasks', icon: ListChecks },
] as const;

export function CabinetNav({ name, handle, openTasks }: { name: string; handle: string | null; openTasks: number }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useT();

  const logout = async () => {
    await fetch(`${apiBase}/auth/web/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
    router.replace('/');
    router.refresh();
  };

  return (
    <header className="s-app-head">
      <div className="s-wrap">
        <Link href="/app" className="s-logo" aria-label={t.cab.overview}>
          <Image src="/logo-mark.png" alt="" width={30} height={30} priority />
          SADOO
        </Link>
        <nav className="s-tabs" aria-label={t.cab.navAria}>
          {TABS.map(tab => {
            const active = tab.href === '/app' ? pathname === tab.href : pathname.startsWith(tab.href);
            return (
              <Link key={tab.href} href={tab.href} className="s-tab" aria-current={active ? 'page' : undefined}>
                <tab.icon size={18} />
                {t.cab[tab.key]}
                {tab.href === '/app/topshiriqlar' && openTasks > 0 && <em>{openTasks > 99 ? '99+' : openTasks}</em>}
              </Link>
            );
          })}
        </nav>
        <div className="s-user">
          <LangSwitch />
          <div className="s-user-name">
            {name}
            {handle && <small>@{handle}</small>}
          </div>
          <span className="s-avatar" aria-hidden="true">
            {initials(name)}
          </span>
          <button type="button" className="s-btn outline sm" onClick={logout} aria-label={t.cab.logout}>
            <LogOut size={15} /> <span className="s-out-label">{t.cab.logout}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

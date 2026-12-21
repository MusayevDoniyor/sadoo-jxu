'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { FileText, LayoutGrid, ListChecks, LogOut } from 'lucide-react';
import { apiBase } from '../../lib/api';
import { initials } from '../../lib/format';

const TABS = [
  { href: '/app', label: 'Umumiy', icon: LayoutGrid, exact: true },
  { href: '/app/hujjatlar', label: 'Hujjatlar', icon: FileText },
  { href: '/app/topshiriqlar', label: 'Topshiriqlar', icon: ListChecks },
];

export function CabinetNav({ name, handle, openTasks }: { name: string; handle: string | null; openTasks: number }) {
  const pathname = usePathname();
  const router = useRouter();

  const logout = async () => {
    await fetch(`${apiBase}/auth/web/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
    router.replace('/');
    router.refresh();
  };

  return (
    <header className="s-app-head">
      <div className="s-wrap">
        <Link href="/app" className="s-logo" aria-label="SADOO kabinet">
          <Image src="/logo-mark.png" alt="" width={30} height={30} priority />
          SADOO
        </Link>
        <nav className="s-tabs" aria-label="Kabinet bo‘limlari">
          {TABS.map(tab => {
            const active = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href);
            return (
              <Link key={tab.href} href={tab.href} className="s-tab" aria-current={active ? 'page' : undefined}>
                <tab.icon size={18} />
                {tab.label}
                {tab.href === '/app/topshiriqlar' && openTasks > 0 && <em>{openTasks > 99 ? '99+' : openTasks}</em>}
              </Link>
            );
          })}
        </nav>
        <div className="s-user">
          <div className="s-user-name">
            {name}
            {handle && <small>@{handle}</small>}
          </div>
          <span className="s-avatar" aria-hidden="true">
            {initials(name)}
          </span>
          <button type="button" className="s-btn outline sm" onClick={logout} aria-label="Chiqish">
            <LogOut size={15} /> <span className="s-out-label">Chiqish</span>
          </button>
        </div>
      </div>
    </header>
  );
}

'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { Sidebar } from './sidebar';
import { apiBase } from '../lib/api';

const labels: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/dashboard/tasks': 'Topshiriqlar',
  '/dashboard/users': 'Foydalanuvchilar',
  '/dashboard/plans': 'Tariflar',
  '/dashboard/admins': 'Adminlar va rollar',
  '/dashboard/broadcast': 'Xabar tarqatish',
  '/dashboard/system': 'Sozlamalar',
  '/dashboard/transactions': 'Tranzaksiyalar',
  '/dashboard/logs': 'Faollik jurnali',
};

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [online, setOnline] = useState<boolean | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const check = () =>
      fetch(`${apiBase}/health`)
        .then(r => setOnline(r.ok))
        .catch(() => setOnline(false));
    check();
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <div className="shell">
      <Sidebar open={menuOpen} />
      <div className={`scrim${menuOpen ? ' open' : ''}`} onClick={() => setMenuOpen(false)} />
      <div className="main">
        <header className="topbar">
          <div className="crumbs">
            <button className="btn ghost icon sm menu-btn" onClick={() => setMenuOpen(true)} aria-label="Menyu">
              <Menu size={18} />
            </button>
            <span>SADOO</span>
            <span>/</span>
            <b>{labels[pathname] ?? 'Boshqaruv'}</b>
          </div>
          <span className={`status${online === false ? ' off' : ''}`} title={online === false ? 'Backend bilan aloqa yo‘q' : 'Tizim ishlayapti'}>
            <span className={`dot${online === false ? ' off' : ''}`} />
            <span className="status-text">{online === false ? 'Backend bilan aloqa yo‘q' : 'Tizim ishlayapti'}</span>
          </span>
        </header>
        <main className="page">{children}</main>
      </div>
    </div>
  );
}

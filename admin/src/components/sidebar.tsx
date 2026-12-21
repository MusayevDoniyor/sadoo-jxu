"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Award,
  CreditCard,
  Activity,
  Settings2,
  LogOut,
  ListChecks,
  ShieldCheck,
  Megaphone,
  UsersRound,
} from "lucide-react";
import { resetMe, useMe } from "../lib/use-me";
import { initials } from "../lib/format";
import { Sk } from "./ui";
import { apiBase } from "../lib/api";

const groups = [
  {
    label: "Asosiy",
    items: [
      {
        href: "/dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
        perm: "dashboard.view",
      },
      {
        href: "/dashboard/tasks",
        label: "Topshiriqlar",
        icon: ListChecks,
        perm: "tasks.view",
      },
      {
        href: "/dashboard/users",
        label: "Foydalanuvchilar",
        icon: Users,
        perm: "users.view",
      },
      {
        href: "/dashboard/groups",
        label: "Guruhlar",
        icon: UsersRound,
        perm: "users.view",
      },
    ],
  },
  {
    label: "Boshqaruv",
    items: [
      {
        href: "/dashboard/plans",
        label: "Tariflar",
        icon: Award,
        perm: "plans.manage",
      },
      {
        href: "/dashboard/admins",
        label: "Adminlar va rollar",
        icon: ShieldCheck,
        perm: "admins.manage",
      },
      {
        href: "/dashboard/broadcast",
        label: "Xabar tarqatish",
        icon: Megaphone,
        perm: "broadcast.send",
      },
      {
        href: "/dashboard/system",
        label: "Sozlamalar",
        icon: Settings2,
        perm: "settings.manage",
      },
    ],
  },
  {
    label: "Hisobot",
    items: [
      {
        href: "/dashboard/transactions",
        label: "Tranzaksiyalar",
        icon: CreditCard,
        perm: "transactions.view",
      },
      {
        href: "/dashboard/logs",
        label: "Faollik jurnali",
        icon: Activity,
        perm: "logs.view",
      },
    ],
  },
];

export function Sidebar({ open }: { open: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const { me } = useMe();

  const logout = async () => {
    await fetch(`${apiBase}/auth/admin/logout`, {
      method: "POST",
      credentials: "include",
    }).catch(() => null);
    resetMe();
    router.push("/login");
    router.refresh();
  };

  return (
    <aside className={`sidebar${open ? " open" : ""}`}>
      <div className="brand">
        <div className="brand-logo">
          <Image src="/logo-mark.png" alt="" width={36} height={36} />
        </div>
        <div>
          <div className="brand-name">SADOO</div>
          <div className="brand-sub">Jamoat xavfsizligi · Boshqaruv</div>
        </div>
      </div>

      {groups.map((g) => {
        const items = g.items.filter(
          (i) => !me || me.permissions.includes(i.perm),
        );
        if (!items.length) return null;
        return (
          <div key={g.label}>
            <div className="nav-label">{g.label}</div>
            <nav className="nav">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`nav-link${pathname === item.href ? " active" : ""}`}
                  >
                    <Icon size={16} />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        );
      })}

      <div className="sidebar-foot">
        {me ? (
          <>
            <div className="avatar">{initials(me.name)}</div>
            <div className="who">
              <div className="who-name">{me.name}</div>
              <div className="who-role">
                {me.role === "SUPER_ADMIN" ? "Super admin" : "Admin"}
              </div>
            </div>
          </>
        ) : (
          <div className="who sidebar-sk" aria-busy="true">
            <Sk w={34} h={34} r={99} />
            <div style={{ display: "grid", gap: 6, flex: 1 }}>
              <Sk w="70%" h={11} />
              <Sk w="40%" h={9} />
            </div>
          </div>
        )}
        <button
          className="btn ghost icon sm"
          onClick={logout}
          title="Chiqish"
          aria-label="Chiqish"
        >
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  );
}

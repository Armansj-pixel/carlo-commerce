"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TenantProvider, useTenant, type Role } from "@/lib/tenant";
import { ROLE_LABEL } from "@/lib/format";

const NAV: { href: string; label: string; roles: Role[] }[] = [
  { href: "/", label: "Overview", roles: ["owner", "admin", "cashier", "operator", "courier"] },
  { href: "/pos", label: "Kasir", roles: ["owner", "admin", "cashier", "operator"] },
  { href: "/kds", label: "Dapur", roles: ["owner", "admin", "cashier", "operator"] },
  { href: "/orders", label: "Pesanan", roles: ["owner", "admin", "cashier", "operator", "courier"] },
  { href: "/products", label: "Produk", roles: ["owner", "admin", "cashier", "operator"] },
  { href: "/settings", label: "Pengaturan", roles: ["owner", "admin"] }
];

function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const t = useTenant();
  const links = NAV.filter(n => n.roles.includes(t.active.role));
  return (
    <div className="min-h-screen bg-[#08111f] text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#08111f]/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-[1700px] flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-5">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[.25em] text-cyan-400">CARLO COMMERCE</p>
            {t.memberships.length > 1 ? (
              <select aria-label="Pilih bisnis" value={t.active.tenant_id} onChange={e => t.setActive(e.target.value)}
                className="max-w-[12rem] truncate rounded bg-transparent text-sm font-semibold outline-none">
                {t.memberships.map(m => <option key={m.tenant_id} value={m.tenant_id} className="bg-slate-900">{m.tenant.name}</option>)}
              </select>
            ) : <p className="truncate text-sm font-semibold">{t.active.tenant.name}</p>}
          </div>
          <nav aria-label="Navigasi utama" className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto sm:order-none sm:mx-0 sm:w-auto sm:flex-1">
            {links.map(l => {
              const on = l.href === "/" ? path === "/" : path.startsWith(l.href);
              return (
                <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined}
                  className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm ${on ? "bg-slate-800 font-semibold text-cyan-300" : "text-slate-300 hover:bg-slate-900"}`}>{l.label}</Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2 text-xs text-slate-400">
            <span className="hidden sm:inline">{t.email}</span>
            <span className="rounded-full bg-slate-800 px-2 py-1 text-slate-200">{ROLE_LABEL[t.active.role]}</span>
            <button onClick={t.signOut} className="rounded-lg border border-slate-700 px-3 py-2 text-slate-200 hover:bg-slate-800">Keluar</button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-[1700px] p-3 sm:p-5">{children}</div>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <TenantProvider><Shell>{children}</Shell></TenantProvider>;
}

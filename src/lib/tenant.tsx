"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase, rpc } from "./supabase";

export type Role = "owner" | "admin" | "cashier" | "operator" | "courier";
export type TenantInfo = { id: string; name: string; business_type: string; allow_negative_stock: boolean; timezone: string };
export type Membership = { tenant_id: string; role: Role; tenant: TenantInfo };

type Ctx = {
  userId: string;
  email: string;
  memberships: Membership[];
  active: Membership;
  setActive: (tenantId: string) => void;
  reload: () => Promise<void>;
  signOut: () => Promise<void>;
  can: (...roles: Role[]) => boolean;
};

const TenantCtx = createContext<Ctx | null>(null);
const KEY = "carlo.activeTenant";

export function useTenant() {
  const c = useContext(TenantCtx);
  if (!c) throw new Error("useTenant must be used inside <TenantProvider>");
  return c;
}

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const sb = supabase();
      const { data: auth, error: authErr } = await sb.auth.getUser();
      if (authErr || !auth.user) { window.location.href = "/login"; return; }
      const { data, error: mErr } = await sb
        .from("memberships")
        .select("tenant_id, role, tenants(id, name, business_type, allow_negative_stock, timezone)")
        .eq("user_id", auth.user.id);
      if (mErr) throw new Error(mErr.message);
      const list = (data ?? []).flatMap((m: any) => {
        const t = Array.isArray(m.tenants) ? m.tenants[0] : m.tenants;
        return t ? [{ tenant_id: m.tenant_id as string, role: m.role as Role, tenant: t as TenantInfo }] : [];
      });
      setUser({ id: auth.user.id, email: auth.user.email ?? "" });
      setMemberships(list);
      let saved: string | null = null;
      try { saved = localStorage.getItem(KEY); } catch { /* storage unavailable */ }
      setActiveId(prev => (prev && list.some(l => l.tenant_id === prev) ? prev : list.some(l => l.tenant_id === saved) ? saved : list[0]?.tenant_id ?? null));
      setState("ready");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data akun");
      setState("error");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const value = useMemo<Ctx | null>(() => {
    const active = memberships.find(m => m.tenant_id === activeId);
    if (!user || !active) return null;
    return {
      userId: user.id,
      email: user.email,
      memberships,
      active,
      setActive: (id: string) => {
        setActiveId(id);
        try { localStorage.setItem(KEY, id); } catch { /* ignore */ }
      },
      reload: load,
      signOut: async () => { await supabase().auth.signOut(); window.location.href = "/login"; },
      can: (...roles: Role[]) => roles.includes(active.role)
    };
  }, [user, memberships, activeId, load]);

  if (state === "loading") return <div className="grid min-h-screen place-items-center text-sm text-slate-400">Memuat…</div>;
  if (state === "error") {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <div className="max-w-md rounded-2xl border border-rose-800/60 bg-rose-950/30 p-5 text-sm text-rose-200">
          <p className="font-semibold">Tidak dapat memuat akun</p>
          <p className="mt-1">{error}</p>
          <p className="mt-2 text-xs text-rose-300/80">Pastikan migrasi 0001–0003 sudah dijalankan dan variabel NEXT_PUBLIC_SUPABASE_* benar.</p>
          <button onClick={() => { setState("loading"); load(); }} className="mt-3 rounded-lg border border-rose-700 px-3 py-2">Coba lagi</button>
        </div>
      </div>
    );
  }
  if (!value) return <Onboarding email={user?.email ?? ""} onDone={load} />;
  return <TenantCtx.Provider value={value}>{children}</TenantCtx.Provider>;
}

function Onboarding({ email, onDone }: { email: string; onDone: () => Promise<void> }) {
  const [name, setName] = useState("");
  const [type, setType] = useState("cloud_kitchen");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const id = await rpc<string>("bootstrap_tenant", { p_name: name, p_business_type: type });
      try { localStorage.setItem(KEY, id); } catch { /* ignore */ }
      await onDone();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Gagal membuat bisnis");
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
        <p className="text-xs font-semibold tracking-[.25em] text-cyan-400">CARLO COMMERCE</p>
        <h1 className="mt-2 text-2xl font-bold">Buat bisnis pertama Anda</h1>
        <p className="mt-1 text-sm text-slate-400">Masuk sebagai {email}. Anda akan menjadi owner bisnis ini.</p>
        <label className="mt-5 block text-sm text-slate-300" htmlFor="biz-name">Nama bisnis</label>
        <input id="biz-name" required minLength={2} value={name} onChange={e => setName(e.target.value)}
          className="mt-1 min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3" placeholder="mis. Chiclin Kitchen" />
        <label className="mt-4 block text-sm text-slate-300" htmlFor="biz-type">Jenis usaha</label>
        <select id="biz-type" value={type} onChange={e => setType(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3">
          <option value="cloud_kitchen">Cloud kitchen / F&amp;B</option>
          <option value="retail">Toko / retail</option>
          <option value="distributor">Distributor</option>
          <option value="general">Lainnya</option>
        </select>
        {err && <p role="alert" className="mt-3 rounded-lg bg-rose-950/50 p-3 text-sm text-rose-200">{err}</p>}
        <button disabled={busy} className="mt-5 min-h-12 w-full rounded-xl bg-cyan-400 font-bold text-slate-950 disabled:opacity-50">{busy ? "Membuat…" : "Buat bisnis"}</button>
        <p className="mt-3 text-xs text-slate-500">Otomatis dibuat: kasir &quot;Kasir 1&quot;, metode bayar Tunai/QRIS/Transfer, dan kanal penjualan.</p>
      </form>
    </main>
  );
}

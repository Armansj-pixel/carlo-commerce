"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useTenant } from "@/lib/tenant";
import { money, num, shortNo, sourceLabel, startOfTodayIso, STATUS_LABEL } from "@/lib/format";
import { Badge, Empty, ErrorBanner, PageTitle, card } from "@/components/ui";

type Row = { id: string; order_number: string; customer_name: string | null; source: string; status: string; payment_status: string; total: number; created_at: string };
type Low = { id: string; name: string; stock_qty: number; low_stock_threshold: number };

export default function Overview() {
  const { active, can } = useTenant();
  const tenantId = active.tenant_id;
  const [today, setToday] = useState<Row[]>([]);
  const [recent, setRecent] = useState<Row[]>([]);
  const [low, setLow] = useState<Low[]>([]);
  const [pendingPay, setPendingPay] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const sb = supabase();
    const cols = "id,order_number,customer_name,source,status,payment_status,total,created_at";
    const [t, r, l, p] = await Promise.all([
      sb.from("orders").select(cols).eq("tenant_id", tenantId).gte("created_at", startOfTodayIso()).limit(1000),
      sb.from("orders").select(cols).eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(6),
      sb.from("products").select("id,name,stock_qty,low_stock_threshold").eq("tenant_id", tenantId).eq("is_active", true).eq("track_stock", true).not("low_stock_threshold", "is", null).order("stock_qty").limit(50),
      sb.from("payments").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("status", "pending")
    ]);
    const e = t.error ?? r.error ?? l.error ?? p.error;
    if (e) setError(e.message); else setError("");
    const num_ = (x: Row) => ({ ...x, total: Number(x.total) });
    setToday((t.data ?? []).map(num_)); setRecent((r.data ?? []).map(num_));
    setLow((l.data ?? []).map(x => ({ ...x, stock_qty: Number(x.stock_qty), low_stock_threshold: Number(x.low_stock_threshold) })).filter(x => x.stock_qty <= x.low_stock_threshold));
    setPendingPay(p.count ?? 0);
    setLoading(false);
  }, [tenantId]);

  useEffect(() => {
    setLoading(true); load();
    const sb = supabase();
    const ch = sb.channel(`overview-${tenantId}`).on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `tenant_id=eq.${tenantId}` }, () => load()).subscribe();
    const poll = setInterval(load, 30000);
    return () => { sb.removeChannel(ch); clearInterval(poll); };
  }, [tenantId, load]);

  const valid = today.filter(o => o.status !== "cancelled");
  const revenue = valid.filter(o => o.payment_status === "paid").reduce((s, o) => s + o.total, 0);
  const unpaid = valid.filter(o => o.payment_status === "unpaid").reduce((s, o) => s + o.total, 0);
  const activeCount = valid.filter(o => !["completed"].includes(o.status)).length;
  const avg = valid.length ? valid.reduce((s, o) => s + o.total, 0) / valid.length : 0;
  const bySource = Object.entries(valid.reduce<Record<string, number>>((a, o) => ({ ...a, [o.source]: (a[o.source] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);

  const tiles = [
    { l: "Omzet hari ini (lunas)", v: money(revenue), s: `${valid.filter(o => o.payment_status === "paid").length} transaksi` },
    { l: "Pesanan hari ini", v: num(valid.length), s: `rata-rata ${money(avg)}` },
    { l: "Sedang berjalan", v: num(activeCount), s: "baru sampai diantar" },
    { l: "Belum dibayar", v: money(unpaid), s: pendingPay ? `${pendingPay} menunggu konfirmasi` : "tidak ada yang menunggu" }
  ];

  return (
    <div>
      <PageTitle title="Overview" hint={`${new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · ${active.tenant.name}`}
        right={can("owner", "admin", "cashier", "operator") && <div className="flex gap-2"><Link href="/pos" className="min-h-11 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-bold text-slate-950">Buka Kasir</Link><Link href="/kds" className="min-h-11 rounded-xl border border-slate-700 px-4 py-2.5 text-sm hover:bg-slate-800">Layar Dapur</Link></div>} />
      <ErrorBanner message={error} onClose={() => setError("")} />
      {loading ? <p className="p-8 text-center text-sm text-slate-400">Memuat…</p> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {tiles.map(t => (
              <div key={t.l} className={`${card} p-4`}>
                <p className="text-xs text-slate-400">{t.l}</p>
                <p className="mt-2 text-xl font-bold tabular-nums text-cyan-300 sm:text-2xl">{t.v}</p>
                <p className="mt-1 text-xs text-slate-500">{t.s}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-[2fr_1fr]">
            <section className={`${card} p-4`}>
              <div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Pesanan terbaru</h2><Link href="/orders" className="text-xs text-cyan-400 hover:underline">Lihat semua →</Link></div>
              {recent.length === 0 ? <Empty>Belum ada pesanan.</Empty> : (
                <ul className="divide-y divide-slate-800">
                  {recent.map(o => (
                    <li key={o.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <div className="min-w-0"><p className="font-semibold">{shortNo(o.order_number)} <span className="font-normal text-slate-400">{o.customer_name ?? ""}</span></p><p className="text-xs text-slate-500">{new Date(o.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })} · {sourceLabel(o.source)}</p></div>
                      <div className="flex items-center gap-2"><Badge tone={o.status === "completed" ? "emerald" : o.status === "cancelled" ? "rose" : "amber"}>{STATUS_LABEL[o.status]}</Badge><span className="w-24 text-right tabular-nums">{money(o.total)}</span></div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <div className="space-y-4">
              <section className={`${card} p-4`}>
                <h2 className="mb-3 font-bold">Kanal hari ini</h2>
                {bySource.length === 0 ? <p className="text-sm text-slate-500">Belum ada pesanan hari ini.</p> : (
                  <ul className="space-y-2 text-sm">{bySource.map(([s, n]) => (
                    <li key={s}><div className="flex justify-between"><span>{sourceLabel(s)}</span><span className="tabular-nums">{n}</span></div><div className="mt-1 h-2 rounded bg-slate-800"><div className="h-2 rounded bg-cyan-400" style={{ width: `${(n / valid.length) * 100}%` }} /></div></li>
                  ))}</ul>
                )}
              </section>
              <section className={`${card} p-4`}>
                <h2 className="mb-3 font-bold">Stok menipis</h2>
                {low.length === 0 ? <p className="text-sm text-slate-500">Tidak ada. Atur batas stok rendah di menu Produk.</p> : (
                  <ul className="space-y-2 text-sm">{low.map(p => <li key={p.id} className="flex justify-between"><span>{p.name}</span><span className="font-semibold text-rose-300 tabular-nums">{num(p.stock_qty)}</span></li>)}</ul>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

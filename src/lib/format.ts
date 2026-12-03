export const money = (n: number | string | null | undefined) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(n || 0));

export const num = (n: number | string | null | undefined) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 }).format(Number(n || 0));

/** "ORD-261122-007" → "#007" */
export const shortNo = (orderNumber: string) => "#" + (orderNumber.split("-").pop() ?? orderNumber);

export function ageOf(fromIso: string, now: number) {
  const ms = Math.max(0, now - new Date(fromIso).getTime());
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return { minutes: m, label: `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` };
}

export function startOfTodayIso() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export const CHANNELS = [
  { code: "walk_in", label: "Walk-in", source: "pos" },
  { code: "whatsapp", label: "WhatsApp", source: "whatsapp" },
  { code: "online", label: "Online", source: "online" },
  { code: "distributor", label: "Distributor", source: "distributor" }
] as const;
export type ChannelCode = (typeof CHANNELS)[number]["code"];

export const ORDER_TYPES = [
  { code: "dine_in", label: "Dine-in" },
  { code: "takeaway", label: "Takeaway" },
  { code: "delivery", label: "Delivery" }
] as const;
export type OrderTypeCode = (typeof ORDER_TYPES)[number]["code"];

export const sourceLabel = (source: string) =>
  CHANNELS.find(c => c.source === source)?.label ?? (source === "manual" ? "Manual" : source);
export const typeLabel = (t: string) => ORDER_TYPES.find(o => o.code === t)?.label ?? t;

export const ROLE_LABEL: Record<string, string> = {
  owner: "Owner", admin: "Admin", cashier: "Kasir", operator: "Operator", courier: "Kurir"
};

export const STATUS_LABEL: Record<string, string> = {
  new: "Baru", confirmed: "Dikonfirmasi", preparing: "Diproses", ready: "Siap",
  delivering: "Diantar", completed: "Selesai", cancelled: "Dibatalkan"
};
export const PAY_LABEL: Record<string, string> = { unpaid: "Belum bayar", paid: "Lunas", refunded: "Direfund" };

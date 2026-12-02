import { UserNameBar } from "../components/VerifiedBadge";
import React, { useState, useMemo } from "react";
import {
  ArrowRight, CheckCircle, ChevronDown, Clock, XCircle,
  History, X, CalendarDays, ArrowDownCircle, ArrowUpCircle, Share2, Wallet, ShoppingBag, Copy,
} from "lucide-react";
import { Transaction, Order } from "../types";
import OptimizedImage from "../components/OptimizedImage";
import OrderShareModal from "../components/OrderShareModal";
import { buildPaymentShareData, OrderShareRow } from "../utils/orderShare";

const parseCustomFieldsData = (raw: any): Array<{ key?: string; label: string; value: string; required?: boolean; isDefault?: boolean; type?: string }> => {
  try {
    if (!raw) return [];
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
};

const toIsoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ===================== نوع موحّد لسجل الحركات (شحن دخول + طلبات خروج) =====================
type LedgerEntry = {
  id: string;
  kind: 'in' | 'out';
  date: string;
  amount: number;
  title: string;
  subtitle: string;
  status: string;
  statusLabel: string;
  statusColor: string;
};

function buildLedger(transactions: Transaction[], orders: Order[]): LedgerEntry[] {
  const inEntries: LedgerEntry[] = transactions.map(t => ({
    id: `tx-${t.id}`,
    kind: 'in',
    date: t.created_at,
    amount: t.amount,
    title: `شحن رصيد عبر ${t.method_name}`,
    subtitle: t.status === 'approved' ? 'تمت إضافة الرصيد' : t.status === 'rejected' ? 'تم رفض عملية الشحن' : 'بانتظار التحقق من العملية',
    status: t.status,
    statusLabel: t.status === 'approved' ? 'مقبولة' : t.status === 'rejected' ? 'مرفوضة' : 'قيد التحقق',
    statusColor: t.status === 'approved' ? 'text-green-600 bg-green-50' : t.status === 'rejected' ? 'text-red-600 bg-red-50' : 'text-orange-600 bg-orange-50',
  }));
  const outEntries: LedgerEntry[] = orders.map(o => ({
    id: `ord-${o.id}`,
    kind: 'out',
    date: o.created_at,
    amount: o.total_amount,
    title: o.product_name,
    subtitle: [o.category_name, o.subcategory_name].filter(Boolean).join(" • ") || "طلب شراء",
    status: o.status,
    statusLabel: o.status === 'completed' ? 'مكتمل' : (o.status === 'failed' || o.status === 'cancelled') ? 'ملغي' : o.status === 'pending_admin' ? 'ينتظر الموافقة' : 'قيد المعالجة',
    statusColor: o.status === 'completed' ? 'text-green-600 bg-green-50' : (o.status === 'failed' || o.status === 'cancelled') ? 'text-red-600 bg-red-50' : 'text-blue-600 bg-blue-50',
  }));
  return [...inEntries, ...outEntries].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

// ===================== مودال سجل الدفعات والرصيد (تتبع كامل) =====================
interface LedgerModalProps {
  transactions: Transaction[];
  orders: Order[];
  onClose: () => void;
}

const LedgerModal: React.FC<LedgerModalProps> = ({ transactions, orders, onClose }) => {
  const [kindFilter, setKindFilter] = useState<'all' | 'in' | 'out'>('all');
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const hasDateFilter = !!(dateFrom || dateTo);

  const allEntries = useMemo(() => buildLedger(transactions, orders), [transactions, orders]);

  const filtered = useMemo(() => allEntries.filter(e => {
    if (kindFilter !== 'all' && e.kind !== kindFilter) return false;
    if (dateFrom || dateTo) {
      const iso = toIsoDate(new Date(e.date));
      if (dateFrom && iso < dateFrom) return false;
      if (dateTo && iso > dateTo) return false;
    }
    return true;
  }), [allEntries, kindFilter, dateFrom, dateTo]);

  const totalIn = useMemo(() => allEntries.filter(e => e.kind === 'in' && e.status === 'approved').reduce((s, e) => s + Number(e.amount), 0), [allEntries]);
  const totalOut = useMemo(() => allEntries.filter(e => e.kind === 'out' && e.status === 'completed').reduce((s, e) => s + Number(e.amount), 0), [allEntries]);

  const clearDateFilter = () => { setDateFrom(""); setDateTo(""); };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        className="bg-white w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl max-h-[88vh] flex flex-col shadow-2xl animate-in slide-in-from-bottom"
      >
        {/* رأس المودال */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 bg-brand-light rounded-lg flex items-center justify-center text-brand"><History size={18} /></div>
            <h3 className="font-bold text-lg text-gray-800">سجل الدفعات والرصيد</h3>
          </div>
          <button onClick={onClose} className="p-2 bg-gray-100 rounded-full active:scale-95">
            <X size={18} className="text-gray-600" />
          </button>
        </div>

        {/* ملخص الرصيد الداخل والخارج */}
        <div className="grid grid-cols-2 gap-2 px-4 pt-4 shrink-0">
          <div className="bg-brand-light/40 border border-brand-soft rounded-lg p-3 flex items-center gap-2">
            <ArrowDownCircle size={20} className="text-brand shrink-0" />
            <div>
              <p className="text-[10px] text-brand/70 font-bold">إجمالي الرصيد المشحون</p>
              <p className="text-sm font-black text-brand">{totalIn.toFixed(3)} $</p>
            </div>
          </div>
          <div className="bg-gray-50 border border-gray-100 rounded-lg p-3 flex items-center gap-2">
            <ArrowUpCircle size={20} className="text-gray-500 shrink-0" />
            <div>
              <p className="text-[10px] text-gray-400 font-bold">إجمالي الرصيد المصروف</p>
              <p className="text-sm font-black text-gray-700">{totalOut.toFixed(3)} $</p>
            </div>
          </div>
        </div>

        {/* الفلاتر */}
        <div className="px-4 pt-3 space-y-2 shrink-0">
          <div className="flex items-center gap-2">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar flex-1">
              {[
                { key: 'all', label: 'الكل' },
                { key: 'in', label: 'دخول رصيد' },
                { key: 'out', label: 'خروج / شراء' },
              ].map(f => (
                <button
                  key={f.key}
                  onClick={() => setKindFilter(f.key as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap border transition-all active:scale-95 ${
                    kindFilter === f.key ? 'bg-gray-800 text-white border-transparent' : 'bg-white border-gray-100 text-gray-500'
                  }`}
                >{f.label}</button>
              ))}
            </div>
            <button
              onClick={() => setShowDatePicker(v => !v)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border shrink-0 active:scale-95 ${
                hasDateFilter ? 'bg-brand text-white border-transparent' : 'bg-white border-gray-100 text-gray-500'
              }`}
            >
              <CalendarDays size={13} />
            </button>
          </div>

          {showDatePicker && (
            <div className="bg-gray-50 border border-gray-100 rounded-lg p-2.5 flex items-center gap-2">
              <div className="flex-1 space-y-1">
                <label className="text-[10px] font-bold text-gray-400">من</label>
                <input type="date" value={dateFrom} max={dateTo || undefined} onChange={e => setDateFrom(e.target.value)}
                  className="w-full bg-white border border-gray-100 rounded-lg px-2 py-1.5 text-xs outline-none focus:border-brand" />
              </div>
              <div className="flex-1 space-y-1">
                <label className="text-[10px] font-bold text-gray-400">حتى</label>
                <input type="date" value={dateTo} min={dateFrom || undefined} onChange={e => setDateTo(e.target.value)}
                  className="w-full bg-white border border-gray-100 rounded-lg px-2 py-1.5 text-xs outline-none focus:border-brand" />
              </div>
              {hasDateFilter && (
                <button onClick={clearDateFilter} className="self-end mb-0.5 p-1.5 bg-gray-100 rounded-lg text-gray-500 active:scale-95 shrink-0">
                  <X size={14} />
                </button>
              )}
            </div>
          )}
        </div>

        {/* قائمة الحركات بالترتيب الزمني */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
          {filtered.length === 0 && (
            <div className="text-center py-16 text-gray-400 text-sm">لا توجد حركات مطابقة</div>
          )}
          {filtered.map(entry => (
            <div key={entry.id} className="flex items-center gap-3 bg-white border border-gray-100 rounded-lg p-3 shadow-sm">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                entry.kind === 'in' ? 'bg-brand-light text-brand' : 'bg-gray-100 text-gray-500'
              }`}>
                {entry.kind === 'in' ? <ArrowDownCircle size={18} /> : <ArrowUpCircle size={18} />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm text-gray-800 truncate">{entry.title}</p>
                <p className="text-[11px] text-gray-400 truncate">{entry.subtitle}</p>
                <p className="text-[10px] text-gray-400 mt-0.5">{new Date(entry.date).toLocaleString("ar-EG")}</p>
              </div>
              <div className="text-left shrink-0">
                <p className={`font-bold text-sm ${entry.kind === 'in' ? 'text-brand' : 'text-gray-700'}`}>
                  {entry.kind === 'in' ? '+' : '-'}{entry.amount} $
                </p>
                <span className={`inline-block mt-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full ${entry.statusColor}`}>
                  {entry.statusLabel}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
// ===================== END LEDGER MODAL =====================

export interface PaymentsPageProps {
  user?: { name?: string; identity_verified?: boolean; balance?: number } | null;
  setView: (val: any) => void;
  transactions: Transaction[];
  orders?: Order[];
  /** تنسيق السعر حسب العملة المختارة (يُمرَّر من App) — وإلا يُعرض بالدولار */
  fmtPrice?: (usd: number, decimals?: number) => string;
  /** لعرض شعار طريقة الدفع بجانب كل دفعة */
  paymentMethods?: { name: string; image_url?: string }[];
}

type StatusKey = 'all' | 'pending' | 'rejected' | 'approved';

const STATUS_META: Record<'approved' | 'pending' | 'rejected', { label: string; text: string; soft: string; bar: string; Icon: any }> = {
  approved: { label: 'مقبولة', text: 'text-green-600', soft: 'bg-green-50 text-green-700 border-green-100', bar: 'bg-green-500', Icon: CheckCircle },
  pending:  { label: 'قيد التحقق', text: 'text-orange-500', soft: 'bg-orange-50 text-orange-700 border-orange-100', bar: 'bg-orange-400', Icon: Clock },
  rejected: { label: 'مرفوضة', text: 'text-red-500', soft: 'bg-red-50 text-red-700 border-red-100', bar: 'bg-red-500', Icon: XCircle },
};
const statusOf = (s: string): 'approved' | 'pending' | 'rejected' => (s === 'approved' ? 'approved' : s === 'rejected' ? 'rejected' : 'pending');

const PaymentsPage = ({ setView, transactions, orders = [], user, fmtPrice, paymentMethods = [] }: PaymentsPageProps) => {
  const money = (n: number) => (fmtPrice ? fmtPrice(Number(n) || 0) : `${(Number(n) || 0).toFixed(3)} $`);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusKey>('all');
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showLedger, setShowLedger] = useState(false);
  const hasDateFilter = !!(dateFrom || dateTo);
  const modernUi = typeof document !== "undefined" && document.documentElement.getAttribute("data-ui") === "modern";
  const [shareTx, setShareTx] = useState<{ title: string; rows: OrderShareRow[]; txId: number } | null>(null);

  const counts = useMemo(() => ({
    all: transactions.length,
    pending: transactions.filter(t => statusOf(t.status) === 'pending').length,
    rejected: transactions.filter(t => statusOf(t.status) === 'rejected').length,
    approved: transactions.filter(t => statusOf(t.status) === 'approved').length,
  }), [transactions]);

  // الوارد = كل ما تم شحنه فعلياً (دفعات مقبولة)، المشتريات = الطلبات المكتملة
  const totalIn = useMemo(() => transactions.filter(t => t.status === 'approved').reduce((s, t) => s + (Number(t.amount) || 0), 0), [transactions]);
  const totalPurchases = useMemo(() => orders.filter(o => o.status === 'completed').reduce((s, o) => s + (Number(o.total_amount) || 0), 0), [orders]);
  const balance = Number(user?.balance) || 0;

  const filters: { key: StatusKey; label: string; color: string }[] = [
    { key: 'all',      label: 'دفعاتي الكل', color: 'bg-gray-800 text-white' },
    { key: 'pending',  label: 'قيد التحقق',  color: 'bg-orange-500 text-white' },
    { key: 'rejected', label: 'مرفوضة',      color: 'bg-red-500 text-white' },
    { key: 'approved', label: 'مقبولة',      color: 'bg-green-500 text-white' },
  ];

  const clearDateFilter = () => { setDateFrom(""); setDateTo(""); };
  const methodImage = (name: string) => paymentMethods.find(m => m.name === name)?.image_url || "";
  const copyId = (id: number) => { try { navigator.clipboard?.writeText(`TX${id}`); } catch { /* ignore */ } };

  const filteredTransactions = useMemo(() => transactions.filter(t => {
    if (statusFilter !== 'all' && statusOf(t.status) !== statusFilter) return false;
    if (dateFrom || dateTo) {
      const iso = toIsoDate(new Date(t.created_at));
      if (dateFrom && iso < dateFrom) return false;
      if (dateTo && iso > dateTo) return false;
    }
    return true;
  }), [transactions, statusFilter, dateFrom, dateTo]);

  return (
    <div className="px-4 space-y-4 pb-20">
      <UserNameBar user={user} />
      {/* رأس الصفحة */}
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <button onClick={() => setView({ type: "main" })} className="p-2 bg-gray-100 rounded-full active:scale-95">
            <ArrowRight size={20} className="text-gray-600" />
          </button>
          <h2 className="text-2xl font-bold text-gray-800 clr-title">دفعاتي</h2>
        </div>
        <button
          onClick={() => setShowLedger(true)}
          className="flex items-center gap-1.5 bg-brand text-white px-3 py-2 rounded-lg text-xs font-bold shadow-sm active:scale-95"
        >
          <History size={14} /> سجل الدفعات
        </button>
      </div>

      {modernUi && (<>
        {/* [UI-MODERN] ثلاث بطاقات ملوّنة قابلة للتمرير: الرصيد / المشتريات / الوارد */}
        <div className="flex gap-3 overflow-x-auto -mx-4 px-4 pb-1" style={{ scrollbarWidth: "none" }}>
          {[
            { label: "رصيدك الحالي", val: balance, bg: "#46b755" },
            { label: "إجمالي مشتريات", val: totalPurchases, bg: "#e2364a" },
            { label: "إجمالي الوارد", val: totalIn, bg: "#9c27b0" },
          ].map(c => (
            <div key={c.label} className="shrink-0 w-[44%] min-w-[150px] rounded-lg py-6 text-center text-white shadow-md" style={{ background: c.bg }}>
              <p className="font-black text-lg" dir="ltr">{money(c.val)}</p>
              <p className="font-bold text-base mt-3">{c.label}</p>
            </div>
          ))}
        </div>
        {/* فترة التاريخ */}
        <div className="flex items-center gap-3">
          <label className="flex-1 relative">
            <span className="absolute -top-2 right-4 px-1 text-[10px] bg-white text-gray-500 z-10 rounded">من</span>
            <input type="date" value={dateFrom} max={dateTo || undefined} onChange={e => { setDateFrom(e.target.value); setExpandedId(null); }}
              className="ui-keep w-full bg-transparent border rounded-full px-4 py-3 text-sm text-center outline-none" style={{ borderColor: "var(--brand)", borderRadius: 9999, background: "var(--ui-field)" }} />
          </label>
          <label className="flex-1 relative">
            <span className="absolute -top-2 right-4 px-1 text-[10px] bg-white text-gray-500 z-10 rounded">إلى</span>
            <input type="date" value={dateTo} min={dateFrom || undefined} onChange={e => { setDateTo(e.target.value); setExpandedId(null); }}
              className="ui-keep w-full bg-transparent border rounded-full px-4 py-3 text-sm text-center outline-none" style={{ borderColor: "var(--brand)", borderRadius: 9999, background: "var(--ui-field)" }} />
          </label>
          <button onClick={hasDateFilter ? clearDateFilter : undefined} className="w-12 h-12 rounded-full flex items-center justify-center shadow-md shrink-0 active:scale-95" style={{ background: "var(--brand)", color: "var(--brand-contrast, #fff)" }} aria-label={hasDateFilter ? "مسح الفترة" : "بحث"}>
            {hasDateFilter ? <X size={20} /> : <CalendarDays size={20} />}
          </button>
        </div>
        {/* فلاتر الحالة (حبّات خضراء بعدّاد) */}
        <div className="flex flex-wrap gap-2.5">
          {[...filters].reverse().map(f => {
            const active = statusFilter === f.key;
            return (
              <button key={f.key} onClick={() => { setStatusFilter(f.key); setExpandedId(null); }}
                className="flex items-center gap-2 rounded-full px-3 py-2 text-xs font-black active:scale-95 transition-all"
                style={{ background: "var(--brand)", color: "var(--brand-contrast, #fff)", opacity: active ? 1 : 0.8, boxShadow: active ? "inset 0 0 0 2px rgba(0,0,0,.18)" : undefined }}>
                <span className="w-7 h-5 rounded-full bg-white/25 flex items-center justify-center text-[11px]">{counts[f.key]}</span>
                {f.key === 'all' ? 'الكل' : f.label}
              </button>
            );
          })}
        </div>
        <div>
          <span className="inline-block rounded-full px-5 py-2 text-sm font-bold border" style={{ color: "#f59e0b", borderColor: "#f59e0b" }} dir="ltr">
            {money(filteredTransactions.reduce((a, t) => a + (Number(t.amount) || 0), 0))} : إجمالي
          </span>
        </div>
      </>)}

      {!modernUi && (<>
      {/* بطاقة الرصيد: الحالي + إجمالي المشتريات + الوارد */}
      <div className="rounded-2xl p-4 text-white shadow-md relative overflow-hidden" style={{ background: "var(--drawer-header, var(--brand))" }}>
        <div className="absolute -left-8 -top-8 w-32 h-32 rounded-full bg-white/10" />
        <div className="absolute -right-6 -bottom-10 w-28 h-28 rounded-full bg-white/10" />
        <div className="relative">
          <p className="text-[11px] font-bold text-white/80 flex items-center gap-1.5"><Wallet size={13} /> رصيدك الحالي</p>
          <p className="text-3xl font-black mt-1 tracking-tight" dir="ltr" style={{ textAlign: "right" }}>{money(balance)}</p>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <div className="bg-white/15 rounded-xl px-3 py-2.5">
              <p className="text-[10px] font-bold text-white/80 flex items-center gap-1"><ShoppingBag size={11} /> إجمالي المشتريات</p>
              <p className="text-sm font-black mt-0.5" dir="ltr" style={{ textAlign: "right" }}>{money(totalPurchases)}</p>
            </div>
            <div className="bg-white/15 rounded-xl px-3 py-2.5">
              <p className="text-[10px] font-bold text-white/80 flex items-center gap-1"><ArrowDownCircle size={11} /> الوارد (إجمالي الشحن)</p>
              <p className="text-sm font-black mt-0.5" dir="ltr" style={{ textAlign: "right" }}>{money(totalIn)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* بطاقات الفلترة */}
      <div className="grid grid-cols-4 gap-2">
        {filters.map(f => {
          const active = statusFilter === f.key;
          return (
            <button
              key={f.key}
              onClick={() => { setStatusFilter(f.key); setExpandedId(null); }}
              className={`rounded-xl px-1.5 py-2.5 text-center border transition-all active:scale-95 ${active ? `${f.color} border-transparent shadow-sm` : 'bg-white border-gray-100 text-gray-600'}`}
            >
              <p className={`text-base font-black leading-none ${active ? '' : 'text-gray-800'}`}>{counts[f.key]}</p>
              <p className={`text-[10px] font-bold mt-1.5 leading-tight ${active ? 'text-white/90' : 'text-gray-500'}`}>{f.label}</p>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-gray-500">{filteredTransactions.length} عملية</p>
        <button
          onClick={() => setShowDatePicker(v => !v)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all active:scale-95 ${
            hasDateFilter ? 'bg-brand text-white border-transparent shadow-sm' : 'bg-white border-gray-100 text-gray-500'
          }`}
        >
          <CalendarDays size={14} /> {hasDateFilter ? 'فترة محددة' : 'تصفية بالتاريخ'}
        </button>
      </div>

      </>)}

      {/* منتقي فترة التاريخ */}
      {!modernUi && showDatePicker && (
        <div className="bg-white border border-gray-100 rounded-lg p-3 shadow-sm">
          <div className="flex items-center gap-2">
            <div className="flex-1 space-y-1">
              <label className="text-[10px] font-bold text-gray-400">من</label>
              <input type="date" value={dateFrom} max={dateTo || undefined} onChange={e => { setDateFrom(e.target.value); setExpandedId(null); }}
                className="w-full bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-sm outline-none focus:border-brand" />
            </div>
            <div className="flex-1 space-y-1">
              <label className="text-[10px] font-bold text-gray-400">حتى</label>
              <input type="date" value={dateTo} min={dateFrom || undefined} onChange={e => { setDateTo(e.target.value); setExpandedId(null); }}
                className="w-full bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-sm outline-none focus:border-brand" />
            </div>
            {hasDateFilter && (
              <button onClick={clearDateFilter} className="self-end p-2 mb-0.5 bg-gray-100 rounded-lg text-gray-500 active:scale-95 shrink-0">
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      )}

      <div className="space-y-3">
        {filteredTransactions.map(t => {
          const st = STATUS_META[statusOf(t.status)];
          const img = methodImage(t.method_name);
          const open = expandedId === t.id;
          const dt = new Date(t.created_at);
          const modernUi = typeof document !== "undefined" && document.documentElement.getAttribute("data-ui") === "modern";
          return (
            <React.Fragment key={t.id}>
            {modernUi && (
              <button onClick={() => setExpandedId(open ? null : t.id)}
                className="w-full flex items-center justify-between gap-2 rounded-2xl px-4 py-4 text-white active:scale-[0.99] transition-transform"
                style={{ background: "var(--brand)", color: "var(--brand-contrast, #fff)" }}>
                <span className="flex items-center gap-2 min-w-0">
                  <span className="font-black text-sm" dir="ltr">{money(t.amount)}</span>
                  <span className="font-bold text-sm truncate">{t.method_name}</span>
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="font-bold text-sm">{st.label}</span>
                  <span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"><ChevronDown size={18} className={`transition-transform ${open ? "rotate-180" : ""}`} /></span>
                </span>
              </button>
            )}
            {(!modernUi || open) && (
            <div className="relative bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm">
              <div className={`absolute top-0 bottom-0 right-0 w-1 ${st.bar}`} />
              <div
                onClick={() => setExpandedId(open ? null : t.id)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  const { title, rows } = buildPaymentShareData(t);
                  setShareTx({ title, rows, txId: t.id });
                }}
                className="pr-4 pl-3 py-3.5 cursor-pointer hover:bg-gray-50 transition-colors select-none"
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-gray-50 border border-gray-100 overflow-hidden flex items-center justify-center shrink-0">
                    {img ? <OptimizedImage src={img} width={96} height={96} alt={t.method_name} className="w-full h-full object-cover" />
                      : <Wallet size={20} className="text-gray-400" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-gray-800 truncate">{t.method_name}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">{dt.toLocaleDateString("ar-EG")} • {dt.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}</p>
                  </div>
                  <div className="text-left shrink-0">
                    <p className="font-black text-brand text-sm" dir="ltr">+{money(t.amount)}</p>
                    <span className={`inline-flex items-center gap-1 mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${st.soft}`}>
                      <st.Icon size={10} /> {st.label}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-dashed border-gray-100">
                  <button
                    onClick={(e) => { e.stopPropagation(); copyId(t.id); }}
                    className="flex items-center gap-1 text-[10px] font-bold text-gray-400 bg-gray-50 rounded-md px-2 py-1 active:scale-95"
                    aria-label="نسخ رقم العملية"
                  >
                    <Copy size={10} /> رقم العملية: <span className="text-gray-600 font-mono" dir="ltr">#TX{t.id}</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const { title, rows } = buildPaymentShareData(t);
                        setShareTx({ title, rows, txId: t.id });
                      }}
                      className="p-1 text-gray-300 hover:text-green-600 active:scale-95 transition-colors"
                      aria-label="مشاركة الدفعة"
                    >
                      <Share2 size={14} />
                    </button>
                    <ChevronDown size={16} className={`text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </div>
                </div>
              </div>

              {open && (
                <div className="px-4 pb-4 pt-3 border-t border-gray-50 space-y-3 bg-gray-50/50">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-400 text-xs">رقم العملية</p>
                      <p className="font-bold text-gray-700" dir="ltr" style={{ textAlign: "right" }}>#TX{t.id}</p>
                    </div>
                    <div>
                      <p className="text-gray-400 text-xs">تاريخ الطلب</p>
                      <p className="font-bold text-gray-700">{dt.toLocaleString("ar-EG")}</p>
                    </div>
                    <div>
                      <p className="text-gray-400 text-xs">طريقة الشحن</p>
                      <p className="font-bold text-gray-700">{t.method_name}</p>
                    </div>
                    <div>
                      <p className="text-gray-400 text-xs">المبلغ</p>
                      <p className="font-bold text-brand" dir="ltr" style={{ textAlign: "right" }}>{money(t.amount)}</p>
                    </div>
                  </div>
                {t.bonus_type && t.bonus_percent ? (() => {
                  // في "قيد التحقق"/"مرفوضة" لم تُطبَّق العمولة بعد على amount — فهو نفسه المبلغ الأصلي،
                  // ونحسب "المتوقع بعد العمولة" هنا للعرض فقط. أما في "مكتملة" فالعمولة مُطبَّقة فعلياً.
                  const isApproved = t.status === "approved";
                  const pct = Number(t.bonus_percent) || 0;
                  const baseAmount = isApproved ? Number(t.original_amount ?? t.amount) : Number(t.amount || 0);
                  const finalAmount = isApproved
                    ? Number(t.amount || 0)
                    : (t.bonus_type === "bonus" ? baseAmount * (1 + pct / 100) : baseAmount * (1 - pct / 100));
                  const diff = Math.abs(finalAmount - baseAmount);
                  return (
                    <div className={`rounded-lg p-3 border ${t.bonus_type === "bonus" ? "bg-green-50 border-green-100" : "bg-red-50 border-red-100"}`}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-gray-500 font-bold">المبلغ الأصلي</span>
                        <span className="font-bold text-gray-700">{baseAmount.toFixed(3)} $</span>
                      </div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className={`font-bold ${t.bonus_type === "bonus" ? "text-green-600" : "text-red-500"}`}>
                          {t.bonus_type === "bonus" ? `🎁 بونص ${t.bonus_percent}%` : `⚠️ عمولة ${t.bonus_percent}%`}
                        </span>
                        <span className={`font-bold ${t.bonus_type === "bonus" ? "text-green-600" : "text-red-500"}`}>
                          {t.bonus_type === "bonus" ? "+" : "-"}{diff.toFixed(3)} $
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-black/5">
                        <span className="text-gray-600 font-bold">{isApproved ? "المبلغ المشحون فعلياً" : "المبلغ المتوقع بعد الاعتماد"}</span>
                        <span className="font-black text-brand">{finalAmount.toFixed(3)} $</span>
                      </div>
                    </div>
                  );
                })() : null}
                {(() => {
                  const fields = parseCustomFieldsData(t.custom_fields_data);
                  if (fields.length > 0) {
                    return fields.filter(f => (f.value || "").trim()).map((f, idx) => (
                      f.type === "image" ? (
                        <div key={idx}>
                          <p className="text-gray-400 text-xs mb-2">{f.label}</p>
                          <div className="w-full h-48 bg-white rounded-md border border-gray-200 overflow-hidden">
                            <OptimizedImage src={f.value} width={600} quality={85} alt={f.label} className="w-full h-full object-contain" onClick={() => window.open(f.value, '_blank')} />
                          </div>
                        </div>
                      ) : (
                        <div key={idx}>
                          <p className="text-gray-400 text-xs">{f.label}</p>
                          <p className="text-gray-700 text-sm">{f.value}</p>
                        </div>
                      )
                    ));
                  }
                  return (
                    <>
                      {t.note && (
                        <div>
                          <p className="text-gray-400 text-xs">ملاحظات</p>
                          <p className="text-gray-700 text-sm">{t.note.replace(/\[sam-api\]\s*-?\s*/gi, "")}</p>
                        </div>
                      )}
                      {t.receipt_image_url && (
                        <div>
                          <p className="text-gray-400 text-xs mb-2">صورة الإيصال</p>
                          <div className="w-full h-48 bg-white rounded-md border border-gray-200 overflow-hidden">
                            <OptimizedImage
                              src={t.receipt_image_url}
                              width={600}
                              quality={85}
                              alt="Receipt"
                              className="w-full h-full object-contain"
                              onClick={() => window.open(t.receipt_image_url, '_blank')}
                            />
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
                </div>
              )}
            </div>
            )}
            </React.Fragment>
          );
        })}
        {filteredTransactions.length === 0 && (
          <div className="text-center py-20 space-y-4">
            <img
              src="https://i.ibb.co/GQXdcZ6W/1000030618-removebg-preview.png"
              alt="لا توجد عمليات دفع"
              className="w-36 h-36 object-contain mx-auto"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              draggable={false}
              onDragStart={e => e.preventDefault()}
              onContextMenu={e => e.preventDefault()}
            />
            <p className="text-gray-400">
              {hasDateFilter ? 'لا توجد عمليات دفع في هذه الفترة' : 'لا توجد عمليات دفع في هذا التصنيف'}
            </p>
            {hasDateFilter && (
              <button onClick={clearDateFilter} className="text-brand font-bold text-sm">مسح فلتر التاريخ</button>
            )}
          </div>
        )}
      </div>

      {showLedger && (
        <LedgerModal transactions={transactions} orders={orders} onClose={() => setShowLedger(false)} />
      )}

      {shareTx && (
        <OrderShareModal
          open={!!shareTx}
          onClose={() => setShareTx(null)}
          title={shareTx.title}
          rows={shareTx.rows}
          orderId={shareTx.txId}
          variant="payment"
        />
      )}
    </div>
  );
};

export default PaymentsPage;

import { AlertTriangle, ClipboardList, Coins, HandCoins, ShoppingCart, TrendingUp, Warehouse, Wallet } from "lucide-react";
import { formatAFN } from "@/components/storefront";
import { trpc } from "@/lib/trpc";

export const ORDER_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: "در انتظار", color: "#c6a783" },
  confirmed: { label: "تأیید شده", color: "#2bb39a" },
  preparing: { label: "در حال آماده‌سازی", color: "#8fae9f" },
  ready: { label: "آماده ارسال", color: "#3f8f7c" },
  out_for_delivery: { label: "در مسیر", color: "#176b60" },
  delivered: { label: "تحویل شده", color: "#0f4038" },
  cancelled: { label: "لغو شده", color: "#d9646b" },
};

const faDate = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString("fa-AF", { month: "short", day: "numeric", timeZone: "UTC" });

function Trend({ points }: { points: Array<{ day: string; total: number }> }) {
  const max = Math.max(...points.map(point => point.total), 1);
  const xy = points.map((point, index) => `${(index / (points.length - 1)) * 600},${170 - (point.total / max) * 150}`).join(" ");
  return <div className="dash-chart" dir="ltr">
    <svg viewBox="0 0 600 180" preserveAspectRatio="none" role="img" aria-label="روند فروش ۳۰ روز گذشته">
      {[20, 70, 120, 170].map(y => <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="#e8ede9" />)}
      <polygon points={`0,170 ${xy} 600,170`} fill="rgba(23,107,96,.13)" />
      <polyline points={xy} fill="none" stroke="#176b60" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
    </svg>
    <div><span>{faDate(points[0].day)}</span><span>{faDate(points[points.length - 1].day)}</span></div>
  </div>;
}

function Donut({ statuses }: { statuses: Array<{ status: string; value: number }> }) {
  const total = statuses.reduce((sum, row) => sum + row.value, 0);
  let offset = 25;
  return <div className="dash-donut">
    <svg viewBox="0 0 42 42" role="img" aria-label="وضعیت سفارش‌ها">
      <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#e8ede9" strokeWidth="6" />
      {total > 0 && statuses.map(row => {
        const share = (row.value / total) * 100;
        const circle = <circle key={row.status} cx="21" cy="21" r="15.9155" fill="none" stroke={ORDER_STATUS[row.status]?.color} strokeWidth="6" strokeDasharray={`${share} ${100 - share}`} strokeDashoffset={offset} />;
        offset -= share;
        return circle;
      })}
      <text x="21" y="22.5" textAnchor="middle" fontSize="8" fontWeight="800" fill="#253832">{total.toLocaleString("fa-AF")}</text>
      <text x="21" y="28" textAnchor="middle" fontSize="3" fill="#66776f">کل سفارش‌ها</text>
    </svg>
    <ul>{statuses.map(row => <li key={row.status}><i style={{ background: ORDER_STATUS[row.status]?.color }} />{ORDER_STATUS[row.status]?.label}<b>{row.value.toLocaleString("fa-AF")}</b></li>)}</ul>
  </div>;
}

export default function DashboardPanel({ summary, openOrders }: { summary?: any; openOrders: () => void }) {
  const insights = trpc.admin.insights.useQuery();
  if (insights.error) return <div className="error-banner">{insights.error.message}</div>;
  if (!insights.data) return <div className="loading-line" />;
  const data = insights.data;
  const cards = [
    { label: "فروش امروز", value: formatAFN(data.todaySales), icon: ShoppingCart },
    { label: "فروش این ماه", value: formatAFN(data.monthSales), icon: Wallet },
    { label: "سود ناخالص ماه", value: formatAFN(data.monthProfit), icon: TrendingUp },
    { label: "کل سفارش‌ها", value: (summary?.orders ?? 0).toLocaleString("fa-AF"), icon: ClipboardList },
    { label: "در انتظار بررسی", value: (summary?.pending ?? 0).toLocaleString("fa-AF"), icon: AlertTriangle },
    { label: "ارزش موجودی انبار", value: formatAFN(data.stockValue), icon: Warehouse },
    { label: "بدهی به تأمین‌کننده", value: formatAFN(data.supplierPayable), icon: HandCoins },
    { label: "موجودی کم", value: (summary?.lowStock ?? 0).toLocaleString("fa-AF"), icon: Coins },
  ];
  return <>
    <div className="metrics-grid">{cards.map(card => { const Icon = card.icon; return <div className="metric-card" key={card.label}><div className="metric-icon"><Icon size={19} /></div><span>{card.label}</span><strong>{card.value}</strong></div>; })}</div>
    <div className="dash-grid">
      <section className="admin-card dash-wide"><h2>روند فروش تحویل‌شده (۳۰ روز)</h2><Trend points={data.trend} /></section>
      <section className="admin-card"><h2>وضعیت سفارش‌ها</h2><Donut statuses={data.statuses} /></section>
      <section className="admin-card"><h2>هشدار موجودی پایین</h2>{data.lowStock.length ? <ul className="dash-list">{data.lowStock.map(row => <li key={row.id}><span>{row.name}</span><b className="dash-pill danger">{row.quantity} / {row.minimum}</b></li>)}</ul> : <p className="dash-none">موردی نیست.</p>}</section>
      <section className="admin-card"><h2>نزدیک به تاریخ انقضا</h2>{data.expiring.length ? <ul className="dash-list">{data.expiring.map(row => <li key={row.id}><span>{row.name}<small>{row.quantity} عدد</small></span><b className={`dash-pill ${row.daysLeft <= 30 ? "danger" : ""}`}>{row.daysLeft < 0 ? "گذشته" : `${row.daysLeft.toLocaleString("fa-AF")} روز`}</b></li>)}</ul> : <p className="dash-none">در ۹۰ روز آینده موردی نیست.</p>}</section>
      <section className="admin-card dash-full"><div className="admin-card-head"><h2>آخرین سفارش‌ها</h2><button className="text-link" onClick={openOrders}>مشاهده همه</button></div>{summary?.recent?.length ? <ul className="dash-list">{summary.recent.map((order: any) => <li key={order.id}><span><strong dir="ltr">{order.orderNumber}</strong><small>{order.deliveryArea}</small></span><span>{formatAFN(order.total)}</span><b className="dash-pill">{ORDER_STATUS[order.status]?.label ?? order.status}</b></li>)}</ul> : <p className="dash-none">هنوز سفارشی ثبت نشده است.</p>}</section>
    </div>
  </>;
}

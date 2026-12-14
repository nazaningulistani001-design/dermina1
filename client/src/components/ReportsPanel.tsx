import { useState } from "react";
import { formatAFN } from "@/components/storefront";
import { trpc } from "@/lib/trpc";

const kabulDate = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kabul", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const typeLabel = { purchase: "خرید", payment: "پرداخت", return: "مرجوعی" } as const;

export default function ReportsPanel() {
  const [range, setRange] = useState(() => ({ from: kabulDate(new Date(Date.now() - 6 * 86_400_000)), to: kabulDate(new Date()) }));
  const [supplierId, setSupplierId] = useState("");
  const valid = Boolean(range.from && range.to && range.from <= range.to);
  const profit = trpc.admin.profitReport.useQuery(range, { enabled: valid });
  const suppliers = trpc.admin.supplierOverview.useQuery();
  const statement = trpc.admin.supplierStatement.useQuery({ supplierId: Number(supplierId), ...range }, { enabled: valid && supplierId !== "" });
  const failed = (retry: () => void) => <p>اطلاعات دریافت نشد. <button type="button" className="text-link" onClick={retry}>تلاش دوباره</button></p>;
  const report = profit.data;
  const bill = statement.data;

  return <>
    <section className="admin-card">
      <div className="admin-card-head"><div><span className="eyebrow">پیش‌فرض: ۷ روز آخر</span><h2>بازهٔ گزارش</h2></div></div>
      <div className="admin-form"><div className="form-grid">
        <label>از (میلادی)<input type="date" value={range.from} onChange={e => setRange({ ...range, from: e.target.value })} /></label>
        <label>تا<input type="date" value={range.to} onChange={e => setRange({ ...range, to: e.target.value })} /></label>
      </div></div>
      {!valid && <p>تاریخ شروع باید قبل از تاریخ پایان باشد.</p>}
    </section>
    <section className="admin-card">
      <div className="admin-card-head"><div><span className="eyebrow">سفارش‌های ثبت‌شده در این بازه که تحویل شده‌اند</span><h2>سود ناخالص</h2></div></div>
      {profit.isError ? failed(() => profit.refetch()) : !report ? <p>…</p> : <div className="batch-list">
        <article className="batch-item">
          <p>تعداد سفارش: {report.orders}</p>
          <p>فروش کالا: {formatAFN(report.revenue)}</p>
          <p>قیمت خرید: {formatAFN(report.cost)}</p>
          <p><strong>سود ناخالص: <bdi>{formatAFN(report.grossProfit)}</bdi></strong></p>
          <small>کرایهٔ دریافتی ({formatAFN(report.deliveryFees)}) و مصارف فروشگاه در این سود حساب نشده است.</small>
          {report.estimatedUnits > 0 && <small>{report.estimatedUnits} عدد بدون Batch با قیمت خرید فعلی محصول تخمین زده شده است.</small>}
        </article>
        {report.products.map(row => <article className="batch-item" key={row.productId}><strong>{row.name}</strong><p>{row.quantity} عدد · فروش {formatAFN(row.revenue)} · سود <bdi>{formatAFN(row.profit)}</bdi></p></article>)}
      </div>}
    </section>
    <section className="admin-card">
      <div className="admin-card-head"><h2>صورت‌حساب تأمین‌کننده</h2></div>
      <div className="admin-form"><label>تأمین‌کننده<select value={supplierId} onChange={e => setSupplierId(e.target.value)}><option value="">انتخاب کنید</option>{suppliers.data?.suppliers.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label></div>
      {suppliers.isError && failed(() => suppliers.refetch())}
      {statement.isError ? failed(() => statement.refetch()) : bill && supplierId !== "" && <div className="batch-list">
        <article className="batch-item">
          <p>بدهی اول دوره: <bdi>{formatAFN(bill.opening)}</bdi></p>
          <p>خرید: {formatAFN(bill.purchases)}</p>
          <p>پرداخت: {formatAFN(bill.payments)}</p>
          <p>مرجوعی: {formatAFN(bill.returns)}</p>
          <p><strong>بدهی آخر دوره: <bdi>{formatAFN(bill.closing)}</bdi></strong></p>
        </article>
        {bill.entries.map(({ entry, productName }) => <article className="batch-item" key={entry.id}><strong>{typeLabel[entry.type]} · <bdi>{formatAFN(Math.abs(entry.amount))}</bdi></strong><small>{new Date(entry.createdAt).toLocaleDateString("fa-AF")} {productName ?? entry.note ?? ""}</small></article>)}
      </div>}
    </section>
  </>;
}

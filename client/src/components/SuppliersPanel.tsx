import { useState } from "react";
import { toast } from "sonner";
import { formatAFN } from "@/components/storefront";
import { trpc } from "@/lib/trpc";

/** crypto.randomUUID is missing on plain-HTTP and older phone browsers. */
function newKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
}

const typeLabel = { purchase: "خرید", payment: "پرداخت", return: "مرجوعی" } as const;
const emptyReceipt = { supplierId: "", productId: "", quantity: "", unitCost: "", batchCode: "", expiryDate: "" };

export default function SuppliersPanel() {
  const overview = trpc.admin.supplierOverview.useQuery();
  const [supplier, setSupplier] = useState({ name: "", phone: "", terms: "" });
  const [receipt, setReceipt] = useState(emptyReceipt);
  const [payment, setPayment] = useState({ supplierId: "", amount: "", note: "" });
  const [returns, setReturns] = useState<Record<number, string>>({});
  // One key per intended operation: kept after a failure so a retry cannot post twice.
  const [keys, setKeys] = useState({ receipt: newKey(), payment: newKey(), returns: newKey() });

  const done = (message: string) => { toast.success(message); overview.refetch(); };
  const onError = (error: { message: string }) => { toast.error(error.message || "ثبت نشد. اتصال را بررسی کنید."); };
  const create = trpc.admin.createSupplier.useMutation({ onError, onSuccess: () => { setSupplier({ name: "", phone: "", terms: "" }); done("تأمین‌کننده ثبت شد"); } });
  const receive = trpc.admin.receiveStock.useMutation({ onError, onSuccess: () => { setReceipt(emptyReceipt); setKeys(value => ({ ...value, receipt: newKey() })); done("کالا دریافت شد"); } });
  const pay = trpc.admin.paySupplier.useMutation({ onError, onSuccess: () => { setPayment({ supplierId: "", amount: "", note: "" }); setKeys(value => ({ ...value, payment: newKey() })); done("پرداخت ثبت شد"); } });
  const giveBack = trpc.admin.returnToSupplier.useMutation({ onError, onSuccess: () => { setReturns({}); setKeys(value => ({ ...value, returns: newKey() })); done("مرجوعی ثبت شد"); } });

  if (overview.isLoading) return <section className="admin-card"><p>در حال دریافت…</p></section>;
  if (!overview.data) return <section className="admin-card"><p>اطلاعات دریافت نشد.</p><button type="button" className="text-link" onClick={() => overview.refetch()}>تلاش دوباره</button></section>;
  const data = overview.data;
  const supplierOptions = data.suppliers.map(row => <option key={row.id} value={row.id}>{row.name}</option>);
  const totalDue = data.suppliers.reduce((total, row) => total + row.balance, 0);

  return <>
    <section className="admin-card">
      <div className="admin-card-head"><div><span className="eyebrow">مجموع بدهی: {formatAFN(totalDue)}</span><h2>تأمین‌کننده‌ها</h2></div></div>
      {data.suppliers.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>نام</th><th>تلفن</th><th>بدهی ما</th></tr></thead><tbody>{data.suppliers.map(row => <tr key={row.id}><td><strong>{row.name}</strong><small>{row.terms}</small></td><td dir="ltr">{row.phone}</td><td>{formatAFN(row.balance)}</td></tr>)}</tbody></table></div> : <p>هنوز تأمین‌کننده‌ای ثبت نشده است.</p>}
    </section>
    <div className="admin-content-grid">
      <section className="admin-card">
        <div className="admin-card-head"><h2>دریافت کالا</h2></div>
        <form className="admin-form" onSubmit={event => { event.preventDefault(); receive.mutate({ supplierId: Number(receipt.supplierId), productId: Number(receipt.productId), quantity: Number(receipt.quantity), unitCost: Number(receipt.unitCost), batchCode: receipt.batchCode || undefined, expiryDate: receipt.expiryDate || null, requestKey: keys.receipt }); }}>
          <label>تأمین‌کننده<select required value={receipt.supplierId} onChange={e => setReceipt({ ...receipt, supplierId: e.target.value })}><option value="">انتخاب کنید</option>{supplierOptions}</select></label>
          <label>محصول<select required value={receipt.productId} onChange={e => setReceipt({ ...receipt, productId: e.target.value })}><option value="">انتخاب کنید</option>{data.products.map(row => <option key={row.id} value={row.id}>{row.name} — {row.sku}</option>)}</select></label>
          <div className="form-grid">
            <label>تعداد<input required type="number" inputMode="numeric" min="1" step="1" value={receipt.quantity} onChange={e => setReceipt({ ...receipt, quantity: e.target.value })} /></label>
            <label>قیمت خرید هر عدد<input required type="number" inputMode="numeric" min="1" step="1" value={receipt.unitCost} onChange={e => setReceipt({ ...receipt, unitCost: e.target.value })} /></label>
            <label>کد Batch<input value={receipt.batchCode} onChange={e => setReceipt({ ...receipt, batchCode: e.target.value })} /></label>
            <label>تاریخ انقضا (میلادی)<input type="date" min={data.today} value={receipt.expiryDate} onChange={e => setReceipt({ ...receipt, expiryDate: e.target.value })} /></label>
          </div>
          <button type="submit" className="button button-primary full-button" disabled={receive.isPending}>ثبت دریافت</button>
        </form>
      </section>
      <section className="admin-card">
        <div className="admin-card-head"><h2>تسویه (پرداخت)</h2></div>
        <form className="admin-form" onSubmit={event => { event.preventDefault(); pay.mutate({ supplierId: Number(payment.supplierId), amount: Number(payment.amount), note: payment.note || undefined, requestKey: keys.payment }); }}>
          <label>تأمین‌کننده<select required value={payment.supplierId} onChange={e => setPayment({ ...payment, supplierId: e.target.value })}><option value="">انتخاب کنید</option>{supplierOptions}</select></label>
          <label>مبلغ (AFN)<input required type="number" inputMode="numeric" min="1" step="1" value={payment.amount} onChange={e => setPayment({ ...payment, amount: e.target.value })} /></label>
          <label>یادداشت<input value={payment.note} onChange={e => setPayment({ ...payment, note: e.target.value })} /></label>
          <button type="submit" className="button button-primary full-button" disabled={pay.isPending}>ثبت پرداخت</button>
        </form>
        <div className="admin-card-head"><h2>تأمین‌کننده جدید</h2></div>
        <form className="admin-form" onSubmit={event => { event.preventDefault(); create.mutate({ name: supplier.name, phone: supplier.phone || undefined, terms: supplier.terms || undefined }); }}>
          <label>نام<input required minLength={2} value={supplier.name} onChange={e => setSupplier({ ...supplier, name: e.target.value })} /></label>
          <label>تلفن<input dir="ltr" inputMode="tel" value={supplier.phone} onChange={e => setSupplier({ ...supplier, phone: e.target.value })} /></label>
          <label>شرایط (تسویه و مرجوعی)<input value={supplier.terms} onChange={e => setSupplier({ ...supplier, terms: e.target.value })} /></label>
          <button type="submit" className="button button-primary full-button" disabled={create.isPending}>افزودن</button>
        </form>
      </section>
    </div>
    <section className="admin-card">
      <div className="admin-card-head"><div><span className="eyebrow">نزدیک‌ترین انقضا اول</span><h2>موجودی Batchها و مرجوعی</h2></div></div>
      {data.batches.length ? <div className="batch-list">{data.batches.map(({ batch, productName, supplierName }) => <article className="batch-item" key={batch.id}>
        <div><strong>{productName}</strong><small>{supplierName} · {batch.batchCode || `#${batch.id}`}</small></div>
        <p>انقضا: <bdi dir="ltr">{batch.expiryDate || "—"}</bdi> · باقی: {batch.remainingQuantity}{batch.expiryDate && batch.expiryDate < data.today ? <b> · تاریخ‌گذشته</b> : null}</p>
        <form className="batch-return" onSubmit={event => { event.preventDefault(); giveBack.mutate({ batchId: batch.id, quantity: Number(returns[batch.id]), requestKey: keys.returns }); }}>
          <input required type="number" inputMode="numeric" min="1" max={batch.remainingQuantity} step="1" aria-label={`تعداد مرجوعی ${productName}`} placeholder="تعداد مرجوعی" value={returns[batch.id] ?? ""} onChange={e => { setReturns({ [batch.id]: e.target.value }); setKeys(value => ({ ...value, returns: newKey() })); }} />
          <button type="submit" className="button button-small" disabled={giveBack.isPending}>ثبت مرجوعی</button>
        </form>
      </article>)}</div> : <p>هنوز کالایی با Batch دریافت نشده است.</p>}
    </section>
    <section className="admin-card">
      <div className="admin-card-head"><h2>۳۰ ثبت آخر حساب</h2></div>
      {data.ledger.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>تاریخ</th><th>تأمین‌کننده</th><th>نوع</th><th>مبلغ</th></tr></thead><tbody>{data.ledger.map(({ entry, supplierName }) => <tr key={entry.id}><td>{new Date(entry.createdAt).toLocaleDateString("fa-AF")}</td><td>{supplierName}<small>{entry.note}</small></td><td>{typeLabel[entry.type]}</td><td dir="ltr">{formatAFN(entry.amount)}</td></tr>)}</tbody></table></div> : <p>ثبتی وجود ندارد.</p>}
    </section>
  </>;
}

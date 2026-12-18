import { useState } from "react";
import { trpc } from "@/lib/trpc";

const EMPTY = { code: "", discountType: "percent" as "percent" | "fixed", discountValue: "", maxDiscount: "", minimumOrder: "0", startsAt: "", expiresAt: "", usageLimit: "", perCustomerLimit: "", productIds: "", categoryIds: "" };
const num = (value: string) => (value.trim() ? Number(value) : null);
const date = (value: string) => (value ? new Date(value) : null);

const NOTICE_LABEL: Record<string, string> = { sent: "ارسال شد", failed: "ناموفق", skipped: "ارسال نشد (تنظیم نشده)" };
export default function PromoPanel() {
  const coupons = trpc.admin.coupons.useQuery();
  const consultations = trpc.admin.consultations.useQuery();
  const notices = trpc.admin.orderNotifications.useQuery();
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState("");
  const create = trpc.admin.createCoupon.useMutation({ onSuccess: () => { setForm(EMPTY); setMessage("کد ساخته شد و غیرفعال است؛ پس از بررسی آن را فعال کنید."); coupons.refetch(); }, onError: e => setMessage(e.message) });
  const toggle = trpc.admin.setCouponActive.useMutation({ onSuccess: () => coupons.refetch() });
  const status = trpc.admin.setConsultationStatus.useMutation({ onSuccess: () => consultations.refetch() });
  const set = (key: keyof typeof EMPTY, value: string) => setForm(current => ({ ...current, [key]: value }));
  const submit = (event: React.FormEvent) => {
    event.preventDefault(); setMessage("");
    create.mutate({ code: form.code, discountType: form.discountType, discountValue: Number(form.discountValue), maxDiscount: num(form.maxDiscount), minimumOrder: Number(form.minimumOrder || 0), startsAt: date(form.startsAt), expiresAt: date(form.expiresAt), usageLimit: num(form.usageLimit), perCustomerLimit: num(form.perCustomerLimit), productIds: form.productIds || null, categoryIds: form.categoryIds || null });
  };
  return <div className="admin-content-grid">
    <section className="admin-card"><h2>کد تخفیف جدید</h2><p>هر کد تازه غیرفعال ساخته می‌شود و تا تأیید شما کار نمی‌کند. اعتبار کد هنگام ثبت سفارش در سرور بررسی می‌شود.</p>
      <form className="admin-form" onSubmit={submit}>
        <label>کد (حروف انگلیسی/عدد)<input required dir="ltr" value={form.code} onChange={e => set("code", e.target.value)} placeholder="WELCOME10" /></label>
        <label>نوع تخفیف<select value={form.discountType} onChange={e => set("discountType", e.target.value)}><option value="percent">درصدی</option><option value="fixed">مبلغ ثابت (افغانی)</option></select></label>
        <label>مقدار تخفیف<input required type="number" min="1" value={form.discountValue} onChange={e => set("discountValue", e.target.value)} /></label>
        <label>سقف تخفیف (افغانی، اختیاری)<input type="number" min="1" value={form.maxDiscount} onChange={e => set("maxDiscount", e.target.value)} /></label>
        <label>حداقل مبلغ سفارش<input type="number" min="0" value={form.minimumOrder} onChange={e => set("minimumOrder", e.target.value)} /></label>
        <label>شروع<input type="datetime-local" value={form.startsAt} onChange={e => set("startsAt", e.target.value)} /></label>
        <label>پایان<input type="datetime-local" value={form.expiresAt} onChange={e => set("expiresAt", e.target.value)} /></label>
        <label>سقف کل استفاده<input type="number" min="1" value={form.usageLimit} onChange={e => set("usageLimit", e.target.value)} /></label>
        <label>سقف برای هر مشتری<input type="number" min="1" value={form.perCustomerLimit} onChange={e => set("perCustomerLimit", e.target.value)} /></label>
        <label>شناسهٔ محصولات مجاز (با ویرگول، اختیاری)<input dir="ltr" value={form.productIds} onChange={e => set("productIds", e.target.value)} /></label>
        <label>شناسهٔ دسته‌های مجاز (با ویرگول، اختیاری)<input dir="ltr" value={form.categoryIds} onChange={e => set("categoryIds", e.target.value)} /></label>
        <button className="button button-primary full-button" disabled={create.isPending}>ساخت کد (غیرفعال)</button>
      </form>{message && <p role="status">{message}</p>}</section>
    <section className="admin-card"><h2>کدهای تخفیف</h2>
      {(coupons.data ?? []).length === 0 ? <p>هنوز کدی ساخته نشده است.</p> : <ul className="review-admin-list">{(coupons.data ?? []).map((c: any) => <li key={c.id}><span dir="ltr"><b>{c.code}</b></span><span>{c.discountType === "percent" ? `${c.discountValue}٪` : `${c.discountValue} افغانی`} · استفاده: {c.usedCount}{c.usageLimit ? `/${c.usageLimit}` : ""} · {c.isActive ? "فعال" : "غیرفعال"}</span><button onClick={() => toggle.mutate({ id: c.id, isActive: !c.isActive })}>{c.isActive ? "غیرفعال کن" : "فعال کن"}</button></li>)}</ul>}</section>
    <section className="admin-card"><h2>درخواست‌های مشاورهٔ دکتر</h2><p>این اطلاعات فقط با رضایت مشتری ثبت شده و فقط برای مدیر قابل دیدن است.</p>
      {(consultations.data ?? []).length === 0 ? <p>درخواستی ثبت نشده است.</p> : <ul className="review-admin-list">{(consultations.data ?? []).map((r: any) => <li key={r.id}><span><b>{r.name}</b> · <span dir="ltr">{r.whatsapp}</span> · {r.subject}{r.message ? ` — ${r.message}` : ""}</span><select value={r.requestStatus} onChange={e => status.mutate({ id: r.id, status: e.target.value as any })}><option value="new">جدید</option><option value="contacted">پاسخ داده شد</option><option value="closed">بسته</option></select></li>)}</ul>}</section>
    <section className="admin-card"><h2>اعلان سفارش به تلگرام</h2>
      <p>{notices.data?.configured ? "اعلان تلگرام تنظیم شده است." : "اعلان تلگرام هنوز تنظیم نشده است. متغیرهای TELEGRAM_BOT_TOKEN و TELEGRAM_CHAT_ID را در نتلیفای بگذارید."} پیام فقط شمارهٔ سفارش، مبلغ و تعداد اقلام را دارد.</p>
      {(notices.data?.items ?? []).length === 0 ? <p>هنوز اعلانی ثبت نشده است.</p> : <ul className="review-admin-list">{(notices.data?.items ?? []).map((n: any) => <li key={n.id}><span dir="ltr"><b>{n.orderNumber}</b></span><span>{NOTICE_LABEL[n.notifyStatus] ?? n.notifyStatus}{n.notifyStatus === "failed" ? ` (${n.detail})` : ""}</span></li>)}</ul>}</section>
  </div>;
}

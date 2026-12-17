import { useState } from "react";
import { trpc } from "@/lib/trpc";

export default function DemoPanel() {
  const status = trpc.admin.demoStatus.useQuery();
  const reviews = trpc.admin.reviews.useQuery();
  const utils = trpc.useUtils();
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ displayName: "", rating: 5, body: "" });
  const refresh = () => { status.refetch(); reviews.refetch(); utils.catalog.invalidate(); };
  const seed = trpc.admin.demoSeed.useMutation({ onSuccess: r => { setMessage(`${r.created} محصول نمونه ساخته شد (${r.alreadyThere} مورد از قبل بود).`); refresh(); }, onError: e => setMessage(e.message) });
  const remove = trpc.admin.demoRemove.useMutation({ onSuccess: r => { setMessage(`${r.deleted} محصول نمونه حذف شد؛ ${r.archived} مورد چون در سفارش بود بایگانی شد.`); refresh(); }, onError: e => setMessage(e.message) });
  const add = trpc.admin.addReview.useMutation({ onSuccess: () => { setForm({ displayName: "", rating: 5, body: "" }); refresh(); }, onError: e => setMessage(e.message) });
  const setStatus = trpc.admin.setReviewStatus.useMutation({ onSuccess: refresh });
  const del = trpc.admin.deleteReview.useMutation({ onSuccess: refresh });
  const s = status.data;
  return <section className="admin-card" data-testid="demo-panel">
    <h2>محصولات و نظرهای نمونه (DEMO)</h2>
    <p>محصول نمونه فقط برای دیدن شکل فروشگاه است، با برچسب «نمونه نمایشی» نشان داده می‌شود و باید پیش از شروع فروش واقعی حذف شود. محصولات واقعی و سفارش‌ها هرگز تغییر نمی‌کنند. اجرای دوباره، تکراری نمی‌سازد.</p>
    <p><strong data-testid="demo-count">محصول نمونه: {s?.demoProducts ?? "…"}</strong> · محصول واقعی: {s?.realProducts ?? "…"} · نظر نمونه: {s?.demoReviews ?? "…"}</p>
    {s && s.perCategory.length > 0 && <ul className="demo-categories">{s.perCategory.map(row => <li key={row.slug}>{row.name}: {row.total}</li>)}</ul>}
    <div className="form-actions">
      <button className="button button-primary" disabled={seed.isPending} onClick={() => { if (confirm("۱۵۰ محصول نمونه (۱۵ مورد برای هر دسته‌بندی) و ۳ نظر نمونه اضافه شود؟")) seed.mutate(); }}>افزودن ۱۵۰ محصول نمونه</button>
      <button className="button button-secondary" disabled={remove.isPending} onClick={() => { if (confirm("همهٔ محصولات و نظرهای نمونه حذف شوند؟ محصولات واقعی دست نمی‌خورند.")) remove.mutate({ confirm: true }); }}>حذف محصولات نمونه</button>
    </div>
    {message && <p role="status">{message}</p>}
    <h3>نظر مشتریان</h3>
    <ul className="review-admin-list">{(reviews.data ?? []).map((r: any) => <li key={r.id}><span>{r.displayName} · {r.rating}★ {r.isDemo ? "(نمونه)" : ""} · {r.status === "published" ? "منتشر" : "پنهان"}</span><button onClick={() => setStatus.mutate({ id: r.id, status: r.status === "published" ? "hidden" : "published" })}>{r.status === "published" ? "پنهان" : "انتشار"}</button><button onClick={() => { if (confirm("حذف شود؟")) del.mutate({ id: r.id }); }}>حذف</button></li>)}</ul>
    <form className="review-admin-form" onSubmit={e => { e.preventDefault(); add.mutate(form); }}>
      <input required minLength={2} placeholder="نام نمایشی" value={form.displayName} onChange={e => setForm({ ...form, displayName: e.target.value })} />
      <select value={form.rating} onChange={e => setForm({ ...form, rating: Number(e.target.value) })}>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} ستاره</option>)}</select>
      <textarea required minLength={5} placeholder="متن نظر واقعی مشتری (با اجازهٔ او)" value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} />
      <button className="button button-primary" disabled={add.isPending}>افزودن نظر واقعی</button>
    </form>
  </section>;
}

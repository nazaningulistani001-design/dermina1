import { ShieldAlert, CheckCircle2, ChevronDown, Clock, Heart, Mail, MapPin, MessageCircle, PackageSearch, Phone, SearchX, Send } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { DeliveryEstimator } from "@/components/DeliveryEstimator";
import RichText from "@/components/RichText";
import { Breadcrumbs, formatAFN, PageFrame, ProductCard, SocialIcons, useContacts } from "@/components/storefront";
import { usePageMeta } from "@/lib/meta";
import { trpc } from "@/lib/trpc";
import { useWishlist } from "@/lib/wishlist";

const formatDate = (value: string | Date) => new Intl.DateTimeFormat("fa-AF", { dateStyle: "long" }).format(new Date(value));

/** About page and the six policy pages share one layout; their text is edited in the admin panel. */
export function ContentPage({ slug, description }: { slug: "about" | "privacy" | "terms" | "shipping" | "returns" | "payment" | "guide"; description: string }) {
  const { data, isLoading, error } = trpc.content.page.useQuery({ slug });
  usePageMeta(data?.title ?? "DERMINA", description);
  return <PageFrame><main><Breadcrumbs current={data?.title ?? "…"} />
    <section className="container content-page">
      {isLoading ? <div className="loading-line" /> : error || !data ? <ErrorState /> : <>
        <span className="eyebrow">DERMINA</span><h1>{data.title}</h1>
        <RichText text={data.body} />
        {slug === "shipping" && <DeliveryEstimator />}
        <p className="content-date"><Clock size={14} /> {data.updatedAt ? `آخرین به‌روزرسانی: ${formatDate(data.updatedAt)}` : "متن اولیه فروشگاه"}</p>
        <div className="content-links"><Link href="/contact">سؤالی دارید؟ با ما تماس بگیرید</Link><Link href="/faq">پرسش‌های متداول</Link></div>
      </>}
    </section></main></PageFrame>;
}

function ErrorState() {
  return <div className="state-box"><SearchX size={30} /><h2>بارگذاری ممکن نشد</h2><p>اتصال اینترنت را بررسی کنید و دوباره امتحان کنید.</p><button className="button button-outline" onClick={() => window.location.reload()}>تلاش دوباره</button></div>;
}

export function FaqPage() {
  usePageMeta("پرسش‌های متداول", "پاسخ سؤال‌های رایج درباره سفارش، پرداخت، ارسال و مرجوعی در DERMINA.");
  const { data = [], isLoading } = trpc.content.faq.useQuery();
  return <PageFrame><main><Breadcrumbs current="پرسش‌های متداول" />
    <section className="container content-page"><span className="eyebrow">راهنما</span><h1>پرسش‌های متداول</h1>
      {isLoading ? <div className="loading-line" /> : <div className="faq-list">{data.map((item, index) => <details key={index}><summary>{item.q} <ChevronDown size={17} /></summary><p>{item.a}</p></details>)}</div>}
      <div className="content-links"><Link href="/guide">راهنمای خرید</Link><Link href="/contact">پاسخ خود را پیدا نکردید؟</Link></div>
    </section></main></PageFrame>;
}

export function ContactPage() {
  usePageMeta("تماس با ما", "با DERMINA در کابل تماس بگیرید: تلفن، واتساپ، ایمیل یا فرم تماس.");
  const c = useContacts();
  const [form, setForm] = useState({ name: "", phone: "", subject: "", message: "" });
  const [sent, setSent] = useState(false);
  const submit = trpc.contact.submit.useMutation({ onSuccess: () => { setSent(true); setForm({ name: "", phone: "", subject: "", message: "" }); } });
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: event.target.value });
  return <PageFrame><main><Breadcrumbs current="تماس با ما" />
    <section className="container content-page contact-grid">
      <div><span className="eyebrow">ارتباط با DERMINA</span><h1>تماس با ما</h1><p className="muted">برای پرسش درباره محصول، سفارش یا همکاری پیام بفرستید.</p>
        <div className="contact-list">
          <a href={`tel:+${c.whatsappUrl.split("/").pop()}`}><Phone size={18} /> تلفن <bdi dir="ltr">{c.phone}</bdi></a>
          <a href={c.whatsappUrl} target="_blank" rel="noreferrer"><MessageCircle size={18} /> واتساپ <bdi dir="ltr">{c.whatsapp}</bdi></a>
          <a href={`mailto:${c.email}`}><Mail size={18} /> <bdi dir="ltr">{c.email}</bdi></a>
          <span><MapPin size={18} /> کابل، افغانستان</span>
        </div>
        <SocialIcons />
      </div>
      <form className="contact-form" onSubmit={event => { event.preventDefault(); setSent(false); submit.mutate(form); }}>
        {sent && <div className="success-banner"><CheckCircle2 size={18} /> پیام شما ثبت شد. در اولین فرصت پاسخ می‌دهیم.</div>}
        {submit.error && <div className="error-banner">{submit.error.message}</div>}
        <label>نام<input required minLength={2} maxLength={160} value={form.name} onChange={set("name")} autoComplete="name" /></label>
        <label>شماره تماس<input required minLength={5} maxLength={40} inputMode="tel" dir="ltr" value={form.phone} onChange={set("phone")} autoComplete="tel" /></label>
        <label>موضوع<input required minLength={2} maxLength={200} value={form.subject} onChange={set("subject")} /></label>
        <label>پیام<textarea required minLength={5} maxLength={3000} rows={5} value={form.message} onChange={set("message")} /></label>
        <button className="button button-primary" disabled={submit.isPending}><Send size={16} /> {submit.isPending ? "در حال ارسال…" : "ارسال پیام"}</button>
      </form>
    </section></main></PageFrame>;
}

const STEPS = [
  { key: "pending", label: "در انتظار تأیید" },
  { key: "confirmed", label: "تأیید شده" },
  { key: "preparing", label: "در حال آماده‌سازی" },
  { key: "ready", label: "آماده ارسال" },
  { key: "out_for_delivery", label: "ارسال شده" },
  { key: "delivered", label: "تحویل داده شده" },
];

export function TrackPage() {
  usePageMeta("پیگیری سفارش", "وضعیت سفارش خود را در DERMINA با شماره سفارش و شماره تماس ببینید.");
  const params = new URLSearchParams(window.location.search);
  const [orderNumber, setOrderNumber] = useState(params.get("order") ?? "");
  const [phone, setPhone] = useState("");
  const [asked, setAsked] = useState<{ orderNumber: string; phone: string } | null>(null);
  const { data, isFetching, error } = trpc.orders.track.useQuery(asked ?? { orderNumber: "", phone: "" }, { enabled: Boolean(asked), retry: false });
  const current = data ? STEPS.findIndex(step => step.key === data.order.status) : -1;
  return <PageFrame><main><Breadcrumbs current="پیگیری سفارش" />
    <section className="container content-page narrow">
      <span className="eyebrow">سفارش شما</span><h1>پیگیری سفارش</h1>
      <p className="muted">شماره سفارش و شماره تماسی را که هنگام خرید وارد کرده‌اید بنویسید.</p>
      <form className="contact-form" onSubmit={event => { event.preventDefault(); setAsked({ orderNumber: orderNumber.trim(), phone: phone.trim() }); }}>
        <label>شماره سفارش<input required dir="ltr" value={orderNumber} onChange={event => setOrderNumber(event.target.value)} /></label>
        <label>شماره تماس<input required dir="ltr" inputMode="tel" value={phone} onChange={event => setPhone(event.target.value)} /></label>
        <button className="button button-primary" disabled={isFetching}><PackageSearch size={16} /> {isFetching ? "در حال جست‌وجو…" : "پیگیری"}</button>
      </form>
      {error && <div className="error-banner">{error.message}</div>}
      {asked && !isFetching && !error && !data && <div className="state-box"><SearchX size={30} /><h2>سفارشی پیدا نشد</h2><p>شماره سفارش یا شماره تماس درست نیست. اطلاعات را دوباره بررسی کنید یا با ما تماس بگیرید.</p></div>}
      {data && <div className="track-result">
        <h2>سفارش <bdi dir="ltr">{data.order.orderNumber}</bdi></h2>
        <p className="muted">ثبت شده در {formatDate(data.order.createdAt)}</p>
        {data.order.status === "cancelled" ? <div className="error-banner">این سفارش لغو شده است.</div> : <ol className="timeline">{STEPS.map((step, index) => <li key={step.key} className={index < current ? "done" : index === current ? "current" : ""}><span />{step.label}</li>)}</ol>}
        <div className="track-items">{data.items.map((item: any, index: number) => <div key={index}><span>{item.productName} × {item.quantity}</span><strong>{formatAFN(item.lineTotal)}</strong></div>)}
          <div><span>هزینه ارسال</span><strong>{formatAFN(data.order.deliveryFee)}</strong></div>
          <div className="track-total"><span>مبلغ نهایی (پرداخت هنگام تحویل)</span><strong>{formatAFN(data.order.total)}</strong></div></div>
        <p className="muted">برای هر سؤال درباره این سفارش با پشتیبانی تماس بگیرید: <Link href="/contact">تماس با ما</Link></p>
      </div>}
    </section></main></PageFrame>;
}

export function WishlistPage() {
  usePageMeta("علاقه‌مندی‌ها", "محصولاتی که در DERMINA ذخیره کرده‌اید.");
  const wishlist = useWishlist();
  const { data = [], isLoading } = trpc.catalog.byIds.useQuery({ ids: wishlist.ids }, { enabled: wishlist.ids.length > 0 });
  const shown = data.filter((item: any) => wishlist.has(item.product.id));
  return <PageFrame><main><Breadcrumbs current="علاقه‌مندی‌ها" />
    <section className="container content-page"><span className="eyebrow">ذخیره‌شده‌ها</span><h1>علاقه‌مندی‌ها</h1>
      {wishlist.ids.length === 0 ? <div className="state-box"><Heart size={30} /><h2>هنوز محصولی ذخیره نکرده‌اید</h2><p>روی قلب هر محصول بزنید تا اینجا نگه داشته شود.</p><Link className="button button-primary" href="/catalog">مشاهده محصولات</Link></div>
        : isLoading ? <div className="loading-line" /> : <div className="product-grid">{shown.map((item: any) => <ProductCard key={item.product.id} item={item} />)}</div>}
      <p className="muted small">علاقه‌مندی‌ها در همین مرورگر ذخیره می‌شود.</p>
    </section></main></PageFrame>;
}

import { DOCTOR_WHATSAPP } from "@/lib/contacts";

/** Dr. Joya's page. Only facts the owner supplied are fixed here; qualifications are added by the owner in the admin "content" tab once the doctor confirms them. */
function ConsultationForm() {
  const [form, setForm] = useState({ name: "", whatsapp: "", subject: "", message: "", consent: false });
  const submit = trpc.consultation.submit.useMutation();
  const set = (key: keyof typeof form, value: string | boolean) => setForm(current => ({ ...current, [key]: value }));
  const chat = `${DOCTOR_WHATSAPP}?text=${encodeURIComponent(`سلام، من ${form.name} هستم. موضوع مشاوره: ${form.subject}`)}`;
  if (submit.isSuccess) return <div className="consult-done" role="status"><CheckCircle2 size={22} /><p>درخواست شما ثبت شد. برای ادامه، گفت‌وگو را در واتساپ داکتر باز کنید. پاسخ‌گویی تضمین زمانی ندارد و این مشاوره برای شرایط اورژانسی نیست.</p><a className="button doctor-cta" href={chat} target="_blank" rel="noreferrer"><MessageCircle size={18} /> ادامه در واتساپ</a></div>;
  return <form className="consult-form" onSubmit={event => { event.preventDefault(); if (form.consent) submit.mutate({ name: form.name, whatsapp: form.whatsapp, subject: form.subject, message: form.message || undefined, consent: true }); }}>
    <label>نام<input required minLength={2} maxLength={160} value={form.name} onChange={e => set("name", e.target.value)} /></label>
    <label>شمارهٔ واتساپ<input required dir="ltr" inputMode="tel" minLength={7} maxLength={40} value={form.whatsapp} onChange={e => set("whatsapp", e.target.value)} /></label>
    <label>موضوع مشاوره<input required minLength={3} maxLength={160} value={form.subject} onChange={e => set("subject", e.target.value)} placeholder="مثلاً انتخاب مراقبت روزانهٔ پوست" /></label>
    <label>پیام کوتاه <span className="muted">(اختیاری)</span><textarea rows={3} maxLength={1000} value={form.message} onChange={e => set("message", e.target.value)} placeholder="اطلاعات حساس پزشکی ضروری نیست" /></label>
    <label className="consent"><input type="checkbox" required checked={form.consent} onChange={e => set("consent", e.target.checked)} /> موافقم اطلاعات بالا برای هماهنگی مشاوره در اختیار تیم DERMINA و داکتر قرار بگیرد.</label>
    {submit.error && <div className="error-banner">{submit.error.message}</div>}
    <button className="button button-primary" disabled={submit.isPending || !form.consent}>ثبت درخواست مشاوره</button>
  </form>;
}

export function DoctorPage() {
  usePageMeta("مشاوره داکتر", "ارتباط با داکتر نعیم جویا، همکار مشاوره طبی DERMINA، از طریق واتساپ.");
  const { data } = trpc.content.page.useQuery({ slug: "doctor" });
  const steps = ["واتساپ داکتر را باز کنید.", "نگرانی یا پرسش خود را بنویسید.", "داکتر درخواست شما را بررسی می‌کند.", "مشاوره بر اساس زمان و شرایطی که داکتر تأیید کرده ادامه پیدا می‌کند."];
  return <PageFrame><main className="doctor-page">
    <section className="doctor-hero"><div className="container doctor-hero-grid">
      <div className="doctor-copy">
        <span className="eyebrow">{data?.title ?? "مشاوره تخصصی مراقبت پوست"}</span>
        <h1>داکتر نعیم جویا</h1>
        <p className="doctor-role">همکار مشاوره طبی DERMINA</p>
        <p className="doctor-intro">DERMINA با همکاری داکتر نعیم جویا، امکان ارتباط و دریافت راهنمایی در زمینه مراقبت پوست را برای مشتریان فراهم می‌کند.</p>
        <a className="button doctor-cta" href={DOCTOR_WHATSAPP} target="_blank" rel="noreferrer"><MessageCircle size={18} /> درخواست مشاوره در واتساپ</a>
      </div>
      <figure className="doctor-photo"><img src="/brand/dr-joya.jpg" alt="داکتر نعیم جویا" width={900} height={987} /></figure>
    </div></section>
    <section className="container doctor-section">
      <span className="eyebrow">معرفی</span><h2>مشخصات حرفه‌ای</h2>
      {data ? <RichText text={data.body.split("\n\n").slice(1).join("\n\n") || data.body} /> : <div className="loading-line" />}
    </section>
    <section className="container doctor-section"><span className="eyebrow">درخواست مشاوره</span><h2>مشاوره و راهنمایی</h2><p className="muted">این مشاوره جایگزین معاینهٔ حضوری نیست و برای شرایط اورژانسی نیست. زمان پاسخ‌گویی تضمین نمی‌شود.</p><ConsultationForm /></section>
    <section className="container doctor-section">
      <span className="eyebrow">خدمات</span><h2>خدمات مشاوره</h2>
      <p className="muted">نوع و شرایط مشاوره را داکتر جویا هنگام گفت‌وگو اعلام می‌کند. این مشاوره برای راهنمایی در مراقبت پوست است، نه برای شرایط اورژانسی و نه برای تشخیص قطعی.</p>
    </section>
    <section className="container doctor-section">
      <span className="eyebrow">روش کار</span><h2>مشاوره چگونه انجام می‌شود</h2>
      <ol className="doctor-steps">{steps.map((step, index) => <li key={index}><b>{index + 1}</b><span>{step}</span></li>)}</ol>
    </section>
    <section className="container doctor-section">
      <div className="doctor-note"><ShieldAlert size={22} /><p>مشاوره آنلاین محدودیت‌هایی دارد و جایگزین معاینه حضوری نیست. اگر مشکل شما جدی یا فوری است، حتماً به پزشک یا مرکز درمانی مراجعه کنید.</p></div>
    </section>
    <section className="doctor-final"><div className="container">
      <h2>برای دریافت راهنمایی طبی، با داکتر جویا در ارتباط شوید.</h2>
      <a className="button doctor-cta" href={DOCTOR_WHATSAPP} target="_blank" rel="noreferrer"><MessageCircle size={18} /> درخواست مشاوره در واتساپ</a>
    </div></section>
  </main></PageFrame>;
}

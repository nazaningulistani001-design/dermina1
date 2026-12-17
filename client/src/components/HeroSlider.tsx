import { ArrowLeft, ChevronLeft, ChevronRight, Leaf, MessageCircle, Pause, Play, Truck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { DOCTOR_WHATSAPP } from "@/lib/contacts";

const SLIDE_MS = 6000;

export function HeroSlider() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hold, setHold] = useState(false);
  const reduced = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const total = 3;
  useEffect(() => {
    if (!playing || hold || reduced) return;
    const timer = window.setTimeout(() => setIndex(value => (value + 1) % total), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [index, playing, hold, reduced]);
  const go = (next: number) => setIndex((next + total) % total);
  const cls = (n: number) => `hero-slide ${index === n ? "is-active" : ""}`;
  return <section className="hero-slider" aria-roledescription="carousel" aria-label="معرفی DERMINA" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)} onTouchStart={() => setHold(true)} onTouchEnd={() => window.setTimeout(() => setHold(false), 2000)}>
    <div className="hero-slides">
      <div className={cls(0)} aria-hidden={index !== 0}><div className="container hero-grid"><div className="hero-copy"><span className="eyebrow">DERMINA / درمینا</span><h1>مراقبت آگاهانه.<br /><em>زیبایی سالم.</em></h1><p>فروشگاهی برای نیازهای واقعی مراقبت، پاکیزگی و زیبایی روزمره؛ با انتخاب‌های مسئولانه و اطلاعاتی که به تصمیم بهتر کمک می‌کند.</p><div className="hero-actions"><Link className="button button-primary" href="/catalog" tabIndex={index === 0 ? 0 : -1}>مشاهده محصولات <ArrowLeft size={17} /></Link><Link className="text-link" href="/about" tabIndex={index === 0 ? 0 : -1}>چرا درمینا؟</Link></div><div className="hero-note"><span className="note-mark"><Leaf size={15} /></span><span dir="ltr">BEAUTY WITH TRUST.</span></div></div><div className="hero-art hero-photo-wrap"><div className="hero-photo-frame"><img src="/art-hero.svg" alt="چیدمان نمایشی محصولات مراقبت شخصی در طبیعت" /><div className="hero-photo-wash" /></div></div></div></div>
      <div className={`${cls(1)} hero-slide-dark`} aria-hidden={index !== 1}><div className="container hero-grid"><div className="hero-copy"><span className="eyebrow">مشاوره آنلاین</span><h2 className="hero-h">مشاوره مراقبت پوست<br /><em>با داکتر نعیم جویا</em></h2><p>سؤال خود را در واتساپ بپرسید. مشاوره آنلاین جایگزین معاینه حضوری نیست و برای شرایط فوری باید به مرکز درمانی مراجعه کنید.</p><div className="hero-actions"><a className="button button-gold" href={DOCTOR_WHATSAPP} target="_blank" rel="noreferrer" tabIndex={index === 1 ? 0 : -1}><MessageCircle size={17} /> ارتباط از طریق واتساپ</a><Link className="text-link" href="/doctor" tabIndex={index === 1 ? 0 : -1}>درباره مشاوره</Link></div></div><div className="hero-art hero-slide-photo"><img src="/brand/dr-joya.jpg" alt="داکتر نعیم جویا" loading="lazy" /></div></div></div>
      <div className={cls(2)} aria-hidden={index !== 2}><div className="container hero-grid"><div className="hero-copy"><span className="eyebrow">خرید ساده</span><h2 className="hero-h">بدون حساب سفارش بدهید،<br /><em>درب منزل پرداخت کنید.</em></h2><p>هزینهٔ ارسال پیش از ثبت سفارش نمایش داده می‌شود و پرداخت هنگام تحویل است. سفارش خود را با شماره و تلفن پیگیری کنید.</p><div className="hero-actions"><Link className="button button-primary" href="/catalog" tabIndex={index === 2 ? 0 : -1}>شروع خرید <ArrowLeft size={17} /></Link><Link className="text-link" href="/track" tabIndex={index === 2 ? 0 : -1}>پیگیری سفارش</Link></div><div className="hero-note"><span className="note-mark"><Truck size={15} /></span><span>ارسال در کابل</span></div></div><div className="hero-art hero-photo-wrap"><div className="hero-photo-frame"><img src="/art-editorial.svg" alt="" loading="lazy" /><div className="hero-photo-wash" /></div></div></div></div>
    </div>
    <div className="hero-controls"><button type="button" className="hero-arrow" aria-label="قبلی" onClick={() => go(index - 1)}><ChevronRight size={20} /></button><div className="hero-dots">{[0, 1, 2].map(n => <button key={n} type="button" aria-label={`اسلاید ${n + 1}`} aria-current={index === n} className={index === n ? "active" : ""} onClick={() => setIndex(n)} />)}</div><button type="button" className="hero-arrow" aria-label={playing ? "توقف" : "پخش"} onClick={() => setPlaying(value => !value)}>{playing && !reduced ? <Pause size={16} /> : <Play size={16} />}</button><button type="button" className="hero-arrow" aria-label="بعدی" onClick={() => go(index + 1)}><ChevronLeft size={20} /></button></div>
  </section>;
}

export function DoctorBanner() {
  return <section className="doctor-banner"><div className="container doctor-banner-inner">
    <img src="/brand/dr-joya.jpg" alt="داکتر نعیم جویا" loading="lazy" />
    <div><span className="eyebrow">مشاوره تخصصی</span><h2>مشاوره مراقبت پوست با داکتر نعیم جویا</h2><p>دریافت راهنمایی آنلاین از طریق واتساپ. این مشاوره جایگزین معاینه حضوری نیست.</p></div>
    <div className="doctor-banner-actions"><a className="button button-gold" href={DOCTOR_WHATSAPP} target="_blank" rel="noreferrer"><MessageCircle size={17} /> ارتباط از طریق واتساپ</a><Link className="text-link" href="/doctor">صفحهٔ مشاوره</Link></div>
  </div></section>;
}

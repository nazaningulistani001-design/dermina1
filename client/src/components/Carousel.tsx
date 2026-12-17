import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ProductCard } from "@/components/storefront";
import { trpc } from "@/lib/trpc";

export const CAROUSEL_INTERVAL_MS = 3000;

function usePerView(ref: React.RefObject<HTMLDivElement | null>, ready: boolean) {
  const [perView, setPerView] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => { const width = el.clientWidth; setPerView(width >= 960 ? 4 : width >= 600 ? 2 : 1); };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, ready]);
  return perView;
}

export function BestSellersCarousel() {
  const { data } = trpc.catalog.bestSellers.useQuery();
  const items = data?.items ?? [];
  const sample = data?.mode !== "real";
  const viewport = useRef<HTMLDivElement>(null);
  const perView = usePerView(viewport, items.length > 0);
  const [index, setIndex] = useState(0);
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [playing, setPlaying] = useState(!reduced);
  const [hold, setHold] = useState(false);
  const [rtl, setRtl] = useState(true);
  const last = Math.max(0, items.length - perView);

  useEffect(() => { if (viewport.current) setRtl(getComputedStyle(viewport.current).direction === "rtl"); }, [items.length]);
  useEffect(() => { if (index > last) setIndex(last); }, [last, index]);
  useEffect(() => {
    if (!playing || hold || reduced || items.length <= perView) return;
    const timer = window.setTimeout(() => setIndex(current => (current >= last ? 0 : current + 1)), CAROUSEL_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [index, playing, hold, reduced, items.length, perView, last]);

  if (!items.length) return null;
  const go = (next: number) => setIndex(next < 0 ? last : next > last ? 0 : next);
  const sign = rtl ? 1 : -1;
  const stops = last + 1;
  return <section className="section-block bestsellers" aria-roledescription="carousel" aria-label="محصولات پرفروش">
    <div className="container">
      <div className="section-heading"><div><span className="eyebrow">محصولات پرفروش</span><h2>محصولات پرفروش</h2><p>{sample ? "نمونه — انتخاب نمایشی: تا زمانی که فروش واقعی ثبت نشده، این بخش ادعای پرفروش بودن ندارد و فقط چند محصول نمونه را نشان می‌دهد." : "بر پایهٔ سفارش‌های تحویل‌شدهٔ واقعی فروشگاه."}</p></div>
        <div className="carousel-controls"><button type="button" className="icon-button" aria-label="قبلی" onClick={() => go(index - 1)}><ChevronRight size={18} /></button><button type="button" className="icon-button" aria-label={playing ? "توقف نمایش خودکار" : "پخش خودکار"} onClick={() => setPlaying(value => !value)}>{playing && !reduced ? <Pause size={16} /> : <Play size={16} />}</button><button type="button" className="icon-button" aria-label="بعدی" onClick={() => go(index + 1)}><ChevronLeft size={18} /></button></div></div>
      <div className="carousel-viewport" ref={viewport} onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)} onTouchStart={() => setHold(true)} onTouchEnd={() => window.setTimeout(() => setHold(false), 1500)} aria-live={playing && !hold ? "off" : "polite"}>
        <div className="carousel-track" data-testid="carousel-track" data-index={index} style={{ transform: `translateX(${sign * index * (100 / perView)}%)` }}>
          {items.map((item: any) => <div className="carousel-slide" key={item.product.id} style={{ flexBasis: `${100 / perView}%` }}><ProductCard item={item} /></div>)}
        </div>
      </div>
      <div className="carousel-dots" role="tablist" aria-label="صفحه‌های نمایش">{Array.from({ length: stops }, (_, position) => <button key={position} type="button" role="tab" aria-selected={position === index} aria-label={`رفتن به مورد ${position + 1}`} className={position === index ? "active" : ""} onClick={() => go(position)} />)}</div>
    </div>
  </section>;
}

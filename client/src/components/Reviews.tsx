import { Star } from "lucide-react";
import { trpc } from "@/lib/trpc";

export function ReviewsSection() {
  const { data = [] } = trpc.catalog.reviews.useQuery();
  if (!data.length) return null;
  const hasDemo = data.some((item: any) => item.isDemo);
  return <section className="section-block reviews-section"><div className="container">
    <div className="section-heading"><div><span className="eyebrow">نظر مشتریان</span><h2>تجربه مشتریان DERMINA</h2><p>{hasDemo ? "این کارت‌ها نمونهٔ نمایشی هستند و نظر مشتریان واقعی نیستند؛ با ثبت نظرهای واقعی جایگزین می‌شوند." : "نظرهایی که توسط تیم DERMINA بررسی و منتشر شده‌اند."}</p></div></div>
    <div className="reviews-grid">{data.map((item: any) => <article className="review-card" key={item.id}>
      {item.isDemo && <span className="demo-tag">نمونه / محتوای نمایشی</span>}
      <div className="stars" role="img" aria-label={`${item.rating} از ۵ ستاره`}>{[1, 2, 3, 4, 5].map(n => <Star key={n} size={16} fill={n <= item.rating ? "currentColor" : "none"} />)}</div>
      <p>«{item.body}»</p>
      <footer><span className="avatar" aria-hidden="true">{String(item.displayName).slice(0, 1)}</span><strong>{item.displayName}</strong></footer>
    </article>)}</div>
  </div></section>;
}

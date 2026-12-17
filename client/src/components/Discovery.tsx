import { GitCompareArrows, X } from "lucide-react";
import { useEffect } from "react";
import { Link } from "wouter";
import { ProductCard } from "@/components/storefront";
import { useCompare, useRecentlyViewed } from "@/lib/lists";
import { trpc } from "@/lib/trpc";

export function CompareBar() {
  const compare = useCompare();
  if (compare.ids.length === 0) return null;
  return <div className="compare-bar" role="region" aria-label="مقایسهٔ محصولات"><GitCompareArrows size={18} /><span>{compare.ids.length} از {compare.max} محصول برای مقایسه</span>{compare.ids.length >= 2 ? <Link className="button button-primary" href="/compare">مقایسه</Link> : <small>حداقل ۲ محصول انتخاب کنید</small>}<button type="button" aria-label="پاک کردن مقایسه" onClick={compare.clear}><X size={16} /></button></div>;
}

export function RecentlyViewed({ excludeId, title = "اخیراً دیده‌شده" }: { excludeId?: number; title?: string }) {
  const { ids } = useRecentlyViewed();
  const wanted = ids.filter(id => id !== excludeId);
  const { data = [] } = trpc.catalog.byIds.useQuery({ ids: wanted }, { enabled: wanted.length > 0 });
  const order = new Map(wanted.map((id, index) => [id, index]));
  const items = [...data].sort((a: any, b: any) => (order.get(a.product.id) ?? 0) - (order.get(b.product.id) ?? 0));
  if (!items.length) return null;
  return <section className="section-block recent-section"><div className="container"><div className="section-heading"><div><span className="eyebrow">{title}</span><h2>{title}</h2></div></div><div className="product-grid">{items.slice(0, 4).map((item: any) => <ProductCard key={item.product.id} item={item} />)}</div></div></section>;
}

export function RecordView({ id }: { id: number | undefined }) {
  const { record } = useRecentlyViewed();
  useEffect(() => { if (id) record(id); }, [id]);
  return null;
}

export function SearchEmpty({ query }: { query: string }) {
  const { data: categories = [] } = trpc.catalog.categories.useQuery();
  return <div className="empty-catalog"><h3>برای «{query}» محصولی پیدا نشد</h3><p>املا را بررسی کنید، عبارت کوتاه‌تری بنویسید یا از دسته‌بندی‌ها شروع کنید.</p><div className="chip-row">{categories.slice(0, 10).map((category: any) => <Link key={category.id} className="chip" href={`/category/${category.slug}`}>{category.name}</Link>)}</div></div>;
}

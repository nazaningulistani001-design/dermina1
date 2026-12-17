import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ProductCard } from "@/components/storefront";
import { trpc } from "@/lib/trpc";

/** The icon grid under the hero. */
export function CategoryGrid() {
  const { data: categories = [] } = trpc.catalog.categories.useQuery();
  if (!categories.length) return null;
  return <section className="section-block category-grid-section" id="categories"><div className="container">
    <div className="section-heading center-heading"><div><span className="eyebrow">دسته‌بندی‌ها</span><h2>دسته‌بندی محصولات DERMINA</h2><p>هر آنچه برای مراقبت آگاهانه نیاز دارید، در یک‌جا.</p></div></div>
    <div className="category-icon-grid">{categories.map((category: any) => <Link key={category.id} href={`/category/${category.slug}`} className="category-icon-card"><span className="cic-icon"><CategoryIcon slug={category.slug} /></span><strong>{category.name}</strong></Link>)}</div>
  </div></section>;
}

/** One strip per category with its first three products. */
export function CategoryShowcase() {
  const { data = [] } = trpc.catalog.showcase.useQuery();
  const groups = data.filter((group: any) => group.items.length > 0);
  if (!groups.length) return null;
  return <>{groups.map((group: any) => <section className="section-block category-strip" key={group.category.id} aria-labelledby={`cs-${group.category.slug}`}><div className="container">
    <div className="section-heading"><div className="cs-title"><span className="cs-icon"><CategoryIcon slug={group.category.slug} size={34} /></span><h2 id={`cs-${group.category.slug}`}>{group.category.name}</h2></div><Link className="text-link" href={`/category/${group.category.slug}`}>مشاهدهٔ همه <ArrowLeft size={15} /></Link></div>
    <div className="product-grid three-up">{group.items.map((item: any) => <ProductCard key={item.product.id} item={item} />)}</div>
  </div></section>)}</>;
}

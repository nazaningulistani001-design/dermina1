import { Filter, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Breadcrumbs, EmptyCatalog, PageFrame, ProductCard } from "@/components/storefront";
import { trpc } from "@/lib/trpc";

export default function Catalog() {
  const initial = new URLSearchParams(window.location.search);
  const [query, setQuery] = useState(initial.get("q") ?? "");
  const [categorySlug, setCategorySlug] = useState(initial.get("category") ?? "");
  const [sort, setSort] = useState<"newest" | "price_asc" | "price_desc">("newest");
  const [inStock, setInStock] = useState(false);
  const [mobileFilters, setMobileFilters] = useState(false);
  const { data: categories = [] } = trpc.catalog.categories.useQuery();
  const { data: products = [], isLoading } = trpc.catalog.list.useQuery({ query: query || undefined, categorySlug: categorySlug || undefined, sort, inStock });
  useEffect(() => { document.title = "فروشگاه | DERMINA"; }, []);
  return <PageFrame><main><Breadcrumbs current="فروشگاه" /><section className="catalog-head container"><div><span className="eyebrow">فروشگاه درمینا</span><h1>انتخابی برای هر نوع مراقبت</h1><p>محصولات را جست‌وجو و بر اساس نیاز خود مرتب کنید.</p></div><button className="button button-outline filter-toggle" onClick={() => setMobileFilters(!mobileFilters)}><SlidersHorizontal size={16} /> فیلترها</button></section><div className="container catalog-layout"><aside className={`catalog-filters ${mobileFilters ? "is-open" : ""}`}><div className="filter-heading"><strong>فیلترها</strong><button className="icon-button" onClick={() => setMobileFilters(false)}><X size={17} /></button></div><label className="filter-label">جست‌وجو<input value={query} onChange={event => setQuery(event.target.value)} placeholder="نام محصول یا برند" /></label><div className="filter-group"><span className="filter-label">دسته‌بندی</span><button className={!categorySlug ? "filter-option active" : "filter-option"} onClick={() => setCategorySlug("")}>همه دسته‌ها</button>{categories.map((category: any) => <button key={category.id} className={categorySlug === category.slug ? "filter-option active" : "filter-option"} onClick={() => setCategorySlug(category.slug)}>{category.name}</button>)}</div><label className="check-row"><input type="checkbox" checked={inStock} onChange={event => setInStock(event.target.checked)} /> فقط محصولات موجود</label>{(query || categorySlug || inStock) && <button className="clear-filter" onClick={() => { setQuery(""); setCategorySlug(""); setInStock(false); }}>پاک کردن فیلترها</button>}</aside><section className="catalog-results"><div className="catalog-toolbar"><span>{isLoading ? "در حال بارگذاری…" : `${products.length} محصول`}</span><label>مرتب‌سازی<select value={sort} onChange={event => setSort(event.target.value as typeof sort)}><option value="newest">جدیدترین</option><option value="price_asc">ارزان‌ترین</option><option value="price_desc">گران‌ترین</option></select></label></div>{isLoading ? <div className="loading-line" /> : products.length > 0 ? <div className="product-grid">{products.map((item: any) => <ProductCard key={item.product.id} item={item} />)}</div> : <EmptyCatalog />}</section></div></main></PageFrame>;
}

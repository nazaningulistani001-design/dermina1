import { ArrowLeft, Check, ChevronLeft, Menu, Search, ShoppingBag, Sparkles, Truck, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useCart, type CartItem } from "@/lib/cart";

export const formatAFN = (value: number) => `${new Intl.NumberFormat("fa-AF").format(value)} افغانی`;

export function Logo({ compact = false }: { compact?: boolean }) {
  return <Link href="/" className="brand-lockup" aria-label="DERMINA — درمینا">
    <span className="brand-mark"><span>د</span></span>
    <span className="brand-type"><strong>DERMINA</strong>{!compact && <small>درمینا</small>}</span>
  </Link>;
}

export function Header() {
  const [open, setOpen] = useState(false);
  const [location, navigate] = useLocation();
  const { count } = useCart();
  const [query, setQuery] = useState("");
  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    navigate(`/catalog${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
    setOpen(false);
  };
  return <header className="site-header">
    <div className="announcement"><span>انتخاب‌های روشن برای مراقبت روزمره</span><span className="announcement-dot" /> <span>ارسال در کابل</span></div>
    <div className="nav-shell container">
      <button className="icon-button mobile-menu" onClick={() => setOpen(!open)} aria-label="باز کردن منو">{open ? <X size={22} /> : <Menu size={22} />}</button>
      <Logo />
      <nav className={`main-nav ${open ? "is-open" : ""}`} aria-label="ناوبری اصلی">
        <Link href="/catalog" className={location === "/catalog" ? "active" : ""} onClick={() => setOpen(false)}>فروشگاه</Link>
        <a href="/#categories" onClick={() => setOpen(false)}>دسته‌بندی‌ها</a>
        <a href="/#our-promise" onClick={() => setOpen(false)}>درباره درمینا</a>
        <a href="/#support" onClick={() => setOpen(false)}>پشتیبانی</a>
      </nav>
      <form className="nav-search" onSubmit={submitSearch}>
        <Search size={17} />
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder="جست‌وجوی محصول" aria-label="جست‌وجوی محصول" />
      </form>
      <Link href="/cart" className="cart-link" aria-label="سبد خرید"><ShoppingBag size={21} /><span>سبد</span>{count > 0 && <b>{count}</b>}</Link>
    </div>
  </header>;
}

export function Footer() {
  return <footer className="site-footer" id="support">
    <div className="container footer-grid">
      <div><Logo /><p className="footer-lede">مراقبت آگاهانه، زیبایی سالم.<br />برای انتخاب‌های روزمره، با اطلاعات روشن.</p></div>
      <div><p className="footer-label">راهنما</p><Link href="/catalog">فروشگاه</Link><a href="/#categories">دسته‌بندی‌ها</a><a href="/#our-promise">فلسفه درمینا</a></div>
      <div><p className="footer-label">ارتباط با ما</p><p className="muted">اطلاعات تماس از پنل مدیریت قابل تنظیم است.</p><Link href="/admin">ورود مدیر فروشگاه</Link></div>
      <div><p className="footer-label">اعتماد و سادگی</p><p className="muted">بدون ادعاهای اضافه؛ اطلاعات محصول فقط زمانی نمایش داده می‌شود که توسط فروشگاه تأیید شده باشد.</p></div>
    </div>
    <div className="container footer-bottom"><span>© {new Date().getFullYear()} DERMINA</span><span>ساخته‌شده برای خرید ساده‌تر در کابل</span></div>
  </footer>;
}

export function PageFrame({ children }: { children: ReactNode }) {
  return <div className="app-shell"><Header />{children}<Footer /></div>;
}

export function SectionHeading({ eyebrow, title, body, action }: { eyebrow?: string; title: string; body?: string; action?: ReactNode }) {
  return <div className="section-heading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{body && <p>{body}</p>}</div>{action}</div>;
}

export function ProductCard({ item }: { item: any }) {
  const { addItem } = useCart();
  const product = item.product ?? item;
  const category = item.category;
  const image = item.images?.[0]?.url;
  const price = product.salePrice ?? product.sellingPrice;
  const cartItem: CartItem = { productId: product.id, slug: product.slug, name: product.name, sku: product.sku, unitPrice: price, quantity: 1, stock: product.quantityInStock, image };
  return <article className="product-card">
    <Link href={`/product/${product.slug}`} className="product-visual">
      {image ? <img src={image} alt={product.name} loading="lazy" /> : <div className="product-placeholder"><span>{product.name.slice(0, 1)}</span><small>DERMINA</small></div>}
      {product.quantityInStock < 1 && <span className="stock-pill">ناموجود</span>}
    </Link>
    <div className="product-card-body"><div className="product-meta"><span>{category?.name ?? "مراقبت روزمره"}</span>{product.brand && <span>{product.brand}</span>}</div>
      <Link href={`/product/${product.slug}`}><h3>{product.name}</h3></Link>
      {product.shortDescription && <p>{product.shortDescription}</p>}
      <div className="product-card-bottom"><div className="price-stack">{product.salePrice && <del>{formatAFN(product.sellingPrice)}</del>}<strong>{formatAFN(price)}</strong></div><button className="add-button" disabled={product.quantityInStock < 1} onClick={() => addItem(cartItem)}>{product.quantityInStock < 1 ? "ناموجود" : "افزودن"}</button></div>
    </div>
  </article>;
}

export function EmptyCatalog({ compact = false }: { compact?: boolean }) {
  return <div className={`empty-catalog ${compact ? "compact" : ""}`}><Sparkles size={28} /><h3>فروشگاه در حال آماده‌سازی است</h3><p>محصولات تأییدشده پس از ورود از پنل مدیریت، اینجا نمایش داده می‌شوند. درمینا اطلاعات ساختگی درباره محصولات نمایش نمی‌دهد.</p>{!compact && <Link className="button button-primary" href="/admin">ورود به پنل مدیریت <ArrowLeft size={16} /></Link>}</div>;
}

export function TrustRail() {
  return <div className="trust-rail"><div><Truck size={19} /><span><strong>ارسال قابل تنظیم</strong><small>هزینه پیش از ثبت سفارش نمایش داده می‌شود</small></span></div><div><Check size={19} /><span><strong>اطلاعات روشن</strong><small>ادعاهای تأییدنشده حذف می‌شوند</small></span></div><div><ShoppingBag size={19} /><span><strong>خرید بدون حساب</strong><small>ساده، سریع، مناسب موبایل</small></span></div></div>;
}

export function Breadcrumbs({ current }: { current: string }) {
  return <div className="container breadcrumbs"><Link href="/">خانه</Link><ChevronLeft size={14} /><span>{current}</span></div>;
}

import { GitCompareArrows, ArrowLeft, Check, ChevronDown, ChevronLeft, Facebook, Heart, Home, Instagram, LayoutGrid, Mail, MapPin, Menu, MessageCircle, Phone, Search, ShoppingBag, Sparkles, Stethoscope, Truck, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useCart, type CartItem } from "@/lib/cart";
import { trpc } from "@/lib/trpc";
import { CompareBar } from "@/components/Discovery";
import { useCompare, useSearchHistory } from "@/lib/lists";
import { useWishlist } from "@/lib/wishlist";

export const formatAFN = (value: number) => `${new Intl.NumberFormat("fa-AF").format(value)} افغانی`;

/** Official contact details; the admin settings override them. */
export function useContacts() {
  const { data } = trpc.catalog.settings.useQuery();
  const phone = data?.phone || "0773152926";
  const whatsapp = data?.whatsapp || "0773152926";
  const email = data?.email || "dermina.official@gmail.com";
  const instagram = (data?.instagram || "dermina.official").replace(/^@/, "");
  const facebook = data?.facebook || "";
  const international = whatsapp.replace(/\D/g, "").replace(/^0/, "93");
  return { phone, whatsapp, email, instagram, facebook, whatsappUrl: `https://wa.me/${international}`, instagramUrl: `https://www.instagram.com/${encodeURIComponent(instagram)}/`, facebookUrl: /^https?:\/\//.test(facebook) ? facebook : "" };
}

function StoreContacts() {
  const c = useContacts();
  return <div className="footer-contacts">
    <a href={`tel:+${c.whatsappUrl.split("/").pop()}`}><Phone size={14} /> <bdi dir="ltr">{c.phone}</bdi></a>
    <a href={c.whatsappUrl} target="_blank" rel="noreferrer"><MessageCircle size={14} /> واتساپ <bdi dir="ltr">{c.whatsapp}</bdi></a>
    <a href={`mailto:${c.email}`}><Mail size={14} /> <bdi dir="ltr">{c.email}</bdi></a>
    <span><MapPin size={14} /> کابل، افغانستان</span>
  </div>;
}

export function SocialIcons() {
  const c = useContacts();
  return <div className="social-icons">
    <a href={c.whatsappUrl} target="_blank" rel="noreferrer" aria-label="واتساپ"><MessageCircle size={18} /></a>
    <a href={c.instagramUrl} target="_blank" rel="noreferrer" aria-label="اینستاگرام"><Instagram size={18} /></a>
    {c.facebookUrl && <a href={c.facebookUrl} target="_blank" rel="noreferrer" aria-label="فیسبوک"><Facebook size={18} /></a>}
    <a href={`mailto:${c.email}`} aria-label="ایمیل"><Mail size={18} /></a>
  </div>;
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return <Link href="/" className="brand-lockup" aria-label="DERMINA — درمینا">
    <img className="brand-mark" src="/brand/logo-mark.png" alt="" />
    <span className="brand-type"><strong>DERMINA</strong>{!compact && <small>درمینا</small>}</span>
  </Link>;
}

export function Header() {
  const [open, setOpen] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
  const [location, navigate] = useLocation();
  const { count } = useCart();
  const wishlist = useWishlist();
  const { data: categories = [] } = trpc.catalog.categories.useQuery();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [focused, setFocused] = useState(false);
  const history = useSearchHistory();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setDebounced(query.trim()), 300); return () => clearTimeout(timer); }, [query]);
  useEffect(() => { const onScroll = () => setScrolled(window.scrollY > 24); onScroll(); window.addEventListener("scroll", onScroll, { passive: true }); return () => window.removeEventListener("scroll", onScroll); }, []);
  useEffect(() => { setOpen(false); setCatsOpen(false); }, [location]);
  const { data: suggestions = [] } = trpc.catalog.list.useQuery({ query: debounced }, { enabled: debounced.length >= 2 && focused });
  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    history.add(query);
    navigate(`/catalog${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
    setFocused(false);
    setOpen(false);
  };
  const close = () => { setOpen(false); setCatsOpen(false); };
  return <header className={`site-header ${scrolled ? "is-scrolled" : ""}`}>
    <div className="announcement"><Link href="/guide">اعتماد پیش از فروش</Link><span className="announcement-dot" /> <Link href="/shipping">ارسال در کابل</Link><span className="announcement-dot" /> <Link href="/track">پیگیری سفارش</Link></div>
    <div className="nav-shell container">
      <button className="icon-button mobile-menu" onClick={() => setOpen(!open)} aria-label="باز کردن منو" aria-expanded={open}>{open ? <X size={22} /> : <Menu size={22} />}</button>
      <Logo />
      <nav className={`main-nav ${open ? "is-open" : ""}`} aria-label="ناوبری اصلی">
        <Link href="/" className={location === "/" ? "active" : ""} onClick={close}>صفحه اصلی</Link>
        <div className={`nav-drop ${catsOpen ? "open" : ""}`}>
          <button type="button" className="nav-drop-button" aria-expanded={catsOpen} onClick={() => setCatsOpen(!catsOpen)}>دسته‌بندی‌ها <ChevronDown size={14} /></button>
          <div className="mega-menu">
            {categories.length ? categories.map((category: any) => <Link key={category.id} href={`/category/${category.slug}`} onClick={close}>{category.name}</Link>) : <span className="muted">به‌زودی</span>}
          </div>
        </div>
        <Link href="/catalog" className={location === "/catalog" ? "active" : ""} onClick={close}>محصولات</Link>
        <Link href="/doctor" className={location === "/doctor" ? "active" : ""} onClick={close}>مشاوره داکتر</Link>
        <Link href="/about" className={location === "/about" ? "active" : ""} onClick={close}>درباره ما</Link>
        <Link href="/contact" className={location === "/contact" ? "active" : ""} onClick={close}>تماس با ما</Link>
      </nav>
      <form className="nav-search" onSubmit={submitSearch} role="search">
        <Search size={17} />
        <input value={query} onChange={event => setQuery(event.target.value)} onFocus={() => setFocused(true)} onBlur={() => setTimeout(() => setFocused(false), 160)} placeholder="جست‌وجوی محصول" aria-label="جست‌وجوی محصول" autoComplete="off" />
        {query && <button type="button" className="search-clear" aria-label="پاک کردن" onClick={() => { setQuery(""); setDebounced(""); }}><X size={14} /></button>}
        {focused && query.trim().length < 2 && history.items.length > 0 && <div className="search-suggest"><div className="suggest-head"><small>جست‌وجوهای اخیر</small><button type="button" onMouseDown={event => event.preventDefault()} onClick={history.clear}>پاک کردن</button></div>{history.items.map(term => <Link key={term} href={`/catalog?q=${encodeURIComponent(term)}`} onClick={() => setFocused(false)}><span>{term}</span></Link>)}</div>}
        {focused && debounced.length >= 2 && <div className="search-suggest">
          {suggestions.length ? suggestions.slice(0, 8).map((item: any) => <Link key={item.product.id} href={`/product/${item.product.slug}`} onClick={() => { history.add(query); setFocused(false); }}><span>{item.product.name}</span>{item.product.brand && <small>{item.product.brand}</small>}</Link>) : <span className="suggest-empty">محصولی یافت نشد.</span>}
        </div>}
      </form>
      <Link href="/wishlist" className="cart-link wish-link" aria-label="علاقه‌مندی‌ها"><Heart size={20} />{wishlist.ids.length > 0 && <b>{wishlist.ids.length}</b>}</Link>
      <Link href="/cart" className="cart-link" aria-label="سبد خرید"><ShoppingBag size={21} /><span>سبد</span>{count > 0 && <b>{count}</b>}</Link>
    </div>
  </header>;
}

export function Footer() {
  const { data: categories = [] } = trpc.catalog.categories.useQuery();
  return <footer className="site-footer" id="support">
    <div className="container footer-grid">
      <div><Logo /><p className="footer-lede"><span dir="ltr" className="ltr-line">BEAUTY WITH TRUST.</span><br />زیبایی با اعتماد.<br />مراقبت آگاهانه، زیبایی سالم.</p></div>
      <div><p className="footer-label">ارتباط با ما</p><StoreContacts /></div>
      <div><p className="footer-label">دسته‌بندی‌ها</p>{categories.slice(0, 6).map((category: any) => <Link key={category.id} href={`/category/${category.slug}`}>{category.name}</Link>)}</div>
      <div><p className="footer-label">لینک‌های مفید</p><Link href="/">صفحه اصلی</Link><Link href="/about">درباره ما</Link><Link href="/contact">تماس با ما</Link><Link href="/guide">راهنمای خرید</Link><Link href="/doctor">مشاوره داکتر</Link><Link href="/track">پیگیری سفارش</Link><Link href="/faq">پرسش‌های متداول</Link></div>
      <div><p className="footer-label">سیاست‌ها</p><Link href="/privacy">حریم خصوصی</Link><Link href="/terms">شرایط و ضوابط</Link><Link href="/shipping">ارسال</Link><Link href="/returns">مرجوعی</Link><Link href="/payment">پرداخت</Link></div>
    </div>
    <div className="container footer-bottom"><span dir="ltr">© 2026 DERMINA. All Rights Reserved.</span><SocialIcons /><Link href="/admin" className="footer-admin">ورود مدیر</Link></div>
  </footer>;
}

export function MobileNav() {
  const [location] = useLocation();
  const { count } = useCart();
  const items = [{ href: "/", label: "خانه", icon: Home }, { href: "/catalog", label: "محصولات", icon: LayoutGrid }, { href: "/doctor", label: "دکتر", icon: Stethoscope }, { href: "/wishlist", label: "علاقه‌مندی", icon: Heart }, { href: "/cart", label: "سبد", icon: ShoppingBag }];
  return <nav className="mobile-nav" aria-label="ناوبری سریع">{items.map(item => { const Icon = item.icon; const active = item.href === "/" ? location === "/" : location.startsWith(item.href); return <Link key={item.href} href={item.href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}><span className="mn-icon"><Icon size={21} />{item.href === "/cart" && count > 0 && <b>{count}</b>}</span><small>{item.label}</small></Link>; })}</nav>;
}

export function PageFrame({ children }: { children: ReactNode }) {
  return <div className="app-shell"><Header />{children}<Footer /><CompareBar /><MobileNav /></div>;
}

export function SectionHeading({ eyebrow, title, body, action }: { eyebrow?: string; title: string; body?: string; action?: ReactNode }) {
  return <div className="section-heading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{body && <p>{body}</p>}</div>{action}</div>;
}

export function ProductCard({ item }: { item: any }) {
  const { addItem } = useCart();
  const wishlist = useWishlist();
  const compare = useCompare();
  const product = item.product ?? item;
  const category = item.category;
  const image = item.images?.[0]?.url;
  const price = product.salePrice ?? product.sellingPrice;
  const cartItem: CartItem = { productId: product.id, slug: product.slug, name: product.name, sku: product.sku, unitPrice: price, quantity: 1, stock: product.quantityInStock, image };
  return <article className="product-card">
    <Link href={`/product/${product.slug}`} className="product-visual">
      {image ? <img src={image} alt={product.name} loading="lazy" /> : <div className="product-placeholder"><span>{product.name.slice(0, 1)}</span><small>DERMINA</small></div>}
      {product.isDemo && <span className="demo-tag demo-tag-card">نمونه نمایشی</span>}
      {product.quantityInStock < 1 && <span className="stock-pill">ناموجود</span>}
      {product.quantityInStock > 0 && product.quantityInStock <= (product.minimumStockLevel ?? 0) && <span className="stock-pill limited">موجودی محدود</span>}
    </Link>
    <button className={`wish-button ${wishlist.has(product.id) ? "active" : ""}`} aria-label={wishlist.has(product.id) ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"} aria-pressed={wishlist.has(product.id)} onClick={() => wishlist.toggle(product.id)}><Heart size={17} /></button>
    <button className={`compare-button ${compare.has(product.id) ? "active" : ""}`} aria-label={compare.has(product.id) ? "حذف از مقایسه" : "افزودن به مقایسه"} aria-pressed={compare.has(product.id)} disabled={!compare.has(product.id) && compare.full} title={!compare.has(product.id) && compare.full ? "حداکثر ۳ محصول" : "مقایسه"} onClick={() => compare.toggle(product.id)}><GitCompareArrows size={16} /></button>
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

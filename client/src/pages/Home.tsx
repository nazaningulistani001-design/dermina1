import { ArrowLeft, ChevronDown, Leaf, ShieldCheck, Sparkles, SunMedium } from "lucide-react";
import { Link } from "wouter";
import { PageFrame, EmptyCatalog, ProductCard, SectionHeading, TrustRail } from "@/components/storefront";
import { DoctorBanner, HeroSlider } from "@/components/HeroSlider";
import { BestSellersCarousel } from "@/components/Carousel";
import { RecentlyViewed } from "@/components/Discovery";
import { ReviewsSection } from "@/components/Reviews";
import { trpc } from "@/lib/trpc";

const HERO_IMAGE = "/art-hero.svg";
const EDITORIAL_IMAGE = "/art-editorial.svg";
const STILL_LIFE_IMAGE = "/art-still.svg";

export default function Home() {
  const { data, isLoading } = trpc.catalog.home.useQuery();
  const categories = data?.categories ?? [];
  const products = data?.products ?? [];
  return <PageFrame>
    <main>
      <HeroSlider />
      <div className="container"><TrustRail /></div>
      <section className="intro-band reveal"><div className="container intro-band-inner"><span className="eyebrow">یک فروشگاه، با نگاه روشن</span><p>از نیاز واقعی شروع می‌کنیم؛ نه از ادعاهای بزرگ. هر محصول واقعی که وارد فروشگاه شود، با اطلاعاتی روشن و قابل اتکا معرفی خواهد شد.</p><Link className="text-link" href="/catalog">آشنایی با فروشگاه <ArrowLeft size={15} /></Link></div></section>
      <section className="section-block" id="categories"><div className="container"><SectionHeading eyebrow="01 / دسته‌بندی‌ها" title="برای هر روزِ مراقبت" body="از مراقبت پوست تا بهداشت شخصی؛ انتخاب‌ها را در یک مسیر ساده پیدا کنید." action={<Link className="text-link" href="/catalog">همه محصولات <ArrowLeft size={15} /></Link>} />{categories.length > 0 ? <div className="category-list reveal">{categories.slice(0, 10).map((category: any, index: number) => <Link key={category.id} href={`/category/${category.slug}`} className="category-card"><span>{String(index + 1).padStart(2, "0")}</span><strong>{category.name}</strong><ArrowLeft size={17} /></Link>)}</div> : <div className="soft-empty">دسته‌بندی‌ها به‌صورت خودکار در اولین ورود آماده می‌شوند.</div>}</div></section>
      <DoctorBanner />
      <section className="section-block section-tinted"><div className="container"><SectionHeading eyebrow="02 / انتخاب‌های درمینا" title="محصولات منتخب" body="محصولات فعال و تأییدشده فروشگاه، به‌تدریج در اینجا قرار می‌گیرند." action={<Link className="text-link" href="/catalog">رفتن به کاتالوگ <ArrowLeft size={15} /></Link>} />{isLoading ? <div className="loading-line" /> : products.length > 0 ? <div className="product-grid product-grid-home reveal">{products.map((item: any) => <ProductCard key={item.product.id} item={item} />)}</div> : <EmptyCatalog compact />}</div></section>
      <BestSellersCarousel />
      <ReviewsSection />
      <RecentlyViewed />
      <section className="editorial-showcase reveal"><div className="container editorial-grid"><div className="editorial-image"><img src={EDITORIAL_IMAGE} alt="تصویر نمایشی از محصولات مراقبت شخصی و عناصر طبیعی" loading="lazy" /><span className="demo-label">تصویر نمایشی موقت</span></div><div className="editorial-copy"><span className="eyebrow">03 / ریتم مراقبت</span><h2>زیبایی، وقتی آرام و آگاهانه انتخاب شود.</h2><p>درمینا قرار نیست شلوغ باشد. قرار است راهی ساده برای پیدا کردن محصولات مراقبت شخصی، بهداشت و زیبایی روزمره باشد؛ با تجربه‌ای که در موبایل هم به همان اندازه زیبا و کاربردی است.</p><div className="editorial-points"><span><Leaf size={17} /> انتخاب مسئولانه</span><span><ShieldCheck size={17} /> اطلاعات قابل اتکا</span></div><Link className="button button-outline" href="/catalog">شروع جست‌وجو <ArrowLeft size={17} /></Link></div></div></section>
      <section className="still-life-strip"><div className="container still-life-grid"><div className="still-life-copy"><span className="eyebrow">یک جای خالی برای عکس واقعی</span><h2>وقتی محصول واقعی آماده شد، این قاب جای خودش را پیدا می‌کند.</h2><p>این تصویر صرفاً برای نمایش ریتم بصری و ترکیب‌بندی صفحه است؛ برند، قیمت، ترکیبات و موجودی واقعی را نشان نمی‌دهد.</p></div><div className="still-life-image"><img src={STILL_LIFE_IMAGE} alt="تصویر نمایشی و بدون برند از محصولات مراقبت پوست" loading="lazy" /><span className="demo-label">دمو / قابل جایگزینی</span></div></div></section>
      <section className="promise-section" id="our-promise"><div className="container promise-grid"><div className="promise-intro"><span className="eyebrow">04 / فلسفه ما</span><h2>اعتماد، قبل از فروش.</h2><p>درمینا تلاش می‌کند اطلاعات محصول را روشن، تجربه خرید را ساده و انتخاب‌ها را متناسب با نیازهای واقعی نگه دارد.</p></div><div className="promise-card"><ShieldCheck size={23} /><h3>بدون ادعای اضافه</h3><p>مواد تشکیل‌دهنده، روش مصرف و هشدارها فقط در صورت تأیید فروشگاه ثبت می‌شوند.</p></div><div className="promise-card"><Sparkles size={23} /><h3>برای زندگی روزمره</h3><p>نه فقط برای زیبایی؛ برای پاکیزگی، بهداشت شخصی و مراقبت هر روزه.</p></div></div></section>
      <section className="faq-section reveal"><div className="container faq-grid"><div><span className="eyebrow">05 / پرسش‌های ساده</span><h2>قبل از خرید، بدانید.</h2><p>شفافیت بخشی از تجربه درمینا است؛ پاسخ سؤال‌های رایج را اینجا و در <Link href="/faq">صفحه پرسش‌های متداول</Link> ببینید.</p></div><div className="faq-list"><details open><summary>آیا برای سفارش به ساخت حساب نیاز دارم؟ <ChevronDown size={17} /></summary><p>خیر. سفارش مهمان طراحی شده تا اطلاعات لازم برای تحویل را وارد کنید و بدون حساب سفارش خود را ثبت کنید.</p></details><details><summary>هزینه ارسال چه زمانی مشخص می‌شود؟ <ChevronDown size={17} /></summary><p>محدوده‌های تحویل و هزینه آن‌ها توسط مدیر فروشگاه تنظیم می‌شود و پیش از ثبت نهایی سفارش نمایش داده خواهد شد.</p></details><details><summary>اطلاعات محصولات از کجا می‌آید؟ <ChevronDown size={17} /></summary><p>فقط اطلاعاتی که توسط فروشگاه تأیید شده باشد نمایش داده می‌شود؛ تصاویر نمایشی این صفحه محصول واقعی یا موجودی فروشگاه نیستند.</p></details></div></div></section>
    </main>
  </PageFrame>;
}

import { ArrowLeft, ChevronDown, Leaf, ShieldCheck, Sparkles, SunMedium } from "lucide-react";
import { Link } from "wouter";
import { PageFrame, EmptyCatalog, ProductCard, SectionHeading, TrustRail } from "@/components/storefront";
import { DoctorBanner, HeroSlider } from "@/components/HeroSlider";
import { CategoryGrid, CategoryShowcase } from "@/components/CategoryShowcase";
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
      <CategoryGrid />
      <DoctorBanner />
      <CategoryShowcase />
      <BestSellersCarousel />
      <ReviewsSection />
      <RecentlyViewed />
      <section className="promise-section" id="our-promise"><div className="container promise-grid"><div className="promise-intro"><span className="eyebrow">04 / فلسفه ما</span><h2>اعتماد، قبل از فروش.</h2><p>درمینا تلاش می‌کند اطلاعات محصول را روشن، تجربه خرید را ساده و انتخاب‌ها را متناسب با نیازهای واقعی نگه دارد.</p></div><div className="promise-card"><ShieldCheck size={23} /><h3>بدون ادعای اضافه</h3><p>مواد تشکیل‌دهنده، روش مصرف و هشدارها فقط در صورت تأیید فروشگاه ثبت می‌شوند.</p></div><div className="promise-card"><Sparkles size={23} /><h3>برای زندگی روزمره</h3><p>نه فقط برای زیبایی؛ برای پاکیزگی، بهداشت شخصی و مراقبت هر روزه.</p></div></div></section>
      <section className="faq-section reveal"><div className="container faq-grid"><div><span className="eyebrow">05 / پرسش‌های ساده</span><h2>قبل از خرید، بدانید.</h2><p>شفافیت بخشی از تجربه درمینا است؛ پاسخ سؤال‌های رایج را اینجا و در <Link href="/faq">صفحه پرسش‌های متداول</Link> ببینید.</p></div><div className="faq-list"><details open><summary>آیا برای سفارش به ساخت حساب نیاز دارم؟ <ChevronDown size={17} /></summary><p>خیر. سفارش مهمان طراحی شده تا اطلاعات لازم برای تحویل را وارد کنید و بدون حساب سفارش خود را ثبت کنید.</p></details><details><summary>هزینه ارسال چه زمانی مشخص می‌شود؟ <ChevronDown size={17} /></summary><p>محدوده‌های تحویل و هزینه آن‌ها توسط مدیر فروشگاه تنظیم می‌شود و پیش از ثبت نهایی سفارش نمایش داده خواهد شد.</p></details><details><summary>اطلاعات محصولات از کجا می‌آید؟ <ChevronDown size={17} /></summary><p>فقط اطلاعاتی که توسط فروشگاه تأیید شده باشد نمایش داده می‌شود؛ تصاویر نمایشی این صفحه محصول واقعی یا موجودی فروشگاه نیستند.</p></details></div></div></section>
    </main>
  </PageFrame>;
}

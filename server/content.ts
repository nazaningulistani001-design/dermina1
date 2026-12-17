import { desc, eq, inArray } from "drizzle-orm";
import { auditLogs, contactMessages, storeSettings } from "../drizzle/schema";
import { getDb } from "./db";

export type PageSlug = "doctor" | "about" | "privacy" | "terms" | "shipping" | "returns" | "payment" | "guide";
export type FaqItem = { q: string; a: string };

/**
 * Starting texts. They describe how the store works today (Kabul, cash on
 * delivery) and make no promise the owner has not confirmed. The owner can
 * edit every text in the admin panel; the last edit date is shown on the page.
 */
export const DEFAULT_PAGES: Record<PageSlug, { title: string; body: string }> = {
  doctor: {
    title: "مشاوره تخصصی مراقبت پوست",
    body: `DERMINA با همکاری داکتر نعیم جویا، امکان ارتباط و دریافت راهنمایی در زمینه مراقبت پوست را برای مشتریان فراهم می‌کند.

داکتر نعیم جویا همکار مشاوره طبی DERMINA است. مدارک، تخصص و سوابق حرفه‌ای ایشان پس از تأیید خود داکتر در همین بخش اعلام می‌شود.`,
  },
  about: {
    title: "درباره DERMINA",
    body: `DERMINA فروشگاه آنلاین محصولات مراقبت، زیبایی و بهداشت فردی در کابل است.

پیام ما: زیبایی با اعتماد.
شعار ما: مراقبت آگاهانه، زیبایی سالم.
اصل ما: اعتماد پیش از فروش.

## ماموریت
کمک به مشتری برای انتخاب آگاهانه محصولات مراقبت و بهداشت، با اطلاعات روشن و قیمت شفاف.

## چه چیزی را رعایت می‌کنیم
- اطلاعات محصول فقط وقتی نمایش داده می‌شود که فروشگاه آن را تأیید کرده باشد.
- قیمت و موجودی همان چیزی است که هنگام ثبت سفارش از سیستم بررسی می‌شود.
- هیچ ادعای پزشکی یا درمانی بدون منبع معتبر منتشر نمی‌کنیم.

## بازار آغازین
فعالیت ما از کابل شروع می‌شود، با تمرکز بر غرب کابل و دشت برچی.`,
  },
  privacy: {
    title: "سیاست حفظ حریم خصوصی",
    body: `ما فقط اطلاعاتی را می‌گیریم که برای ثبت و تحویل سفارش لازم است.

## اطلاعاتی که ثبت می‌شود
نام، شماره تماس، منطقه و آدرس تحویل، توضیحات سفارش، و پیام‌هایی که از فرم تماس می‌فرستید.

## استفاده از اطلاعات
- تأیید و تحویل سفارش و تماس برای هماهنگی.
- پاسخ به پیام‌ها و پرسش‌های شما.
- بهبود خدمات، بدون فروش اطلاعات شما به دیگران.

## نگهداری و دسترسی
اطلاعات شخصی فقط برای مدیران مجاز فروشگاه قابل مشاهده است. رمزها هرگز به‌صورت خام ذخیره نمی‌شوند.

## درخواست شما
اگر می‌خواهید اطلاعات سفارش شما اصلاح یا حذف شود، از صفحه «تماس با ما» یا واتساپ فروشگاه درخواست دهید.`,
  },
  terms: {
    title: "شرایط و ضوابط",
    body: `با ثبت سفارش در DERMINA این شرایط را می‌پذیرید.

## سفارش
- سفارش پس از بررسی و تأیید فروشگاه قطعی می‌شود. ممکن است برای تأیید با شما تماس گرفته شود.
- اگر محصولی تمام شده باشد یا اطلاعات سفارش درست نباشد، فروشگاه می‌تواند سفارش را لغو کند و شما را مطلع می‌کند.

## قیمت
قیمت‌ها به افغانی است و مبلغ نهایی (شامل هزینه ارسال) پیش از ثبت سفارش نمایش داده می‌شود.

## اطلاعات محصول
فروشگاه تلاش می‌کند اطلاعات محصولات دقیق باشد. اگر تردید دارید، پیش از خرید از طریق واتساپ بپرسید.

## تغییر شرایط
این متن ممکن است به‌روز شود؛ تاریخ آخرین به‌روزرسانی در همین صفحه نمایش داده می‌شود.`,
  },
  shipping: {
    title: "سیاست ارسال",
    body: `## محدوده ارسال
در حال حاضر ارسال فقط در شهر کابل انجام می‌شود.

## هزینه ارسال
هزینه ارسال بر اساس منطقه‌ای که انتخاب می‌کنید محاسبه می‌شود و پیش از ثبت سفارش، در صفحه تسویه حساب نمایش داده می‌شود.

## زمان تحویل
زمان تقریبی هر منطقه هنگام انتخاب نمایش داده می‌شود. این زمان تقریبی است و ممکن است به شرایط راه و ترافیک بستگی داشته باشد.

## هماهنگی تحویل
پس از ثبت سفارش با شماره‌ای که وارد کرده‌اید هماهنگ می‌کنیم. لطفاً هنگام تحویل در دسترس باشید.`,
  },
  returns: {
    title: "سیاست تعویض و مرجوعی",
    body: `## موارد قابل تعویض یا مرجوعی
- محصول آسیب‌دیده یا شکسته به دست شما رسیده باشد.
- محصولی غیر از سفارش شما تحویل شده باشد.
- محصول تاریخ مصرف گذشته داشته باشد.

## شرایط
- لطفاً هنگام تحویل بسته را بررسی کنید و همان روز مشکل را از طریق واتساپ یا تلفن اطلاع دهید.
- محصول باید بدون استفاده و با بسته‌بندی اصلی باشد، مگر اینکه مشکل از خود محصول باشد.

## استثنا
به دلیل بهداشت و ایمنی، محصولات بهداشتی و آرایشی بازشده یا استفاده‌شده، مگر در صورت ایراد خود محصول، قابل مرجوعی نیستند.

## نتیجه
پس از بررسی، محصول جایگزین ارسال می‌شود یا مبلغ آن طبق توافق با شما تسویه می‌شود.`,
  },
  payment: {
    title: "سیاست پرداخت",
    body: `## روش پرداخت
در حال حاضر پرداخت فقط به‌صورت نقدی هنگام تحویل (Cash on Delivery) است. پیش از تحویل از شما پولی دریافت نمی‌شود.

## واحد پول
همه قیمت‌ها به افغانی (AFN) است.

## مبلغ سفارش
مبلغ نهایی شامل قیمت محصولات و هزینه ارسال است و پیش از ثبت سفارش نمایش داده می‌شود. مبلغ ثبت‌شده در سفارش، هنگام ثبت ذخیره می‌شود.

## روش‌های دیگر
روش‌های پرداخت دیگر در صورت اضافه شدن، در همین صفحه اعلام می‌شود.`,
  },
  guide: {
    title: "راهنمای خرید",
    body: `## ثبت سفارش در چند قدم
1. محصول را از فروشگاه پیدا کنید و «افزودن به سبد» را بزنید.
2. در سبد خرید تعداد را بررسی کنید.
3. در صفحه تسویه حساب نام، شماره تماس، منطقه و آدرس را وارد کنید.
4. مبلغ نهایی را ببینید و سفارش را ثبت کنید.
5. شماره سفارش و پیوند پیگیری را نگه دارید.

## پیگیری سفارش
از صفحه «پیگیری سفارش»، شماره سفارش و شماره تماسی را که هنگام خرید وارد کرده‌اید وارد کنید.

## پرداخت
پرداخت هنگام تحویل و به‌صورت نقدی است.

## کمک
از صفحه «تماس با ما» یا واتساپ فروشگاه بپرسید.`,
  },
};

export const DEFAULT_FAQ: FaqItem[] = [
  { q: "چگونه سفارش ثبت کنم؟", a: "محصول را به سبد اضافه کنید، به تسویه حساب بروید، اطلاعات تحویل را وارد کنید و سفارش را ثبت کنید. نیازی به ساخت حساب نیست." },
  { q: "روش پرداخت چیست؟", a: "فعلاً پرداخت نقدی هنگام تحویل است. پیش از تحویل پولی دریافت نمی‌شود." },
  { q: "هزینه ارسال چگونه محاسبه می‌شود؟", a: "بر اساس منطقه تحویل. مبلغ آن پیش از ثبت سفارش در صفحه تسویه حساب نمایش داده می‌شود." },
  { q: "چگونه سفارش خود را پیگیری کنم؟", a: "در صفحه «پیگیری سفارش» شماره سفارش و شماره تماس خود را وارد کنید." },
  { q: "چگونه درباره یک محصول سؤال بپرسم؟", a: "از دکمه «پرسش از پشتیبانی» در صفحه محصول، یا واتساپ و فرم تماس استفاده کنید." },
  { q: "آیا امکان تعویض محصول وجود دارد؟", a: "بله، برای محصول آسیب‌دیده، اشتباه یا تاریخ‌گذشته. شرایط کامل در صفحه «تعویض و مرجوعی» آمده است." },
  { q: "چگونه از اصالت محصول مطمئن شوم؟", a: "اطلاعات هر محصول فقط پس از تأیید فروشگاه منتشر می‌شود. اگر درباره محصولی تردید دارید، پیش از خرید از پشتیبانی بپرسید." },
  { q: "چگونه با داکتر جویا ارتباط بگیرم؟", a: "از صفحه «مشاوره داکتر» و دکمه واتساپ. مشاوره آنلاین جایگزین معاینه حضوری نیست." },
  { q: "چگونه با پشتیبانی ارتباط بگیرم؟", a: "از صفحه «تماس با ما»، تلفن یا واتساپ فروشگاه." },
];

export const PAGE_SLUGS = Object.keys(DEFAULT_PAGES) as PageSlug[];
const pageKey = (slug: PageSlug) => `page:${slug}`;

export async function getPage(slug: PageSlug) {
  const fallback = DEFAULT_PAGES[slug];
  const db = await getDb();
  const row = db ? (await db.select().from(storeSettings).where(eq(storeSettings.settingKey, pageKey(slug))).limit(1))[0] : undefined;
  if (!row?.settingValue) return { slug, ...fallback, updatedAt: null as Date | null, isCustom: false };
  try {
    const parsed = JSON.parse(row.settingValue) as { title?: string; body?: string };
    return { slug, title: parsed.title || fallback.title, body: parsed.body || fallback.body, updatedAt: row.updatedAt, isCustom: true };
  } catch {
    return { slug, ...fallback, updatedAt: null as Date | null, isCustom: false };
  }
}

export async function getFaq(): Promise<FaqItem[]> {
  const db = await getDb();
  const row = db ? (await db.select().from(storeSettings).where(eq(storeSettings.settingKey, "faq")).limit(1))[0] : undefined;
  if (!row?.settingValue) return DEFAULT_FAQ;
  try {
    const parsed = JSON.parse(row.settingValue);
    return Array.isArray(parsed) && parsed.length ? parsed.filter((item: FaqItem) => item?.q && item?.a) : DEFAULT_FAQ;
  } catch {
    return DEFAULT_FAQ;
  }
}

export async function listEditableContent() {
  const pages = await Promise.all(PAGE_SLUGS.map(getPage));
  return { pages, faq: await getFaq() };
}

export async function savePage(slug: PageSlug, input: { title: string; body: string }, actorUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const settingValue = JSON.stringify({ title: input.title, body: input.body });
  await db.transaction(async tx => {
    await tx.insert(storeSettings).values({ settingKey: pageKey(slug), settingValue }).onDuplicateKeyUpdate({ set: { settingValue } });
    await tx.insert(auditLogs).values({ actorUserId, action: "content.page", entityType: "page", details: slug });
  });
}

export async function saveFaq(items: FaqItem[], actorUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const settingValue = JSON.stringify(items);
  await db.transaction(async tx => {
    await tx.insert(storeSettings).values({ settingKey: "faq", settingValue }).onDuplicateKeyUpdate({ set: { settingValue } });
    await tx.insert(auditLogs).values({ actorUserId, action: "content.faq", entityType: "faq", details: String(items.length) });
  });
}

export async function createContactMessage(input: { name: string; phone: string; subject: string; message: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.insert(contactMessages).values(input);
}

export async function listContactMessages() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(200);
}

export async function markMessagesRead(ids: number[]) {
  const db = await getDb();
  if (!db || !ids.length) return;
  await db.update(contactMessages).set({ status: "read" }).where(inArray(contactMessages.id, ids));
}

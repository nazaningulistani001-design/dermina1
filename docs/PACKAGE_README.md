# DERMINA-WEBSITE package

این بسته یک پروژه واحد است و پس از استخراج باید پوشه `DERMINA-WEBSITE/` را ایجاد کند.

- **نسخه کامل:** در ریشه پروژه، با React/TypeScript/Vite، Express/tRPC، Drizzle و MySQL-compatible database.
- **نسخه آفلاین:** با باز کردن `index.html` از مسیر `file://` اجرا می‌شود و داده‌های نمونه، سبد خرید، سفارش آزمایشی، مدیریت محلی و JSON import/export دارد.
- **مرز مهم:** نسخه آفلاین فقط demonstration محلی است؛ ورود آن امن نیست، سفارش‌ها ارسال نمی‌شوند و داده‌های آن به فروشگاه واقعی ارتباط ندارند.
- **اجرای full-stack در Windows:** راهنمای `WINDOWS_INSTALLATION_GUIDE.md` و `LOCAL_SETUP_GUIDE.md` را بخوانید.
- **امنیت:** `.env` واقعی، secrets، private keys، customer data، `node_modules` و production database dump در بسته نیستند.

برای اجرای full-stack:

```powershell
pnpm install
Copy-Item .env.example .env
# DATABASE_URL و secretهای لازم را فقط در .env محلی تنظیم کنید
pnpm check
pnpm test
pnpm build
pnpm dev
```

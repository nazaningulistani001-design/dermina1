# DERMINA tests

اجرای تست‌های اصلی از ریشه پروژه:

```powershell
pnpm test
pnpm check
pnpm build
node scripts/verify-package.mjs
```

تست‌های کامل checkout concurrency، OAuth end-to-end و database restore به دیتابیس ایزوله و credentials/runtime جداگانه نیاز دارند و نباید علیه production اجرا شوند.

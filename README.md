# AZI-wish

یک پروژهٔ اجتماعی راست‌به‌چپ و موبایل‌پسند با زبان دری/فارسی و طراحی سفید، مشکی و سرخ.

## امکانات برنامه
- صفحهٔ خانه و بخش‌های محتوایی
- ورود و ثبت‌نام کاربران با Supabase Auth
- پروفایل، نوشته‌ها، پسندها و دیدگاه‌ها با Supabase
- طراحی واکنش‌گرا و پشتیبانی از نصب PWA روی HTTPS

## فناوری‌ها
- Frontend: HTML, CSS, JavaScript
- Authentication و PostgreSQL: Supabase
- لایهٔ ORM در حال آماده‌سازی: Prisma 6 و Prisma Client
- Node.js 20 یا بالاتر برای ابزارهای توسعه و لایهٔ سرور آینده

## شروع توسعه

```bash
npm install
```

فایل `.env.example` را به `.env.local` کاپی کنید و رمز دیتابیس خود را فقط در فایل محلی وارد کنید. سپس:

```bash
npm run db:validate
npm run db:generate
```

ساختار Prisma در `prisma/schema.prisma` با جدول‌های موجود Supabase یعنی `profiles`، `posts`، `post_likes` و `comments` مطابقت داده شده است.

## راه‌اندازی دیتابیس

طرح SQL اصلی در `supabase/schema.sql` است. آن را در SQL Editor پروژهٔ Supabase اجرا کنید:

https://supabase.com/dashboard/project/vwapnekvffclveogeqkm/sql

پس از آن، رمز دیتابیس را از تنظیمات پروژه بگیرید و فقط در `.env.local` قرار دهید. اگر رمز دارای کاراکتر ویژه است، آن را در connection string به‌صورت URL-encoded وارد کنید.

## امنیت

- کلید publishable برای کد مرورگر است؛ کلید secret یا رمز دیتابیس هرگز نباید در فایل‌های فرانت‌اند یا GitHub قرار گیرد.
- فایل‌های محیطی واقعی با `.gitignore` از Git حذف شده‌اند.
- Prisma Client فقط باید در محیط سرور اجرا شود، نه در مرورگر.
- سیاست‌های Row Level Security و triggerهای Supabase در `supabase/schema.sql` مدیریت می‌شوند.
- جدول‌های داخلی Supabase Auth عمداً توسط Prisma مدیریت نمی‌شوند.

## مستندات

- راهنمای Supabase: `supabase/SETUP.md`
- راهنمای Prisma: `prisma/README.md`
- سیاست حریم خصوصی: `privacy.html`
- شرایط استفاده: `terms.html`

## وضعیت توسعه

زیرساخت Prisma به مخزن اضافه شده است؛ اتصال دیتابیس هنوز به رمز واقعی و اجرای محلی `npm install`، `prisma validate` و `prisma generate` نیاز دارد. اجرای schema SQL و تست عملی اتصال نیز باید جداگانه تأیید شود.

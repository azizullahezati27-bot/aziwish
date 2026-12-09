# اتصال امن پخش زندهٔ AZi Wish به LiveKit Cloud

## آنچه اکنون پیاده‌سازی شده است
- Edge Function با نام `azi-live-token` در Supabase مستقر شده و `verify_jwt=true` دارد.
- تابع، کاربر را با Supabase Auth اعتبارسنجی می‌کند و توکن LiveKit پنج‌دقیقه‌ای صادر می‌کند.
- نقش میزبان فقط از `app_metadata.live_host` خوانده می‌شود؛ `user_metadata` قابل ویرایش کاربر است و برای مجوزدهی استفاده نمی‌شود.
- میزبان اجازهٔ انتشار صدا/تصویر دارد؛ بیننده فقط اجازهٔ دریافت دارد.
- صفحهٔ `live.html` از LiveKit JS Client نسخهٔ 2.26.2 استفاده می‌کند.
- تا زمانی که Secrets و مجوز میزبان تنظیم نشده‌اند، پخش واقعی قابل استفاده نیست.

## ۱. ساخت پروژه در LiveKit Cloud
1. در https://cloud.livekit.io/ وارد شوید و یک پروژه بسازید.
2. از Project Settings، آدرس WebSocket پروژه (معمولاً با `wss://` شروع می‌شود) را کپی کنید.
3. یک API Key و API Secret برای سرور تولید کنید. Secret فقط همان‌جا نمایش داده می‌شود؛ آن را در GitHub، مرورگر یا چت قرار ندهید.

## ۲. ثبت Secrets در Supabase
در صفحهٔ زیر بروید:
https://supabase.com/dashboard/project/vwapnekvffclveogeqkm/functions/secrets

این سه مقدار را ثبت و Save کنید:
- `LIVEKIT_URL` = آدرس WebSocket پروژهٔ LiveKit، مانند `wss://your-project.livekit.cloud`
- `LIVEKIT_API_KEY` = API Key
- `LIVEKIT_API_SECRET` = API Secret

نام‌ها را دقیقاً مطابق بالا بنویسید. Secrets فقط در محیط سرور خوانده می‌شوند و نیازی به انتشار دوبارهٔ تابع پس از ذخیرهٔ آن‌ها نیست.

## ۳. دادن مجوز میزبان به حساب مدیر
در Supabase Dashboard > Authentication > Users، حسابی را که باید میزبان باشد باز کنید و UUID کاربر را کپی کنید. سپس در SQL Editor، فقط پس از جایگزین‌کردن UUID واقعی، این دستور را اجرا کنید:

```sql
update auth.users
set raw_app_meta_data =
  coalesce(raw_app_meta_data, '{}'::jsonb) || '{"live_host": true}'::jsonb
where id = 'REPLACE_WITH_AUTH_USER_UUID';
```

این کار فقط نقش میزبان را به app_metadata اضافه می‌کند و سایر مقادیر موجود را حفظ می‌کند. برای لغو دسترسی:

```sql
update auth.users
set raw_app_meta_data =
  coalesce(raw_app_meta_data, '{}'::jsonb) || '{"live_host": false}'::jsonb
where id = 'REPLACE_WITH_AUTH_USER_UUID';
```

## ۴. آزمایش
1. با حساب میزبان وارد https://azizullahezati27-bot.github.io/Azi-wish/auth.html شوید.
2. صفحهٔ https://azizullahezati27-bot.github.io/Azi-wish/live.html را باز کنید.
3. «ساخت کد اتاق» و سپس «شروع پخش زنده» را بزنید و مجوز دوربین/میکروفون مرورگر را بدهید.
4. در دستگاه یا مرورگر دوم، با یک حساب وارد شوید و کد اتاق را در بخش بیننده وارد کنید.
5. بررسی کنید بیننده تصویر/صدا را دریافت می‌کند اما امکان انتشار ندارد.
6. خروج میزبان باید اتصال اتاق را خاتمه دهد.

## محدودیت‌های نسخهٔ اول
- فهرست عمومی پخش‌ها، چت زنده، گزارش/اعتراض، پنل ناظر، ضبط، تحلیل کیفیت، محدودسازی نرخ درخواست و پرداخت سازندگان هنوز پیاده‌سازی نشده‌اند.
- فعلاً کد اتاق باید دستی به بیننده داده شود.
- برای پخش عمومی به سیاست‌های ایمنی، moderation، گزارش و رسیدگی به اعتراض‌ها پیش از عرضهٔ گسترده نیاز است.
- LiveKit هزینه و محدودیت مصرف بر اساس پلن و استفاده دارد؛ پیش از بازکردن پخش عمومی، مصرف و صورتحساب پروژه را کنترل کنید.

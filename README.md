# صفدری — راهنمای راه‌اندازی خودکار روی Cloudflare Pages + D1

## روش ۱: استفاده از ویزارد خودکار (سریع‌ترین روش)

1. مطمئن شوید **Node.js** روی سیستم نصب است (از سایت `nodejs.org` نسخه LTS را دانلود و نصب کنید).
2. در پنل کلادفلر (`dash.cloudflare.com`) به **My Profile -> API Tokens -> Create Token -> Create Custom Token** بروید و یک توکن با این ۳ دسترسی بسازید:
   - **Account** -> **D1** -> **Edit**
   - **Account** -> **Cloudflare Pages** -> **Edit**
   - **Account** -> **Account Settings** -> **Read**
3. فایل زیپ را Extract کنید و در ویندوز روی **`START-DEPLOY.bat`** دوبار کلیک کنید (یا در مک/لینوکس `./start-deploy.sh` را اجرا کنید).
4. توکن کلادفلر را وارد کنید؛ ویزارد خودش دیتابیس `ghalleh-db` را می‌سازد، جدول‌ها را اجرا می‌کند، اتصال `DB` را وصل می‌کند و سایت را روی کلادفلر پیجز منتشر می‌کند.

## روش ۲: راه‌اندازی دستی از طریق GitHub و داشبورد کلادفلر

1. در **Storage & Databases -> D1 SQL Database** دیتابیسی به نام `ghalleh-db` بسازید و در تب **Console** محتوای `schema.sql` را اجرا کنید.
2. فایل‌های پروژه را در یک مخزن خصوصی GitHub قرار داده و در **Cloudflare Pages -> Connect to Git** با خروجی `public` متصل کنید.
3. در **Settings -> Bindings** دیتابیس `ghalleh-db` را با نام متغیر `DB` متصل کرده و یک بار **Retry deployment** بزنید.

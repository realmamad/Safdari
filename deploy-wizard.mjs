#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { execSync } from 'node:child_process';

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((resolve) => rl.question(q, (ans) => resolve(ans.trim())));

async function cfApi(endpoint, token, method = 'GET', body = null) {
  const res = await fetch(`https://api.cloudflare.com/client/v4${endpoint}`, {
    method,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    const errMsg = data?.errors?.map(e => `${e.code}: ${e.message}`).join(' | ') || `HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  return data.result;
}

function runCmd(cmd, env) {
  execSync(cmd, { stdio: 'inherit', env: { ...process.env, ...env } });
}

async function main() {
  console.log('\n==================================================');
  console.log('   Safdari (صفدری) - Cloudflare Auto-Deploy Wizard');
  console.log('==================================================\n');
  console.log('این ویزارد با گرفتن Cloudflare API Token همه مراحل را خودکار انجام می‌دهد:\n');
  console.log('1) پیدا کردن Account ID');
  console.log('2) ساخت دیتابیس D1 و اجرای schema.sql');
  console.log('3) تنظیم wrangler.toml و اتصال دیتابیس DB');
  console.log('4) دیپلوی کامل روی Cloudflare Pages\n');

  const token = process.env.CF_TOKEN || await ask('لطفاً Cloudflare API Token خود را وارد کنید: ');
  if (!token) {
    console.error('❌ توکن وارد نشد!');
    process.exit(1);
  }

  let projectName = process.env.CF_PROJECT || await ask('نام پروژه در کلادفلر (Enter بزنید برای پیش‌فرض ghalleh-manager): ');
  if (!projectName) projectName = 'ghalleh-manager';

  try {
    console.log('\n🔍 در حال بررسی توکن و دریافت Account ID...');
    const accounts = await cfApi('/accounts', token);
    if (!accounts || accounts.length === 0) {
      throw new Error('هیچ اکانتی برای این توکن پیدا نشد. دسترسی Account Settings:Read را بررسی کنید.');
    }
    const accountId = accounts[0].id;
    console.log(`✅ اکانت پیدا شد: ${accounts[0].name} (${accountId})`);

    console.log('\n🗄️  در حال بررسی / ساخت دیتابیس D1 (ghalleh-db)...');
    const existingDbs = await cfApi(`/accounts/${accountId}/d1/database?name=ghalleh-db`, token);
    let dbId = existingDbs?.find(d => d.name === 'ghalleh-db')?.uuid;

    if (!dbId) {
      const createdDb = await cfApi(`/accounts/${accountId}/d1/database`, token, 'POST', { name: 'ghalleh-db' });
      dbId = createdDb.uuid;
      console.log(`✅ دیتابیس ghalleh-db ساخته شد: ${dbId}`);
    } else {
      console.log(`✅ دیتابیس ghalleh-db از قبل وجود داشت: ${dbId}`);
    }

    console.log('\n📜 در حال ساخت جدول‌های دیتابیس از روی schema.sql...');
    const schemaSql = fs.readFileSync(path.join(process.cwd(), 'schema.sql'), 'utf8');
    await cfApi(`/accounts/${accountId}/d1/database/${dbId}/query`, token, 'POST', { sql: schemaSql });
    console.log('✅ جدول‌های دیتابیس با موفقیت ساخته شدند.');

    console.log('\n📝 در حال به‌روزرسانی wrangler.toml...');
    const toml = `name = "${projectName}"\ncompatibility_date = "2026-01-01"\npages_build_output_dir = "public"\n\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = "ghalleh-db"\ndatabase_id = "${dbId}"\n`;
    fs.writeFileSync(path.join(process.cwd(), 'wrangler.toml'), toml, 'utf8');
    console.log('✅ فایل wrangler.toml تنظیم شد.');

    const cfEnv = {
      CLOUDFLARE_API_TOKEN: token,
      CLOUDFLARE_ACCOUNT_ID: accountId
    };

    console.log(`\n🚀 در حال ساخت پروژه Pages (${projectName})...`);
    try {
      runCmd(`npx -y wrangler@latest pages project create "${projectName}" --production-branch=main`, cfEnv);
    } catch {
      console.log('ℹ️  پروژه از قبل وجود دارد، ادامه می‌دهیم...');
    }

    console.log('\n🔗 در حال اتصال دیتابیس D1 (binding: DB) به پروژه...');
    await cfApi(`/accounts/${accountId}/pages/projects/${projectName}`, token, 'PATCH', {
      deployment_configs: {
        production: { d1_databases: { DB: { id: dbId } } },
        preview: { d1_databases: { DB: { id: dbId } } }
      }
    });
    console.log('✅ اتصال دیتابیس DB برقرار شد.');

    console.log('\n☁️  در حال آپلود و دیپلوی روی Cloudflare Pages...');
    runCmd(`npx -y wrangler@latest pages deploy public --project-name="${projectName}"`, cfEnv);

    console.log('\n==================================================');
    console.log(`🎉 تبریک! سایت صفدری با موفقیت راه‌اندازی شد!`);
    console.log(`🌐 آدرس سایت: https://${projectName}.pages.dev`);
    console.log('==================================================\n');
  } catch (err) {
    console.error('\n❌ خطا:', err.message);
    console.error('نکته: مطمئن شوید فیلترشکن روشن است و توکن شما دسترسی D1:Edit و Cloudflare Pages:Edit و Account Settings:Read دارد.');
    process.exit(1);
  } finally {
    rl.close();
  }
}

main();

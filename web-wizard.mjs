#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execSync, exec } from 'node:child_process';

const PORT = 8787;

async function cfApi(endpoint, token, method = 'GET', body = null) {
  const res = await fetch(`https://api.cloudflare.com/client/v4${endpoint}`, {
    method,
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    const msg = data?.errors?.map(e => `${e.code}: ${e.message}`).join(' | ') || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data.result;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    const html = fs.readFileSync(path.join(process.cwd(), 'web-wizard.html'), 'utf8');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  if (req.method === 'POST' && req.url === '/wizard-api/deploy') {
    let raw = '';
    req.on('data', chunk => raw += chunk);
    req.on('end', async () => {
      const logs = [];
      try {
        const { token, projectName, dbName } = JSON.parse(raw);
        if (!token) throw new Error('Token is required');
        const proj = projectName || 'ghalleh-manager';
        const db = dbName || 'ghalleh-db';

        logs.push('1) Fetching Cloudflare Account ID...');
        const accounts = await cfApi('/accounts', token);
        if (!accounts?.length) throw new Error('No Cloudflare accounts found for this token.');
        const accountId = accounts[0].id;
        logs.push(`   Account: ${accounts[0].name} (${accountId})`);

        logs.push(`2) Checking / Creating D1 database "${db}"...`);
        const dbs = await cfApi(`/accounts/${accountId}/d1/database?name=${encodeURIComponent(db)}`, token);
        let dbId = dbs?.find(d => d.name === db)?.uuid;
        if (!dbId) {
          const created = await cfApi(`/accounts/${accountId}/d1/database`, token, 'POST', { name: db });
          dbId = created.uuid;
          logs.push(`   Created D1: ${dbId}`);
        } else {
          logs.push(`   Found existing D1: ${dbId}`);
        }

        logs.push('3) Executing schema.sql on D1...');
        const schemaSql = fs.readFileSync(path.join(process.cwd(), 'schema.sql'), 'utf8');
        await cfApi(`/accounts/${accountId}/d1/database/${dbId}/query`, token, 'POST', { sql: schemaSql });
        logs.push('   Schema applied.');

        logs.push('4) Updating wrangler.toml...');
        const toml = `name = "${proj}"\ncompatibility_date = "2026-01-01"\npages_build_output_dir = "public"\n\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = "${db}"\ndatabase_id = "${dbId}"\n`;
        fs.writeFileSync(path.join(process.cwd(), 'wrangler.toml'), toml, 'utf8');

        const cfEnv = { ...process.env, CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: accountId };

        logs.push(`5) Ensuring Pages project "${proj}" exists...`);
        try {
          execSync(`npx -y wrangler@latest pages project create "${proj}" --production-branch=main`, { env: cfEnv, encoding: 'utf8' });
        } catch {
          logs.push('   Project already exists, continuing...');
        }

        logs.push('6) Binding D1 database "DB" to Pages project...');
        await cfApi(`/accounts/${accountId}/pages/projects/${proj}`, token, 'PATCH', {
          deployment_configs: {
            production: { d1_databases: { DB: { id: dbId } } },
            preview: { d1_databases: { DB: { id: dbId } } }
          }
        });

        logs.push('7) Deploying public/ and functions/ via Wrangler...');
        const out = execSync(`npx -y wrangler@latest pages deploy public --project-name="${proj}"`, { env: cfEnv, encoding: 'utf8' });
        logs.push(out);

        const url = `https://${proj}.pages.dev`;
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, url, logs }));
      } catch (err) {
        logs.push('ERROR: ' + err.message);
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: err.message, logs }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${PORT}`;
  console.log(`\nWeb Deploy Wizard running at: ${url}\n`);
  const opener = process.platform === 'win32' ? `start ${url}` : process.platform === 'darwin' ? `open ${url}` : `xdg-open ${url}`;
  exec(opener, () => {});
});

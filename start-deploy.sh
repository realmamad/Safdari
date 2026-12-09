#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js نصب نیست. لطفاً از https://nodejs.org نسخه LTS را نصب کنید."
  exit 1
fi
node deploy-wizard.mjs

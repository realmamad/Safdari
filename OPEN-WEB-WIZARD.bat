@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo Node.js nasb nist! Lotfan az https://nodejs.org noskhe LTS ra nasb konid.
  pause
  exit /b 1
)
node web-wizard.mjs
pause

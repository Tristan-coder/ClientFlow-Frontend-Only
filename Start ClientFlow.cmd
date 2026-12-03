@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 24 is required. Install it, then reopen this launcher.
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  echo The prebuilt dist folder is missing. Extract the full ZIP or run npm.cmd ci and npm.cmd run build.
  pause
  exit /b 1
)
node scripts\serve.mjs
if errorlevel 1 pause

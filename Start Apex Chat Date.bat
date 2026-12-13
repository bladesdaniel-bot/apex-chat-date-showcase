@echo off
title Apex Chat Date - Local Server
cd /d "%~dp0"

if not exist node_modules (
  echo Installing packages, this only happens the first time...
  call npm install
)

echo Starting Apex Chat Date at http://localhost:8081
echo Your browser will open in a few seconds.
echo Keep this window open. Close it or press Ctrl+C to stop the site.
echo.

start "" cmd /c "timeout /t 8 /nobreak >nul & start http://localhost:8081/ & start http://localhost:8081/admin/login"

call npm run dev -- --port 8081 --strictPort

pause

@echo off
title Apex Chat Date - Make Push Keys
cd /d "%~dp0"
node scripts\make-push-keys.mjs
echo.
pause

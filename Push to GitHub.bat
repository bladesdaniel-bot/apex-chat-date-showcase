@echo off
title Apex Chat Date (public showcase) - Push to GitHub
cd /d "%~dp0"
git ls-remote --exit-code --heads origin main >nul 2>&1
if not errorlevel 1 (
  echo Getting the latest changes from GitHub first...
  git pull --rebase origin main
  if errorlevel 1 ( echo. ^& echo Could not combine with GitHub. Nothing was pushed. ^& pause ^& exit /b 1 )
)
echo Pushing the public showcase to GitHub...
git push -u origin main
echo This window will close in 15 seconds.
timeout /t 15 >nul

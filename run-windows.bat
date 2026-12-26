@echo off
rem Starts the simulator on http://localhost:3000 (simulation only: no real accounts, no spend, no publishing).
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 22.18 or newer from https://nodejs.org and run this file again.
  pause
  exit /b 1
)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)"
if errorlevel 1 (
  echo This project needs Node.js 22.18 or newer. Your version:
  node --version
  pause
  exit /b 1
)
if not exist "node_modules\next" (
  echo Installing dependencies, first run only...
  call npm ci
  if errorlevel 1 (
    echo Installation failed. Read the messages above.
    pause
    exit /b 1
  )
)
echo.
call node scripts\start.mjs
pause

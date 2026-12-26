@echo off
rem Keeps the simulator always running on http://localhost:3000: starts it hidden now, and again each time you sign in to Windows.
rem Simulation only: no real accounts, no spend, no publishing. Undo with always-on-stop.bat.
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
set "PB_ROOT=%~dp0"
powershell -NoProfile -Command "$w=New-Object -ComObject WScript.Shell; $s=$w.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Startup')) 'Paperbid Jordan.lnk')); $s.TargetPath=(Get-Command node).Source; $s.Arguments='scripts\live.mjs --detach'; $s.WorkingDirectory=$env:PB_ROOT.TrimEnd('\'); $s.WindowStyle=7; $s.Save(); Set-Content -LiteralPath (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Paperbid Jordan.url') -Value '[InternetShortcut]','URL=http://localhost:3000/home'"
if errorlevel 1 echo Could not add it to Windows startup. It still starts now; run this file again after a restart.
node scripts\live.mjs --detach
echo.
echo Done. The simulator now runs in the background.
echo The first start prepares it for a few minutes. After that open "Paperbid Jordan" on your desktop, or http://localhost:3000/home
echo If an older black window of the simulator is open, close it now. The always-on version takes over by itself.
echo To stop it for good: always-on-stop.bat
pause

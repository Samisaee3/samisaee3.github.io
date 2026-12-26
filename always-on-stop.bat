@echo off
rem Stops the always-on simulator and removes it from Windows startup. Your campaigns stay saved in the browser.
setlocal
cd /d "%~dp0"
powershell -NoProfile -Command "Remove-Item -LiteralPath (Join-Path ([Environment]::GetFolderPath('Startup')) 'Paperbid Jordan.lnk'),(Join-Path ([Environment]::GetFolderPath('Desktop')) 'Paperbid Jordan.url') -ErrorAction SilentlyContinue; exit 0"
node scripts\live.mjs --stop
pause

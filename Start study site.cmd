@echo off
rem Windows version of "Start study site.command". Close this window to stop the site.
title Study site
cd /d "%~dp0"
curl -s -o nul http://localhost:3100 && (start "" http://localhost:3100 & exit /b)
start "" /b powershell -NoProfile -Command "for($i=0;$i -lt 120;$i++){curl.exe -s -o nul http://localhost:3100; if($LASTEXITCODE -eq 0){Start-Process 'http://localhost:3100'; break}; Start-Sleep 1}"
call npm run dev
pause

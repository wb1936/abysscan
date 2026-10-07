@echo off
setlocal
cd /d "%~dp0" || (echo Cannot open the project folder. & pause & exit /b 1)
rem This launcher is local-only, regardless of inherited cloud settings.
set "VULTR_SANDBOX_MODE="
set "VULTR_SANDBOX_APPROVAL="
set "VULTR_API_KEY="
set "PORT=4173"
set "URL=http://127.0.0.1:4173/"
where node >nul 2>nul || (echo Node.js is required. & pause & exit /b 1)
where powershell >nul 2>nul || (echo Windows PowerShell is required. & pause & exit /b 1)
node build.mjs || (echo Build failed; the server was not started. & pause & exit /b 1)

rem Reuse a healthy local demo instead of starting a second server on the same port.
powershell -NoProfile -Command "try { $r=Invoke-RestMethod -Uri '%URL%api/healthz' -TimeoutSec 2; if ($r.ok -eq $true -and $r.mode -eq 'local-synthetic') { exit 0 } } catch {}; exit 1" >nul 2>nul
if not errorlevel 1 (
  echo Opening the existing local demo at %URL%
  start "" "%URL%"
  exit /b 0
)
powershell -NoProfile -Command "try { $c=[Net.Sockets.TcpClient]::new('127.0.0.1',4173); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>nul
if not errorlevel 1 (
  echo Port 4173 is occupied by another service. Stop it before launching the demo.
  pause
  exit /b 1
)

rem Open the browser only after this local server answers its health check.
start "" /b powershell -NoProfile -Command "$u='%URL%'; for ($i=0; $i -lt 40; $i++) { try { $r=Invoke-RestMethod -Uri ($u+'api/healthz') -TimeoutSec 1; if ($r.ok -eq $true -and $r.mode -eq 'local-synthetic') { Start-Process $u; break } } catch {}; Start-Sleep -Milliseconds 250 }"
node server.mjs
set "RESULT=%errorlevel%"
if not "%RESULT%"=="0" echo Local server stopped with error %RESULT%.
pause
exit /b %RESULT%

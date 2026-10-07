@echo off
setlocal
cd /d "%~dp0"
set "PORT=4173"
set "SHELLS_PORT=4189"
set "APP_PUBLIC_ORIGIN="
set "VULTR_SANDBOX_MODE="
set "VULTR_HACKATHON_MODE="
set "VULTR_HACKATHON_PROOF_ENABLED="
set "VULTR_SANDBOX_APPROVAL="
set "VULTR_INFERENCE_APPROVAL="
set "VULTR_API_KEY="
set "VULTR_INFERENCE_API_KEY="
set "VULTR_INFERENCE_MODEL="
set "OAUTH_BROWSER_IMAGE="
set "ENABLE_TEMPLATE_DESKTOPS=true"
echo Starting the training desktops: app http://127.0.0.1:4173/, shells http://127.0.0.1:4189/
echo Cloud gates are cleared only in this local process. A stale server from this project is restarted; other programs are never stopped.
node tools\start-desktops.mjs
pause

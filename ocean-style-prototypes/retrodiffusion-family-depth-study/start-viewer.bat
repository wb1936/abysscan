@echo off
cd /d "%~dp0"
start "" "http://127.0.0.1:8772/index.html"
python -m http.server 8772 --bind 127.0.0.1
pause

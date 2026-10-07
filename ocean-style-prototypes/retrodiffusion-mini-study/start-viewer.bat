@echo off
cd /d "%~dp0"
start "" "http://127.0.0.1:8771/index.html"
python -m http.server 8771 --bind 127.0.0.1 --directory "%~dp0"

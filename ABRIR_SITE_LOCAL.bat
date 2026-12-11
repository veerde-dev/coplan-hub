@echo off
chcp 65001 >nul
cd /d "%~dp0site"
echo Site local em http://localhost:8000  (feche esta janela para parar)
start "" http://localhost:8000
py -m http.server 8000 || python -m http.server 8000

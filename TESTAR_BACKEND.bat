@echo off
chcp 65001 >nul
cd /d "%~dp0"
node ferramentas\montar-pagina.js && node backend\testes\testar-backend.js
pause

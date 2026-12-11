@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ATENCAO: isto publica o backend em PRODUCAO.
set /p OK=Digite SIM para continuar: 
if /I not "%OK%"=="SIM" exit /b
node publicar.js producao
pause

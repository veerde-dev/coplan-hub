@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Publicando o backend em HOMOLOGACAO...
node publicar.js homologacao
pause

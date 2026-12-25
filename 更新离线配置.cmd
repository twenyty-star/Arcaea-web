@echo off
cd /d "%~dp0"
node tools\build-offline.cjs
pause

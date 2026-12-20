@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if exist "Dartbase-Pakete.zip" goto portable
title Dartbase - Turnierserver
node server.js
if errorlevel 1 pause
exit /b
:portable
call Dartbase-Start.cmd --no-browser

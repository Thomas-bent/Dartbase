@echo off
setlocal
cd /d "%~dp0" || exit /b 1
call Dartbase-Installieren.cmd --auto
if errorlevel 1 goto failed
title Dartbase - Turnierserver
set "DARTBASE_PORTABLE=1"
echo Dartbase startet ...
if "%~1"=="--no-browser" goto console
".runtime\node.exe" server.js --open
goto done
:console
".runtime\node.exe" server.js
:done
if not errorlevel 1 exit /b 0
:failed
echo Bei fehlenden Paketen bitte Dartbase-Installieren.cmd ausfuehren.
pause
exit /b 1

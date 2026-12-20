@echo off
setlocal
cd /d "%~dp0" || exit /b 1
title Dartbase - Einrichtung
set "DARTBASE_PORTABLE=1"
if not exist "server.js" goto missing
if not exist "scripts\check-runtime.js" goto missing
if not "%~1"=="--auto" goto install
if not exist ".runtime\node.exe" goto install
".runtime\node.exe" scripts\check-runtime.js >nul 2>&1
if not errorlevel 1 exit /b 0

:install
if not exist "Dartbase-Pakete.zip" goto missing
echo Dartbase wird offline im aktuellen Ordner eingerichtet ...
if not exist ".runtime\" mkdir ".runtime"
if not exist ".runtime\" goto failed
"%SystemRoot%\System32\tar.exe" -xf "Dartbase-Pakete.zip" -C ".runtime"
if errorlevel 1 goto failed
".runtime\node.exe" scripts\check-runtime.js --full
if errorlevel 1 goto failed
echo Fertig. Der Server kann mit Dartbase-Start.cmd gestartet werden.
if not "%~1"=="--auto" pause
exit /b 0

:missing
echo Dateien fehlen. Bitte das gesamte Dartbase-Windows-x64.zip entpacken.
goto error
:failed
echo Einrichtung fehlgeschlagen. Bitte den Server schliessen und erneut versuchen.
echo Windows 10 oder 11 x64 und einen beschreibbaren Ordner verwenden.
:error
if not "%~1"=="--auto" pause
exit /b 1

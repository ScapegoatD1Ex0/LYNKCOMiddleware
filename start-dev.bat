@echo off
cd /d "%~dp0"

REM Dev mode: Vite dev server (5173, hot reload) + Express backend (8080).
REM Vite proxies /api and /ws to the backend, so use http://localhost:5173 in the browser.
REM For production, use start.bat instead.

if not exist "node_modules" call install.bat
if errorlevel 1 exit /b 1

start "" "http://localhost:5173"
call npm run dev

pause

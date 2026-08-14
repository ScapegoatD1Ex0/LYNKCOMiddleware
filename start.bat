@echo off
cd /d "%~dp0"

if not exist "node_modules" (
  echo [INFO] Dependencies missing, running install.bat first.
  call install.bat
  if errorlevel 1 exit /b 1
)

if not exist "server\public\index.html" (
  echo [INFO] Frontend not built yet, building now...
  call npm run build
  if errorlevel 1 (
    echo [ERROR] Frontend build failed.
    pause
    exit /b 1
  )
)

set PORT=8080
echo ============================================
echo   LYNKCO Middleware is starting
echo   Open http://localhost:%PORT% in your browser
echo   Close this window to stop the service
echo ============================================
echo.

start "" "http://localhost:%PORT%"

node server/index.js

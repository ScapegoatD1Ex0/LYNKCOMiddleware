@echo off
cd /d "%~dp0"

echo ============================================
echo   LYNKCO Middleware - install dependencies
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] node not found. Please install Node.js 18 or newer first.
  pause
  exit /b 1
)
for /f "delims=" %%i in ('node -v') do set NODE_VER=%%i
for /f "delims=" %%i in ('npm -v') do set NPM_VER=%%i
echo Detected Node %NODE_VER%   npm %NPM_VER%
echo.

if not exist "node_modules" (
  echo [1/2] Installing dependencies, this may take a few minutes on first run...
  call npm install
  if errorlevel 1 (
    echo.
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
) else (
  echo [1/2] node_modules already exists, skipping install.
)

echo.
echo [2/2] Building the frontend...
call npm run build
if errorlevel 1 (
  echo.
  echo [ERROR] Frontend build failed.
  pause
  exit /b 1
)

echo.
echo ============================================
echo   Install complete. You can now run start.bat.
echo ============================================
echo.
pause

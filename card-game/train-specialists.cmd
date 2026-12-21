@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
node -e "process.exit(process.versions.node.split('.')[0]==='24'?0:1)"
if errorlevel 1 (
  echo Install Node.js 24 from https://nodejs.org/ and restart.
  goto failed
)
if not exist "node_modules\@tensorflow\tfjs-backend-cpu\package.json" (
  call npm ci --no-audit --no-fund
  if errorlevel 1 goto failed
)
node scripts\pc-train.mjs
if errorlevel 1 goto failed
start "" "%LOCALAPPDATA%\VoidBreakers\V0.16.29"
popd
pause
exit /b 0
:failed
popd
pause
exit /b 1

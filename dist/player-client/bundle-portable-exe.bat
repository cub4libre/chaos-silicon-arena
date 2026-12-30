@echo off
chcp 65001 >nul
cd /d "%~dp0"
for /f "delims=" %%i in ('where node') do (
  copy /Y "%%i" "%~dp0chaos-runtime.exe" >nul
  echo [OK] Embedded portable Windows x64 runtime: chaos-runtime.exe
  goto :EOF
)

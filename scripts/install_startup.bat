@echo off
title Install Designer Task Pop-up Startup Shortcut
cls
echo ============================================================
echo      DESIGNER TASK HUB - WINDOWS AUTO-STARTUP INSTALLER
echo ============================================================
echo.
set /p DESIGNER_ID="Enter Designer ID (e.g. 2 for Alex, 3 for Sarah): "
if "%DESIGNER_ID%"=="" set DESIGNER_ID=2

powershell -ExecutionPolicy Bypass -File "%~dp0install_startup.ps1" -DesignerId %DESIGNER_ID%

echo.
echo Setup Complete! Press any key to exit.
pause >nul

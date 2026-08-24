@echo off
title Install Server Auto-Startup
cls
echo ============================================================
echo      DESIGNER TASK HUB - AUTOMATIC SERVER STARTUP INSTALLER
echo ============================================================
echo.
powershell -ExecutionPolicy Bypass -File "%~dp0install_server_startup.ps1"
echo.
echo Launching server background process now...
wscript.exe "%~dp0start_server.vbs"
echo.
echo Done! Server is now running silently and will auto-start on boot.
pause

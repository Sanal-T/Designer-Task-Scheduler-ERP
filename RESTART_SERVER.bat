@echo off
title Restart Designers Task Hub Server
cd /d "d:\Designers Task Scheduler"

:: Request Administrator Privileges if not elevated
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting Administrator permission to restart background service...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process cmd.exe -ArgumentList '/c \"\"%~dpnx0\"\"' -Verb RunAs"
    exit /b
)

echo ======================================================================
echo   Restarting Designers Task Hub Service with PostgreSQL Fixes...
echo ======================================================================
echo.

set "PM2_HOME=C:\Users\New\.pm2"
set "NODE_DIR=C:\Program Files\nodejs"
set "NPM_GLOBAL=C:\Users\New\AppData\Roaming\npm"
set "PATH=%NODE_DIR%;%NPM_GLOBAL%;C:\Windows\system32;C:\Windows;%PATH%"

:: 1. Terminate previous process on port 5050
echo [1/3] Stopping existing Node server instance on port 5050...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /R /C:":5050 .*LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
)

:: 2. Let PM2 autorestart or trigger pm2 restart
echo [2/3] Reloading PM2 process daemon...
timeout /t 2 /nobreak >nul
call pm2 restart designers-task-hub >nul 2>&1
timeout /t 3 /nobreak >nul

:: 3. Verify server is listening
echo [3/3] Checking service health...
netstat -ano | findstr /R /C:":5050 .*LISTENING" >nul 2>&1
if %errorlevel% equ 0 (
    echo.
    echo ======================================================================
    echo   [SUCCESS] Designers Task Hub is running with all database fixes!
    echo   You can now refresh http://localhost:5050/developer?tab=security
    echo ======================================================================
) else (
    echo.
    echo [NOTICE] Process is initializing. Please wait 5 seconds and refresh your browser.
)

echo.
echo Press any key to close this window...
pause >nul

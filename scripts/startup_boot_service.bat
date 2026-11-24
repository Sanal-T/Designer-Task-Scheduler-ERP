@echo off
setlocal enabledelayedexpansion

:: ============================================================================
:: Designers Task Hub & Quotation System - Windows Boot Autostart Service
:: Runs automatically at computer boot (ONSTART) under SYSTEM account,
:: BEFORE user logon, without requiring any Windows password or user session.
:: ============================================================================

cd /d "d:\Designers Task Scheduler"

set "LOG_FILE=d:\Designers Task Scheduler\scripts\boot_service.log"
echo ------------------------------------------------------------- >> "%LOG_FILE%"
echo [%date% %time%] System boot trigger received. Initializing services... >> "%LOG_FILE%"

:: Wait 10 seconds after system boot to ensure TCP/IP, network adapters and localhost are ready
echo [%date% %time%] Waiting 10s for Windows networking stack to stabilize... >> "%LOG_FILE%"
ping 127.0.0.1 -n 11 >nul 2>&1

:: Explicit environment configuration so PM2 and Node.js run properly under SYSTEM
set "PM2_HOME=C:\Users\New\.pm2"
set "NODE_DIR=C:\Program Files\nodejs"
set "NPM_GLOBAL=C:\Users\New\AppData\Roaming\npm"
set "USERPROFILE=C:\Users\New"
set "HOME=C:\Users\New"
set "APPDATA=C:\Users\New\AppData\Roaming"
set "LOCALAPPDATA=C:\Users\New\AppData\Local"
set "PATH=%NODE_DIR%;%NPM_GLOBAL%;C:\Windows\system32;C:\Windows;%PATH%"

:: Check if port 5050 is already listening
netstat -ano | findstr /R /C:":5050 .*LISTENING" >nul 2>&1
if %errorlevel% equ 0 (
    echo [%date% %time%] Designers Task Hub is already running on port 5050. >> "%LOG_FILE%"
) else (
    echo [%date% %time%] Port 5050 is free. Starting PM2 processes... >> "%LOG_FILE%"
    
    :: 1. Resurrect previously saved PM2 processes (both Task Hub and Quotation Server)
    call pm2 resurrect >> "%LOG_FILE%" 2>&1
    
    :: 2. Ensure designers-task-hub is explicitly started
    call pm2 start "d:\Designers Task Scheduler\ecosystem.config.cjs" --silent >> "%LOG_FILE%" 2>&1
    
    :: 3. Ensure quotation-server is started if available
    if exist "D:\Quotation System\server\ecosystem.config.js" (
        call pm2 start "D:\Quotation System\server\ecosystem.config.js" --silent >> "%LOG_FILE%" 2>&1
    )
    
    :: 4. Save state
    call pm2 save --silent >> "%LOG_FILE%" 2>&1
    echo [%date% %time%] PM2 startup sequence executed. >> "%LOG_FILE%"
)

:: Verify port 5050 (Designers Task Hub) and port 7500 (Quotation System) are active
timeout /t 3 /nobreak >nul 2>&1
netstat -ano | findstr /R /C:":5050 .*LISTENING" >nul 2>&1
if %errorlevel% equ 0 (
    echo [%date% %time%] [SUCCESS] Designers Task Hub is actively listening on http://localhost:5050 >> "%LOG_FILE%"
) else (
    echo [%date% %time%] [WARNING] Designers Task Hub port 5050 did not respond immediately. Check pm2.log. >> "%LOG_FILE%"
)

netstat -ano | findstr /R /C:":7500 .*LISTENING" >nul 2>&1
if %errorlevel% equ 0 (
    echo [%date% %time%] [SUCCESS] Quotation System is actively listening on http://localhost:7500 >> "%LOG_FILE%"
) else (
    echo [%date% %time%] [WARNING] Quotation System port 7500 did not respond immediately. >> "%LOG_FILE%"
)

echo [%date% %time%] Boot initialization complete. >> "%LOG_FILE%"
echo ------------------------------------------------------------- >> "%LOG_FILE%"
exit /b 0

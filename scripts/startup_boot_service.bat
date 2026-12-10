@echo off
setlocal enabledelayedexpansion

:: ============================================================================
:: Designers Task Hub & Quotation System - Windows Boot & Watchdog Service
:: Runs automatically at computer boot (ONSTART) AND via 1-min watchdog
:: under NT AUTHORITY\SYSTEM, completely independent of user login or IDEs.
:: ============================================================================

cd /d "d:\Designers Task Scheduler"

set "LOG_FILE=d:\Designers Task Scheduler\scripts\boot_service.log"

:: Explicit environment configuration so PM2 and Node.js run cleanly under SYSTEM
set "PM2_HOME=C:\Users\New\.pm2"
set "NODE_DIR=C:\Program Files\nodejs"
set "NPM_GLOBAL=C:\Users\New\AppData\Roaming\npm"
set "USERPROFILE=C:\Users\New"
set "HOME=C:\Users\New"
set "APPDATA=C:\Users\New\AppData\Roaming"
set "LOCALAPPDATA=C:\Users\New\AppData\Local"
set "PATH=%NODE_DIR%;%NPM_GLOBAL%;C:\Windows\system32;C:\Windows;%PATH%"

set "NEED_5050=0"
set "NEED_7500=0"

netstat -ano | findstr /R /C:":5050 .*LISTENING" >nul 2>&1
if %errorlevel% neq 0 set "NEED_5050=1"

netstat -ano | findstr /R /C:":7500 .*LISTENING" >nul 2>&1
if %errorlevel% neq 0 set "NEED_7500=1"

:: Fast exit if both servers are already alive (prevents log bloat during watchdog checks)
if "%NEED_5050%"=="0" if "%NEED_7500%"=="0" (
    exit /b 0
)

echo ------------------------------------------------------------- >> "%LOG_FILE%"
echo [%date% %time%] Service check triggered (NEED_5050=%NEED_5050%, NEED_7500=%NEED_7500%). Initializing... >> "%LOG_FILE%"

:: Ensure PostgreSQL Windows service is running before starting Node backends
sc query postgresql-x64-16 | findstr /C:"RUNNING" >nul 2>&1
if %errorlevel% neq 0 (
    echo [%date% %time%] Starting postgresql-x64-16 service... >> "%LOG_FILE%"
    net start postgresql-x64-16 >> "%LOG_FILE%" 2>&1
    ping 127.0.0.1 -n 4 >nul 2>&1
)

:: Resurrect or start missing services under SYSTEM PM2 daemon
call pm2 ping >> "%LOG_FILE%" 2>&1

if "%NEED_5050%"=="1" (
    echo [%date% %time%] Starting designers-task-hub on port 5050... >> "%LOG_FILE%"
    call pm2 start "d:\Designers Task Scheduler\ecosystem.config.cjs" --update-env >> "%LOG_FILE%" 2>&1
)

if "%NEED_7500%"=="1" (
    if exist "D:\Quotation System\server\ecosystem.config.js" (
        echo [%date% %time%] Starting quotation-server on port 7500... >> "%LOG_FILE%"
        call pm2 start "D:\Quotation System\server\ecosystem.config.js" --update-env >> "%LOG_FILE%" 2>&1
    )
)

call pm2 save --silent >> "%LOG_FILE%" 2>&1

timeout /t 3 /nobreak >nul 2>&1
netstat -ano | findstr /R /C:":5050 .*LISTENING" >nul 2>&1
if %errorlevel% equ 0 (
    echo [%date% %time%] [SUCCESS] Designers Task Hub active on http://localhost:5050 >> "%LOG_FILE%"
) else (
    echo [%date% %time%] [WARNING] Designers Task Hub port 5050 failed to start. >> "%LOG_FILE%"
)

netstat -ano | findstr /R /C:":7500 .*LISTENING" >nul 2>&1
if %errorlevel% equ 0 (
    echo [%date% %time%] [SUCCESS] Quotation System active on http://localhost:7500 >> "%LOG_FILE%"
) else (
    echo [%date% %time%] [WARNING] Quotation System port 7500 failed to start. >> "%LOG_FILE%"
)

echo ------------------------------------------------------------- >> "%LOG_FILE%"
exit /b 0

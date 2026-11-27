@echo off
setlocal
cd /d "d:\Designers Task Scheduler"

net session >nul 2>&1
if %errorlevel% neq 0 (
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process cmd.exe -ArgumentList '/c \"\"%~dpnx0\"\"' -Verb RunAs"
    exit /b
)

set "PM2_HOME=C:\Users\New\.pm2"
set "NODE_DIR=C:\Program Files\nodejs"
set "NPM_GLOBAL=C:\Users\New\AppData\Roaming\npm"
set "PATH=%NODE_DIR%;%NPM_GLOBAL%;C:\Windows\system32;C:\Windows;%PATH%"

echo Restarting Designers Task Hub service...
taskkill /F /PID 10580 >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /R /C:":5050 .*LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
)

timeout /t 2 /nobreak >nul
call pm2 restart designers-task-hub >nul 2>&1
timeout /t 2 /nobreak >nul

exit /b 0

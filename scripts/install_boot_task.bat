@echo off
:: ==============================================================
:: One-Click Installer: Run Server at System Boot (Without Login)
:: ==============================================================

:: Check for Administrator privileges
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting Administrator privileges...
    powershell -Command "Start-Process cmd.exe -ArgumentList '/c \"\"%~dpnx0\"\"' -Verb RunAs"
    exit /b
)

echo ========================================================
echo  Installing Designers Task Hub Automatic Boot Service
echo  Runs when system is turned on, without typing password
echo ========================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "d:\Designers Task Scheduler\scripts\install_boot_task.ps1"

pause

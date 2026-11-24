@echo off
:: ============================================================================
:: Designers Task Hub - Windows Boot Autostart Configuration Script
:: Configures the system to start immediately when the PC powers on,
:: without needing any user to log in or enter a Windows password.
:: ============================================================================

cd /d "d:\Designers Task Scheduler"

:: Check for Administrator privileges, auto-elevate with UAC if not admin
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [NOTICE] Requesting Administrator privileges to register Windows boot task...
    powershell -Command "Start-Process cmd.exe -ArgumentList '/c \"\"%~dpnx0\"\"' -Verb RunAs"
    exit /b
)

set "SETUP_LOG=d:\Designers Task Scheduler\scripts\setup_boot_autostart.log"
echo ============================================================================
echo   Setting up Designers Task Hub Automatic Boot Service (No Password Required)
echo ============================================================================
echo [%date% %time%] Initializing Designers Task Hub Boot Task Setup... > "%SETUP_LOG%"
echo.

:: 1. Remove existing task if it already exists
echo [1/3] Removing any legacy or duplicate scheduled tasks...
echo [%date% %time%] [1/3] Removing existing scheduled task... >> "%SETUP_LOG%"
schtasks /delete /tn "Designers Task Hub Boot Service" /f >> "%SETUP_LOG%" 2>&1
schtasks /delete /tn "DesignersTaskHubBootService" /f >> "%SETUP_LOG%" 2>&1

:: 2. Register the boot task under NT AUTHORITY\SYSTEM to trigger on system boot
echo [2/3] Registering new Boot Autostart task under NT AUTHORITY\SYSTEM...
echo [%date% %time%] [2/3] Registering task to run at startup before user login... >> "%SETUP_LOG%"
schtasks /create /tn "Designers Task Hub Boot Service" /tr "\"d:\Designers Task Scheduler\scripts\startup_boot_service.bat\"" /sc onstart /ru "SYSTEM" /rl HIGHEST /f >> "%SETUP_LOG%" 2>&1

if %errorlevel% equ 0 (
    echo [OK] Successfully registered "Designers Task Hub Boot Service" under SYSTEM!
    echo [%date% %time%] [OK] Task created successfully. >> "%SETUP_LOG%"
) else (
    echo [FAIL] Failed to register scheduled task. Error code: %errorlevel%
    echo [%date% %time%] [FAIL] Task registration failed with error code %errorlevel%. >> "%SETUP_LOG%"
)

:: 3. Clean up legacy Startup folder shortcut to prevent duplicate launches at login
echo [3/3] Cleaning up legacy user-session startup shortcuts...
echo [%date% %time%] [3/3] Cleaning up duplicate entries in user Startup folder... >> "%SETUP_LOG%"
if exist "C:\Users\New\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\launch_designers_taskhub.vbs" (
    del /f /q "C:\Users\New\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\launch_designers_taskhub.vbs" >nul 2>&1
    echo [OK] Removed legacy launch_designers_taskhub.vbs from Startup folder.
    echo [%date% %time%] [OK] Removed legacy launch_designers_taskhub.vbs. >> "%SETUP_LOG%"
)
if exist "C:\Users\New\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\DesignerTaskHubServer.lnk" (
    del /f /q "C:\Users\New\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\DesignerTaskHubServer.lnk" >nul 2>&1
    echo [OK] Removed legacy DesignerTaskHubServer.lnk from Startup folder.
    echo [%date% %time%] [OK] Removed legacy DesignerTaskHubServer.lnk. >> "%SETUP_LOG%"
)

echo.
echo ============================================================================
echo   SUCCESS: Setup Complete!
echo   Designers Task Hub will now start automatically whenever this PC turns on,
echo   even before any user logs in or types their password.
echo ============================================================================
echo [%date% %time%] Setup completed successfully! >> "%SETUP_LOG%"
echo.
pause

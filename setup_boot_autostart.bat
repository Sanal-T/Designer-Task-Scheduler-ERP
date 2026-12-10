@echo off
cd /d "d:\Designers Task Scheduler"

:: Check for Administrator privileges, auto-elevate with UAC if not admin
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [NOTICE] Requesting Administrator privileges to register Windows boot and watchdog tasks...
    powershell -Command "Start-Process cmd.exe -ArgumentList '/c \"\"%~dpnx0\"\"' -Verb RunAs"
    exit /b
)

set "SETUP_LOG=d:\Designers Task Scheduler\scripts\setup_boot_autostart.log"
echo ============================================================================
echo   Setting up Boot Autostart + 1-Min Watchdog under NT AUTHORITY\SYSTEM
echo ============================================================================
echo [%date% %time%] Initializing Boot + Watchdog Setup... > "%SETUP_LOG%"
echo.

:: 1. Remove legacy/duplicate scheduled tasks
echo [1/4] Cleaning up old scheduled tasks...
schtasks /delete /tn "Designers Task Hub Boot Service" /f >> "%SETUP_LOG%" 2>&1
schtasks /delete /tn "DesignersTaskHubBootService" /f >> "%SETUP_LOG%" 2>&1
schtasks /delete /tn "Interext Services Watchdog" /f >> "%SETUP_LOG%" 2>&1

:: 2. Register Boot Autostart Task under NT AUTHORITY\SYSTEM
echo [2/4] Registering Boot Autostart task under SYSTEM...
schtasks /create /tn "Designers Task Hub Boot Service" /tr "\"d:\Designers Task Scheduler\scripts\startup_boot_service.bat\"" /sc onstart /ru "SYSTEM" /rl HIGHEST /f >> "%SETUP_LOG%" 2>&1
if %errorlevel% equ 0 (
    echo [OK] Boot Autostart task registered.
    echo [%date% %time%] [OK] Boot Autostart task registered. >> "%SETUP_LOG%"
) else (
    echo [FAIL] Boot Autostart registration failed.
    echo [%date% %time%] [FAIL] Boot Autostart registration failed. >> "%SETUP_LOG%"
)

:: 3. Register 1-Minute SYSTEM Watchdog Task
echo [3/4] Registering 1-Minute SYSTEM Watchdog task...
schtasks /create /tn "Interext Services Watchdog" /tr "\"d:\Designers Task Scheduler\scripts\startup_boot_service.bat\"" /sc minute /mo 1 /ru "SYSTEM" /rl HIGHEST /f >> "%SETUP_LOG%" 2>&1
if %errorlevel% equ 0 (
    echo [OK] Watchdog task registered cleanly.
    echo [%date% %time%] [OK] Watchdog task registered. >> "%SETUP_LOG%"
) else (
    echo [FAIL] Watchdog registration failed.
    echo [%date% %time%] [FAIL] Watchdog registration failed. >> "%SETUP_LOG%"
)

:: 4. Clean up legacy Startup folder scripts that conflict with PM2 ports
echo [4/4] Cleaning up legacy Startup folder scripts and starting services...
if exist "C:\Users\New\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\launch_designers_taskhub.vbs" del /f /q "C:\Users\New\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\launch_designers_taskhub.vbs" >nul 2>&1
if exist "C:\Users\New\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\DesignerTaskHubServer.lnk" del /f /q "C:\Users\New\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\DesignerTaskHubServer.lnk" >nul 2>&1
if exist "C:\Users\New\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\launch_quotation_system.vbs" del /f /q "C:\Users\New\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\launch_quotation_system.vbs" >nul 2>&1

:: Stop any leftover user-session PM2 before starting clean under SYSTEM
set "PM2_HOME=C:\Users\New\.pm2"
set "PATH=C:\Program Files\nodejs;C:\Users\New\AppData\Roaming\npm;%PATH%"
call pm2 kill >nul 2>&1

:: Trigger the SYSTEM task immediately
schtasks /run /tn "Designers Task Hub Boot Service" >> "%SETUP_LOG%" 2>&1
echo Waiting 8 seconds for services to initialize under SYSTEM...
ping 127.0.0.1 -n 9 >nul 2>&1

netstat -ano | findstr /R /C:":5050 .*LISTENING" >nul 2>&1
if %errorlevel% equ 0 (
    echo [LIVE] Designer Task Scheduler is RUNNING on http://localhost:5050
) else (
    echo [WAIT] Port 5050 still initializing - watchdog will check in 60s.
)

netstat -ano | findstr /R /C:":7500 .*LISTENING" >nul 2>&1
if %errorlevel% equ 0 (
    echo [LIVE] Quotation System is RUNNING on http://localhost:7500
) else (
    echo [WAIT] Port 7500 still initializing - watchdog will check in 60s.
)

echo.
echo ============================================================================
echo   SETUP COMPLETE - Services are independent of Antigravity and Login
echo ============================================================================
echo [%date% %time%] Setup completed successfully. >> "%SETUP_LOG%"
pause

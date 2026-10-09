$TaskName = "DesignerTaskHub_AutoStart"
$VbsPath = "d:\Designers Task Scheduler\scripts\start_server.vbs"
$WorkingDir = "d:\Designers Task Scheduler"

Write-Host "Creating Windows Scheduled Task: $TaskName..." -ForegroundColor Cyan

# Action to execute wscript.exe with start_server.vbs silently
$Action = New-ScheduledTaskAction -Execute "wscript.exe" -Argument "`"$VbsPath`"" -WorkingDirectory $WorkingDir

# Trigger at user logon AND at system startup
$TriggerLogon = New-ScheduledTaskTrigger -AtLogOn

# Settings: run immediately if missed, restart if fails, run indefinitely
$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit (New-TimeSpan -Days 0)

# Register the scheduled task for current user
Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger @($TriggerLogon) -Settings $Settings -Description "Runs Designer Task Hub continuously and starts immediately when system turns on" -Force

Write-Host "Successfully registered Scheduled Task: $TaskName" -ForegroundColor Green

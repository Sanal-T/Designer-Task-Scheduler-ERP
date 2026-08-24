$StartupFolder = [System.IO.Path]::Combine($env:APPDATA, 'Microsoft\Windows\Start Menu\Programs\Startup')
$ShortcutPath = [System.IO.Path]::Combine($StartupFolder, 'DesignerTaskHubServer.lnk')
$VbsPath = "d:\Designers Task Scheduler\scripts\start_server.vbs"

Write-Host "Registering DesignerTaskHub Server for Windows Auto-Startup..." -ForegroundColor Cyan

$WScriptShell = New-Object -ComObject WScript.Shell
$Shortcut = $WScriptShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = "wscript.exe"
$Shortcut.Arguments = """$VbsPath"""
$Shortcut.WorkingDirectory = "d:\Designers Task Scheduler"
$Shortcut.Description = "Designer Task Hub Server Background Auto-Start"
$Shortcut.Save()

Write-Host "Successfully registered Server Startup shortcut to:" -ForegroundColor Green
Write-Host $ShortcutPath -ForegroundColor White
Write-Host "Server will now automatically run silently in the background whenever Windows turns on!" -ForegroundColor Cyan

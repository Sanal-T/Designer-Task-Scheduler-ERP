param (
    [int]$DesignerId = 2,
    [string]$ServerUrl = "http://localhost:5050"
)

$StartupFolder = [System.IO.Path]::Combine($env:APPDATA, 'Microsoft\Windows\Start Menu\Programs\Startup')
$ShortcutPath = [System.IO.Path]::Combine($StartupFolder, 'DesignerTaskHub.lnk')
$TargetUrl = "$ServerUrl/?role=designer&userId=$DesignerId"

Write-Host "Creating Windows Startup shortcut for Designer ID $DesignerId..." -ForegroundColor Cyan

$WScriptShell = New-Object -ComObject WScript.Shell
$Shortcut = $WScriptShell.CreateShortcut($ShortcutPath)

# Check if Google Chrome or MS Edge is installed for App Mode kiosk pop-up
$ChromePath = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$EdgePath = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

if (Test-Path $ChromePath) {
    $Shortcut.TargetPath = $ChromePath
    $Shortcut.Arguments = "--app=""$TargetUrl"""
    Write-Host "Configured shortcut using Chrome App Mode popup." -ForegroundColor Green
} elseif (Test-Path $EdgePath) {
    $Shortcut.TargetPath = $EdgePath
    $Shortcut.Arguments = "--app=""$TargetUrl"""
    Write-Host "Configured shortcut using Microsoft Edge App Mode popup." -ForegroundColor Green
} else {
    $Shortcut.TargetPath = $TargetUrl
    Write-Host "Configured shortcut using Default Web Browser." -ForegroundColor Yellow
}

$Shortcut.Description = "Designer Task Hub - Morning Task Popup"
$Shortcut.Save()

Write-Host "Successfully installed startup shortcut to:" -ForegroundColor Green
Write-Host $ShortcutPath -ForegroundColor White
Write-Host "When the system starts, Designer Task Popup will auto-open!" -ForegroundColor Cyan

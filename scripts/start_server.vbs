Set WshShell = CreateObject("WScript.Shell")
WshShell.Run "cmd /c cd /d ""d:\Designers Task Scheduler"" && node server/index.js", 0, False

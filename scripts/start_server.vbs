Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "d:\Designers Task Scheduler"
WshShell.Run "cmd.exe /c ""d:\Designers Task Scheduler\scripts\launch_server.bat""", 0, False

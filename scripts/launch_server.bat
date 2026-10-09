@echo off
cd /d "d:\Designers Task Scheduler"
set PATH=C:\Program Files\nodejs;%APPDATA%\npm;%LOCALAPPDATA%\Programs\nodejs;%PATH%
call pm2 resurrect
call pm2 start "d:\Designers Task Scheduler\ecosystem.config.cjs" --silent
call pm2 save --silent

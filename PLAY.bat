@echo off
title THE HAUNTED: No Way Out
echo Launching THE HAUNTED: No Way Out...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-server.ps1" -Port 8765 -OpenBrowser
pause

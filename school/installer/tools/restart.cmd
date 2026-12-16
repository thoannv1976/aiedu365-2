@echo off
chcp 65001 >nul
title Khoi dong lai Chatbot AIEDU365
net session >nul 2>&1 || (powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs" & exit /b)
echo Dang khoi dong lai chatbot...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0service.ps1" restart
echo.
pause

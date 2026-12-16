@echo off
chcp 65001 >nul
title Trang thai Chatbot AIEDU365
net session >nul 2>&1 || (powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs" & exit /b)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0service.ps1" status
echo.
pause

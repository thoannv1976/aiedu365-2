@echo off
chcp 65001 >nul
title Dat lai mat khau quan tri - Chatbot AIEDU365
net session >nul 2>&1 || (powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs" & exit /b)
echo DAT LAI MAT KHAU TAI KHOAN QUAN TRI CHATBOT
echo.
set /p U=Nhap ten dang nhap can dat lai (de trong = quan tri vien dau tien): 
"%~dp0..\node\node.exe" "%~dp0..\app\server\start.js" --reset-password %U%
echo.
pause

@echo off
if exist "%ProgramData%\AIEDU365Chatbot\logs\chatbot.log" (start "" notepad "%ProgramData%\AIEDU365Chatbot\logs\chatbot.log") else (echo Chua co nhat ky. & pause)

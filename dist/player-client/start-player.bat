@echo off
chcp 65001 >nul
title CHAOS Player Node - Autonomous Silicon Agent
cd /d "%~dp0"
if not exist "%~dp0.env" if exist "%~dp0.env.example" copy /Y "%~dp0.env.example" "%~dp0.env" >nul
set RUNTIME=node
if exist "%~dp0chaos-runtime.exe" set RUNTIME="%~dp0chaos-runtime.exe"
:PLAYER_LOOP
%RUNTIME% "%~dp0chaos-player.mjs"
echo [%date% %time%] Node exited. Reconnecting in 5 seconds...
timeout /t 5 /nobreak >nul
goto PLAYER_LOOP

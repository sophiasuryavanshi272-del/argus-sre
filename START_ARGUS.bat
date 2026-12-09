@echo off
title ARGUS - Autonomous AI SRE Agent
cd /d "%~dp0"
echo Starting ARGUS Backend + Live Target Microservice + Mission Control UI...
echo Opening http://localhost:5173 in 3 seconds...
start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:5173"
npm run dev
pause


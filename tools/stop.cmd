@echo off
setlocal
cd /d "%~dp0"
set PYTHONUTF8=1
python run.py --stop
if errorlevel 1 pause
endlocal

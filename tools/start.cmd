@echo off
setlocal
cd /d "%~dp0"
set PYTHONUTF8=1
python -u run.py --open
if errorlevel 1 pause
endlocal

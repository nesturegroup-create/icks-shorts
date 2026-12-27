@echo off
rem Double-click me. Sets everything up the first time, then asks for your topic.
chcp 65001 >nul
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
  echo First run: installing. This takes a few minutes...
  py -3 -m venv .venv 2>nul || python -m venv .venv
  if not exist .venv\Scripts\python.exe echo Python is missing. Install it from https://www.python.org/downloads/ and tick "Add to PATH". & pause & exit /b 1
  .venv\Scripts\python -m pip install -q -r requirements.txt || (echo Installation failed. Check your internet connection. & pause & exit /b 1)
)
set "TOPIC=%~1"
if not defined TOPIC set /p "TOPIC=Your topic: "
.venv\Scripts\python make.py "%TOPIC%"
pause

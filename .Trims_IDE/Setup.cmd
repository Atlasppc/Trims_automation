@echo off
setlocal
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" goto install
where py >nul 2>nul
if errorlevel 1 goto usepython
py -3.12 -m venv .venv
if not errorlevel 1 goto install
:usepython
python -m venv .venv
if errorlevel 1 goto fail
:install
".venv\Scripts\python.exe" -c "import sys;sys.exit(sys.version_info < (3,10))"
if errorlevel 1 goto fail
".venv\Scripts\python.exe" -m pip install --no-index --find-links wheels --require-hashes -r offline.lock
if errorlevel 1 goto fail
".venv\Scripts\python.exe" -m unittest -v
if errorlevel 1 goto fail
echo Setup complete. Run Verify.cmd for the four-workbook check.
pause
exit /b 0
:fail
echo Setup failed. Use Python 3.12 with venv and pip. See the guide.
pause
exit /b 1

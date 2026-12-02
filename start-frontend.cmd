@echo off
cd /d "%~dp0"
node scripts\serve-frontend.mjs --open
if errorlevel 1 pause

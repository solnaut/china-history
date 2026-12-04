@echo off
setlocal
set "previousCodePage="
for /f "tokens=2 delims=:" %%P in ('chcp') do set "previousCodePage=%%P"
chcp 65001 >nul
if exist "%~dp0release\山河纪\山河纪.exe" (
    start "" /b "%~dp0release\山河纪\山河纪.exe" %*
) else (
    start "" /min "%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -STA -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0launcher\launcher.ps1" %*
)
set "launchResult=%errorlevel%"
if defined previousCodePage chcp %previousCodePage% >nul
exit /b %launchResult%

@echo off
setlocal
where pwsh.exe >nul 2>&1
if errorlevel 1 (
  powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\release.ps1" %*
) else (
  pwsh.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\release.ps1" %*
)
set "RELEASE_EXIT=%errorlevel%"
if not "%RELEASE_EXIT%"=="0" echo GTA Intel release failed. Review the step above.
exit /b %RELEASE_EXIT%

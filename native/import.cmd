@echo off
setlocal
chcp 65001 >nul
"%~dp0runtime\node.exe" --disable-warning=ExperimentalWarning --disable-warning=MODULE_TYPELESS_PACKAGE_JSON "%~dp0game\tools\importuj_swiaty.mjs" "%APPDATA%\Voxel Game" "%LOCALAPPDATA%\Various Roots Native" "%~dp0..\Various Roots\Various Roots.exe" --ask
set "RESULT=%ERRORLEVEL%"
pause
exit /b %RESULT%

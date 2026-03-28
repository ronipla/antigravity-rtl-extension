@echo off
echo Building Antigravity RTL Extension v2.0.0...
cd /d "C:\Users\ronip\My Projects\antigravity-rtl-extension"

echo Step 1: Compiling TypeScript...
call npm run compile
if errorlevel 1 (echo COMPILE FAILED & pause & exit /b 1)

echo Step 2: Packaging extension...
npx vsce package --no-yarn --allow-star-activation --allow-missing-repository
if errorlevel 1 (echo PACKAGE FAILED & pause & exit /b 1)

echo.
echo SUCCESS! Version 2.0.0 packaged.
echo File: C:\Users\ronip\My Projects\antigravity-rtl-extension\antigravity-rtl-2.0.0.vsix
echo.
echo Now in Antigravity: Extensions - click ... - Install from VSIX
echo Then: Ctrl+Shift+P - Developer: Reload Window
pause

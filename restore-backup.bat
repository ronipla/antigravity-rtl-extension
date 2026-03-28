@echo off
echo Restoring Antigravity workbench.html from backup...

set "TARGET=C:\Users\ronip\AppData\Local\Programs\Antigravity\resources\app\out\vs\code\electron-browser\workbench\workbench.html"
set "BACKUP=%TARGET%.bak"

if not exist "%BACKUP%" (
    echo ERROR: No backup file found at:
    echo %BACKUP%
    echo Cannot restore automatically.
    pause
    exit /b 1
)

copy /Y "%BACKUP%" "%TARGET%"
echo.
echo SUCCESS! workbench.html restored from backup.
echo Now restart Antigravity completely - close and reopen it.
pause

@echo off
chcp 65001 >nul
echo ========================================
echo   树树枝繁叶茂 - 开机自启设置
echo ========================================
echo.

set "STARTUP_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "SHORTCUT=%STARTUP_DIR%\树树枝繁叶茂.lnk"
set "EXE_PATH=%~dp0dist\win-unpacked\树树枝繁叶茂.exe"

if not exist "%EXE_PATH%" (
    echo [X] 错误：找不到 %EXE_PATH%
    pause
    exit /b 1
)

set "VBS=%TEMP%\create_shortcut.vbs"
echo Set WshShell = CreateObject("WScript.Shell") > "%VBS%"
echo Set Shortcut = WshShell.CreateShortcut("%SHORTCUT%") >> "%VBS%"
echo Shortcut.TargetPath = "%EXE_PATH%" >> "%VBS%"
echo Shortcut.WorkingDirectory = "%~dp0dist\win-unpacked" >> "%VBS%"
echo Shortcut.Description = "树树枝繁叶茂" >> "%VBS%"
echo Shortcut.Save >> "%VBS%"

cscript //nologo "%VBS%"
del "%VBS%"

echo [√] 已设置开机自启
echo     目标: %EXE_PATH%
echo.
echo 数据存储在: data\ 目录（在 exe 旁边）
echo 如需取消，删除此快捷方式:
echo     %SHORTCUT%
echo.
pause

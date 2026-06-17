@echo off
chcp 65001 >nul
title 树树枝繁叶茂 (调试模式 - 可看到日志输出)
cd /d "%~dp0"
echo 树树枝繁叶茂 - 调试模式
echo 关闭此窗口将同时关闭应用
echo.
node node_modules/electron/cli.js . --no-sandbox
pause

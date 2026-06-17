' 树树枝繁叶茂 - 无终端窗口启动器
Set WshShell = CreateObject("WScript.Shell")
scriptDir = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = scriptDir
WshShell.Run "cmd /c node node_modules\electron\cli.js . --no-sandbox", 0, False
Set WshShell = Nothing

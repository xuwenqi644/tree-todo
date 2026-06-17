# 🌳 树树枝繁叶茂

> 一款轻量、优雅的 Windows 桌面待办小部件

![platform](https://img.shields.io/badge/platform-Windows-blue)
![electron](https://img.shields.io/badge/built%20with-Electron-brightgreen)
![license](https://img.shields.io/badge/license-MIT-green)

---

## ✨ 特性

- 🪟 **毛玻璃半透明设计** — 悬浮桌面，美观不遮挡
- 📌 **一键置顶** — 置顶时始终可见；取消置顶后鼠标离开自动缩起为标题栏
- 🎨 **4 款主题配色** — 樱花粉 / 薄荷绿 / 薰衣紫 / 暖阳黄
- 🔍 **透明度调节** — 4 档可选（88%～98%）
- 📂 **自动归档** — 已完成超过 7 天的事项自动归档为 Markdown
- ⚡ **全局快捷键** — `Ctrl + Shift + T` 一键呼出/隐藏
- 🌓 **暗色模式** — 自动跟随系统主题
- 📎 **边缘吸附** — 拖拽靠近屏幕边缘自动贴合

## 📸 截图

> 待补充（欢迎提交截图 PR）

## 📥 下载安装

前往 [**Releases 页面**](../../releases) 下载最新版 `树树枝繁叶茂_Setup_v*.exe`，双击安装即可。

> 仅支持 Windows 10/11，需要 64 位系统。

## 🛠 本地开发

```bash
# 克隆仓库
git clone https://github.com/YOUR_USERNAME/tree-todo.git
cd tree-todo

# 安装依赖
npm install

# 启动开发模式
npm start
```

## 📦 自行打包

```bash
npm run build
```

打包产物在 `dist/` 目录下。

## 📖 使用说明

详见 [使用说明.md](./使用说明.md)

## 🏗 技术栈

- [Electron](https://www.electronjs.org/) — 桌面应用框架
- 原生 HTML / CSS / JavaScript — 无额外前端框架
- [electron-builder](https://www.electron.build/) — 打包工具

## 📁 项目结构

```
├── main.js          # Electron 主进程
├── preload.js       # 预加载脚本（安全桥接）
├── renderer.js      # 渲染进程（UI 逻辑）
├── index.html       # 界面结构
├── style.css        # 样式
├── package.json     # 项目配置
└── 使用说明.md       # 用户手册
```

## 👩‍💻 作者

**Vicky Xu** © 2026

---

> 🍃 愿你每天都井井有条

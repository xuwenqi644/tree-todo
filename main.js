const { app, BrowserWindow, globalShortcut, Tray, Menu, screen, ipcMain, nativeTheme, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// 便携模式：数据存储在 exe 旁边的 data 目录
// 便携版用 PORTABLE_EXECUTABLE_FILE 环境变量获取真实 exe 路径
const isPackaged = app.isPackaged;
let exeDir;
if (!isPackaged) {
  exeDir = __dirname;
} else if (process.env.PORTABLE_EXECUTABLE_FILE) {
  // electron-builder 便携版
  exeDir = path.dirname(process.env.PORTABLE_EXECUTABLE_FILE);
} else {
  // 安装版
  exeDir = path.dirname(app.getPath('exe'));
}
const dataDir = path.join(exeDir, 'data');

// 启动时输出数据目录（调试用）
console.log('[树树枝繁叶茂] 数据目录:', dataDir);

function ensureDataDir() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

const configPath = path.join(dataDir, 'todo-config.json');
const archivePath = path.join(dataDir, '已完成归档.md');
const todosPath = path.join(dataDir, 'todos.json');
const completedArchivePath = path.join(dataDir, 'completed-archive.json');

function loadConfig() {
  ensureDataDir();
  try {
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    }
  } catch (e) { /* ignore */ }
  return {};
}

function saveConfig(config) {
  try {
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
  } catch (e) { /* ignore */ }
}

// 单实例锁：防止重复启动导致多个托盘图标
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    // 用户尝试启动第二个实例 → 显示已有窗口
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      if (isCollapsed) expandWindow();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

let mainWindow = null;
let tray = null;
let isQuitting = false;
let snapEnabled = true;

// 自动缩起/弹出状态
let autoHideEnabled = true;   // 是否启用自动缩起（默认启用，取决于置顶状态）
let isCollapsed = false;      // 当前是否处于缩起状态
let originalBounds = null;    // 缩起前的窗口位置和大小
let collapseTimer = null;     // 缩起延迟计时器
let isAnimating = false;      // 是否正在执行动画

const COLLAPSED_HEIGHT = 55;  // 缩起后仅显示标题栏（约55px）
const COLLAPSE_DELAY = 600;   // 鼠标离开后延迟缩起（毫秒）

function createWindow() {
  const config = loadConfig();
  const { width = 360, height = 520, x, y, alwaysOnTop = true, opacity = 0.92 } = config;

  const windowOptions = {
    width,
    height,
    minWidth: 280,
    minHeight: 350,
    maxWidth: 600,
    maxHeight: 800,
    x,
    y,
    frame: false,
    transparent: true,
    alwaysOnTop,
    skipTaskbar: true,
    resizable: true,
    hasShadow: true,
    opacity,
    icon: path.join(__dirname, 'icon-tree.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  };

  // 如果之前没有保存位置，则居中
  if (x === undefined || y === undefined) {
    const primaryDisplay = screen.getPrimaryDisplay();
    const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;
    windowOptions.x = Math.round(screenWidth - width - 40);
    windowOptions.y = Math.round((screenHeight - height) / 2);
  }

  mainWindow = new BrowserWindow(windowOptions);

  mainWindow.loadFile('index.html');

  // 根据配置设置自动缩起状态（置顶→禁用缩起，未置顶→启用缩起）
  autoHideEnabled = !alwaysOnTop;

  // 如果启动时自动缩起已启用，延时后自动缩起
  if (autoHideEnabled) {
    scheduleCollapse();
  }

  // 保存窗口位置和大小
  const saveWindowState = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    // 缩起状态下不保存位置（保存的是展开状态的位置）
    if (isCollapsed || isAnimating) return;
    const bounds = mainWindow.getBounds();
    const cfg = loadConfig();
    cfg.x = bounds.x;
    cfg.y = bounds.y;
    cfg.width = bounds.width;
    cfg.height = bounds.height;
    saveConfig(cfg);
  };

  mainWindow.on('resize', saveWindowState);
  mainWindow.on('move', saveWindowState);

  // 窗口移动结束后边缘吸附
  let moveTimer = null;
  mainWindow.on('move', () => {
    if (moveTimer) clearTimeout(moveTimer);
    moveTimer = setTimeout(() => snapToEdge(), 150);
  });

  // 鼠标进入/离开 → 自动缩起/弹出
  mainWindow.on('mouse-enter', () => {
    cancelCollapse();
  });

  mainWindow.on('mouse-leave', () => {
    scheduleCollapse();
  });

  // 窗口大小/位置变化时更新 originalBounds
  mainWindow.on('resize', () => {
    if (!isCollapsed && !isAnimating && mainWindow && !mainWindow.isDestroyed()) {
      const bounds = mainWindow.getBounds();
      originalBounds = { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
    }
  });

  // 缩起状态下移动窗口时同步更新 originalBounds 的 x 坐标
  mainWindow.on('move', () => {
    if (isCollapsed && !isAnimating && mainWindow && !mainWindow.isDestroyed()) {
      const bounds = mainWindow.getBounds();
      if (originalBounds) {
        originalBounds.x = bounds.x;
      }
    }
  });

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function snapToEdge() {
  if (!mainWindow || !snapEnabled) return;
  const SNAP = 20;
  const bounds = mainWindow.getBounds();
  const display = screen.getDisplayNearestPoint({ x: bounds.x, y: bounds.y });
  const { x: screenX, y: screenY, width: screenW, height: screenH } = display.workArea;

  let newX = bounds.x;
  let newY = bounds.y;

  // 左边缘
  if (Math.abs(bounds.x - screenX) <= SNAP) newX = screenX;
  // 右边缘
  if (Math.abs((bounds.x + bounds.width) - (screenX + screenW)) <= SNAP) newX = screenX + screenW - bounds.width;
  // 上边缘
  if (Math.abs(bounds.y - screenY) <= SNAP) newY = screenY;
  // 下边缘
  if (Math.abs((bounds.y + bounds.height) - (screenY + screenH)) <= SNAP) newY = screenY + screenH - bounds.height;

  // 确保窗口不超出屏幕边界
  newX = Math.max(screenX, Math.min(newX, screenX + screenW - bounds.width));
  newY = Math.max(screenY, Math.min(newY, screenY + screenH - bounds.height));

  if (newX !== bounds.x || newY !== bounds.y) {
    snapEnabled = false;
    mainWindow.setBounds({ x: newX, y: newY, width: bounds.width, height: bounds.height });
    setTimeout(() => { snapEnabled = true; }, 200);
  }
}

// ===== 自动缩起/弹出动画 =====
function animateBounds(fromBounds, toBounds, callback) {
  if (isAnimating) return;
  isAnimating = true;

  const steps = 22;
  const interval = 14; // ~14ms per step, 总时长约 300ms
  let step = 0;

  const timer = setInterval(() => {
    step++;
    // easeInOutCubic
    const t = step / steps;
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const current = {
      x: Math.round(fromBounds.x + (toBounds.x - fromBounds.x) * eased),
      y: Math.round(fromBounds.y + (toBounds.y - fromBounds.y) * eased),
      width: Math.round(fromBounds.width + (toBounds.width - fromBounds.width) * eased),
      height: Math.round(fromBounds.height + (toBounds.height - fromBounds.height) * eased),
    };

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setBounds(current);
    }

    if (step >= steps) {
      clearInterval(timer);
      isAnimating = false;
      if (callback) callback();
    }
  }, interval);
}

function collapseWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (isCollapsed || isAnimating) return;
  if (!autoHideEnabled) return;

  // 清除可能存在的计时器
  if (collapseTimer) {
    clearTimeout(collapseTimer);
    collapseTimer = null;
  }

  const bounds = mainWindow.getBounds();
  originalBounds = { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };

  const display = screen.getDisplayNearestPoint({ x: bounds.x, y: bounds.y });
  const screenTop = display.workArea.y;

  // 缩起后窗口仅显示标题栏高度，吸附在屏幕顶部
  const collapsedBounds = {
    x: originalBounds.x,
    y: screenTop,
    width: originalBounds.width,
    height: COLLAPSED_HEIGHT,
  };

  // 如果窗口已经紧贴顶部，且高度已经很小，不需要缩起
  if (Math.abs(bounds.y - screenTop) < 5 && Math.abs(bounds.height - COLLAPSED_HEIGHT) < 10) {
    return;
  }

  // 临时降低最小高度限制以允许缩起
  mainWindow.setMinimumSize(280, 40);

  animateBounds(bounds, collapsedBounds, () => {
    isCollapsed = true;
    // 缩起状态下禁止调整大小
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setResizable(false);
    }
  });
}

function expandWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (!isCollapsed || isAnimating) return;

  // 清除缩起计时器
  if (collapseTimer) {
    clearTimeout(collapseTimer);
    collapseTimer = null;
  }

  const targetBounds = originalBounds || (() => {
    const bounds = mainWindow.getBounds();
    return { x: bounds.x, y: bounds.y, width: bounds.width, height: 520 };
  })();

  // 恢复可调整大小
  mainWindow.setResizable(true);

  animateBounds(mainWindow.getBounds(), targetBounds, () => {
    isCollapsed = false;
    // 恢复最小高度限制
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setMinimumSize(280, 350);
      // 保存展开后的配置
      const bounds = mainWindow.getBounds();
      const cfg = loadConfig();
      cfg.x = bounds.x;
      cfg.y = bounds.y;
      cfg.width = bounds.width;
      cfg.height = bounds.height;
      saveConfig(cfg);
    }
  });
}

function scheduleCollapse() {
  if (!autoHideEnabled || isCollapsed) return;

  if (collapseTimer) {
    clearTimeout(collapseTimer);
  }

  collapseTimer = setTimeout(() => {
    collapseWindow();
  }, COLLAPSE_DELAY);
}

function cancelCollapse() {
  if (collapseTimer) {
    clearTimeout(collapseTimer);
    collapseTimer = null;
  }
  // 如果处于缩起状态，展开
  if (isCollapsed) {
    expandWindow();
  }
}

function createTray() {
  try {
    tray = new Tray(path.join(__dirname, 'icon-tree.png'));
  } catch (e) {
    console.log('无法创建托盘图标:', e.message);
    return;
  }

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示/隐藏待办',
      click: () => {
        if (mainWindow) {
          if (mainWindow.isVisible()) {
            mainWindow.hide();
          } else {
            mainWindow.show();
            // 如果处于缩起状态，展开窗口
            if (isCollapsed) {
              expandWindow();
            }
            mainWindow.focus();
          }
        } else {
          createWindow();
        }
      },
    },
    {
      label: '置顶切换',
      type: 'checkbox',
      checked: loadConfig().alwaysOnTop !== false,
      click: (menuItem) => {
        if (mainWindow) {
          mainWindow.setAlwaysOnTop(menuItem.checked);
          const cfg = loadConfig();
          cfg.alwaysOnTop = menuItem.checked;
          saveConfig(cfg);

          // 同步自动缩起状态
          autoHideEnabled = !menuItem.checked;
          if (menuItem.checked && isCollapsed) {
            expandWindow();
          }
          if (!menuItem.checked && !isCollapsed) {
            scheduleCollapse();
          }
        }
      },
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setToolTip('树树枝繁叶茂');
  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        // 如果处于缩起状态，展开窗口
        if (isCollapsed) {
          expandWindow();
        }
        mainWindow.focus();
      }
    }
  });
}

// ===== IPC 处理 =====
// 渲染进程鼠标进入/离开（比 BrowserWindow 原事件更可靠）
ipcMain.handle('window-mouse-enter', () => {
  cancelCollapse();
});

ipcMain.handle('window-mouse-leave', () => {
  scheduleCollapse();
});

ipcMain.handle('get-config', () => loadConfig());
ipcMain.handle('save-config', (_, config) => saveConfig(config));
ipcMain.handle('toggle-always-on-top', () => {
  if (mainWindow) {
    const newState = !mainWindow.isAlwaysOnTop();
    mainWindow.setAlwaysOnTop(newState);
    const cfg = loadConfig();
    cfg.alwaysOnTop = newState;
    saveConfig(cfg);

    // 置顶 → 禁用自动缩起，展开窗口；取消置顶 → 启用自动缩起
    autoHideEnabled = !newState;
    if (newState && isCollapsed) {
      // 置顶时如果窗口是缩起的，展开它
      expandWindow();
    }
    if (!newState && !isCollapsed) {
      // 取消置顶后，启动缩起计时器
      scheduleCollapse();
    }

    return newState;
  }
  return true;
});
ipcMain.handle('minimize-window', () => {
  if (mainWindow) mainWindow.minimize();
});
ipcMain.handle('close-window', () => {
  if (mainWindow) mainWindow.hide();
});
ipcMain.handle('get-always-on-top', () => {
  if (mainWindow) return mainWindow.isAlwaysOnTop();
  return true;
});

// 透明度控制
ipcMain.handle('set-opacity', (_, value) => {
  if (mainWindow) {
    mainWindow.setOpacity(value);
    const cfg = loadConfig();
    cfg.opacity = value;
    saveConfig(cfg);
    return value;
  }
  return null;
});
ipcMain.handle('get-opacity', () => {
  if (mainWindow) {
    return mainWindow.getOpacity();
  }
  return 0.92;
});

// 主题设置
ipcMain.handle('get-theme', () => {
  const cfg = loadConfig();
  return cfg.theme || 'pink';
});

ipcMain.handle('set-theme', (_, theme) => {
  const cfg = loadConfig();
  cfg.theme = theme;
  saveConfig(cfg);
  return theme;
});

// 归档已完成事项到 Markdown 文件
ipcMain.handle('archive-completed', (_, oldItems) => {
  if (!oldItems || oldItems.length === 0) return false;
  ensureDataDir();

  try {
    // 按日期分组
    const groups = {};
    for (const item of oldItems) {
      const at = item.completedAt || item.createdAt || '';
      try {
        const d = new Date(at).toISOString().split('T')[0];
        groups[d] = groups[d] || [];
        groups[d].push(item);
      } catch (e) {
        groups['未知日期'] = groups['未知日期'] || [];
        groups['未知日期'].push(item);
      }
    }

    const isNew = !fs.existsSync(archivePath);
    const todayStr = new Date().toISOString().split('T')[0];
    let content = '';

    if (isNew) {
      content += '# 🌳 树树枝繁叶茂 - 已完成归档\n\n';
      content += `> 自动归档时间：${todayStr}\n\n`;
    }

    content += '\n---\n\n';
    for (const d of Object.keys(groups).sort()) {
      content += `## ${d}  (${groups[d].length}项)\n\n`;
      for (const item of groups[d]) {
        content += `- [x] ${item.text}\n`;
      }
      content += '\n';
    }

    fs.appendFileSync(archivePath, content, 'utf-8');
    return true;
  } catch (e) {
    console.error('归档失败:', e.message);
    return false;
  }
});

// 获取归档文件路径（用于打开）
ipcMain.handle('get-archive-path', () => archivePath);

ipcMain.handle('open-archive', () => {
  try {
    if (!fs.existsSync(archivePath)) {
      fs.writeFileSync(archivePath, '# 🌳 树树枝繁叶茂 - 已完成归档\n\n', 'utf-8');
    }
    shell.openPath(archivePath);
    return true;
  } catch (e) {
    return false;
  }
});

// 待办数据文件存储（替代 localStorage，确保数据不丢失）
ipcMain.handle('load-todos', () => {
  ensureDataDir();
  try {
    if (fs.existsSync(todosPath)) {
      return JSON.parse(fs.readFileSync(todosPath, 'utf-8'));
    }
  } catch (e) { /* ignore */ }
  return [];
});

ipcMain.handle('save-todos', (_, todos) => {
  ensureDataDir();
  try {
    fs.writeFileSync(todosPath, JSON.stringify(todos, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error('保存待办失败:', e.message);
    return false;
  }
});

ipcMain.handle('load-completed-archive', () => {
  ensureDataDir();
  try {
    if (fs.existsSync(completedArchivePath)) {
      return JSON.parse(fs.readFileSync(completedArchivePath, 'utf-8'));
    }
  } catch (e) { /* ignore */ }
  return [];
});

ipcMain.handle('save-completed-archive', (_, archive) => {
  ensureDataDir();
  try {
    fs.writeFileSync(completedArchivePath, JSON.stringify(archive, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error('保存归档失败:', e.message);
    return false;
  }
});

app.whenReady().then(() => {
  createWindow();

  try {
    createTray();
  } catch (e) {
    console.log('无法创建托盘图标:', e.message);
  }

  // 全局快捷键：Ctrl+Shift+T 切换显示
  globalShortcut.register('Ctrl+Shift+T', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        // 如果处于缩起状态，展开窗口
        if (isCollapsed) {
          expandWindow();
        }
        mainWindow.focus();
      }
    }
  });
});

app.on('window-all-closed', () => {
  // 不退出，保持在托盘
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

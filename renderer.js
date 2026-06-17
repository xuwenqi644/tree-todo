// ===== 数据管理（主进程文件存储，确保数据不丢失）=====
let todos = [];
let completedArchive = [];
let currentFilter = 'all';
let alwaysOnTop = true;
let currentTheme = 'pink';

async function loadTodos() {
  if (window.todoAPI) {
    return await window.todoAPI.loadTodos();
  }
  // fallback: localStorage
  try {
    const raw = localStorage.getItem('desktop-todo-items');
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}

async function saveTodos(data) {
  if (window.todoAPI) {
    await window.todoAPI.saveTodos(data);
  }
  // 同步备份到 localStorage
  localStorage.setItem('desktop-todo-items', JSON.stringify(data));
}

async function loadCompletedArchive() {
  if (window.todoAPI) {
    return await window.todoAPI.loadCompletedArchive();
  }
  try {
    const raw = localStorage.getItem('desktop-todo-completed-archive');
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}

async function saveCompletedArchive(data) {
  if (window.todoAPI) {
    await window.todoAPI.saveCompletedArchive(data);
  }
  localStorage.setItem('desktop-todo-completed-archive', JSON.stringify(data));
}

// ===== DOM 引用 =====
const todoInput = document.getElementById('todoInput');
const addBtn = document.getElementById('addBtn');
const todoList = document.getElementById('todoList');
const emptyState = document.getElementById('emptyState');
const taskCount = document.getElementById('taskCount');
const clearCompletedBtn = document.getElementById('clearCompleted');
const filterTabs = document.querySelectorAll('.filter-tab');
const pinBtn = document.getElementById('pinBtn');
const minBtn = document.getElementById('minBtn');
const closeBtn = document.getElementById('closeBtn');

// ===== 常量 =====
const ARCHIVE_DAYS = 7;

// ===== 主题系统 =====
const THEMES = {
  pink:  { name: '🌸 樱花粉', hex: '#FF9EB1' },
  green: { name: '🍃 薄荷绿', hex: '#6ECF96' },
  purple:{ name: '🪻 薰衣紫', hex: '#B49DDB' },
  yellow:{ name: '🌼 暖阳黄', hex: '#F0C878' },
};

function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return { r, g, b };
}

function darkenHex(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  const f = 1 - amount;
  return '#' + [r, g, b].map(c => Math.round(c * f).toString(16).padStart(2, '0')).join('');
}

function applyTheme(themeName) {
  const theme = THEMES[themeName] || THEMES.pink;
  const hex = theme.hex;
  const { r, g, b } = hexToRgb(hex);
  const hoverHex = darkenHex(hex, 0.12);
  const root = document.documentElement;

  root.style.setProperty('--primary', hex);
  root.style.setProperty('--primary-hover', hoverHex);
  root.style.setProperty('--primary-light', `rgba(${r}, ${g}, ${b}, 0.2)`);
  root.style.setProperty('--primary-glow', `rgba(${r}, ${g}, ${b}, 0.3)`);
  root.style.setProperty('--accent-glow', `rgba(${r}, ${g}, ${b}, 0.3)`);
  root.style.setProperty('--titlebar-bg', `rgba(${r}, ${g}, ${b}, 0.7)`);
  root.style.setProperty('--input-border', `rgba(${r}, ${g}, ${b}, 0.3)`);
  root.style.setProperty('--checkbox-border', `rgba(${r}, ${g}, ${b}, 0.5)`);
  root.style.setProperty('--add-btn-shadow', `0 4px 12px rgba(${r}, ${g}, ${b}, 0.4)`);
  root.style.setProperty('--scrollbar-thumb', `rgba(${r}, ${g}, ${b}, 0.2)`);
  root.style.setProperty('--scrollbar-thumb-hover', `rgba(${r}, ${g}, ${b}, 0.4)`);
  root.style.setProperty('--todo-hover-border', `rgba(${r}, ${g}, ${b}, 0.15)`);
  root.style.setProperty('--todo-hover-shadow', `0 2px 12px rgba(${r}, ${g}, ${b}, 0.12)`);
  root.style.setProperty('--delete-hover-bg', `rgba(${r}, ${g}, ${b}, 0.2)`);
  root.style.setProperty('--footer-btn-hover-bg', `rgba(${r}, ${g}, ${b}, 0.3)`);
  root.style.setProperty('--danger', hex);
  root.style.setProperty('--danger-hover', hoverHex);
  root.style.setProperty('--border', `rgba(${r}, ${g}, ${b}, 0.2)`);
  root.style.setProperty('--border-focus', `rgba(${r}, ${g}, ${b}, 0.5)`);
  root.style.setProperty('--shadow', `0 4px 24px rgba(${r}, ${g}, ${b}, 0.12), 0 1px 4px rgba(${r}, ${g}, ${b}, 0.06)`);
  root.style.setProperty('--shadow-card', `0 1px 6px rgba(${r}, ${g}, ${b}, 0.08)`);
  root.style.setProperty('--bg-hover', `rgba(${r}, ${g}, ${b}, 0.08)`);
  // 注意：背景色保持白色半透明，不跟随主题变化

  // 更新树图标的颜色
  const treeIcon = document.querySelector('.title-icon svg path');
  if (treeIcon) treeIcon.setAttribute('fill', hex);
  const treeTrunk = document.querySelector('.title-icon svg rect');
  if (treeTrunk) treeTrunk.setAttribute('fill', hoverHex);

  currentTheme = themeName;
}

// ===== 初始化 =====
async function init() {
  todos = await loadTodos();
  completedArchive = await loadCompletedArchive();

  // 迁移：如果文件为空但 localStorage 有旧数据，自动迁移
  if (todos.length === 0) {
    const localData = localStorage.getItem('desktop-todo-items');
    if (localData) {
      try {
        todos = JSON.parse(localData);
        await saveTodos(todos);
      } catch (e) { /* ignore */ }
    }
  }
  if (completedArchive.length === 0) {
    const localArchive = localStorage.getItem('desktop-todo-completed-archive');
    if (localArchive) {
      try {
        completedArchive = JSON.parse(localArchive);
        await saveCompletedArchive(completedArchive);
      } catch (e) { /* ignore */ }
    }
  }

  if (window.todoAPI) {
    alwaysOnTop = await window.todoAPI.getAlwaysOnTop();
    updatePinButton();

    // 加载并应用保存的主题
    const savedTheme = await window.todoAPI.getTheme();
    applyTheme(savedTheme || 'pink');
  } else {
    applyTheme('pink');
  }

  // 归档超过7天的已完成项
  await archiveOldCompleted();

  renderTodos();
  updateTaskCount();
  updatePinButton();
}

function updatePinButton() {
  if (alwaysOnTop) {
    pinBtn.classList.add('active');
    pinBtn.title = '已置顶：窗口常驻显示';
  } else {
    pinBtn.classList.remove('active');
    pinBtn.title = '未置顶：鼠标离开后自动缩起';
  }
}

// ===== 归档逻辑 =====
async function archiveOldCompleted() {
  const now = new Date();
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ARCHIVE_DAYS);

  function splitOldItems(items) {
    const old = [];
    const keep = [];
    for (const item of items) {
      if (!item.completed) {
        keep.push(item);
        continue;
      }
      const at = item.completedAt || item.createdAt || '';
      const d = new Date(at);
      if (isNaN(d.getTime()) || d >= cutoff) {
        keep.push(item);
      } else {
        old.push(item);
      }
    }
    return { old, keep };
  }

  const mainResult = splitOldItems(todos);
  const archiveResult = splitOldItems(completedArchive);

  const allOld = [...mainResult.old, ...archiveResult.old];

  if (allOld.length > 0) {
    if (window.todoAPI) {
      await window.todoAPI.archiveCompleted(allOld);
    }
    todos = mainResult.keep;
    completedArchive = archiveResult.keep;
    await saveTodos(todos);
    await saveCompletedArchive(completedArchive);
  }
}

// ===== 获取"已完成"视图的合并列表 =====
function getCompletedItems() {
  const fromMain = todos.filter(t => t.completed);
  return [...fromMain, ...completedArchive];
}

// ===== 渲染待办列表 =====
function renderTodos() {
  const items = todoList.querySelectorAll('.todo-item, .date-header, .archive-tip');
  items.forEach(item => item.remove());

  const filtered = getFilteredTodos();

  if (filtered.length === 0) {
    emptyState.classList.remove('hidden');
    const emptyP = emptyState.querySelector('p');
    const emptySub = emptyState.querySelector('.empty-sub');
    if (todos.length === 0 && completedArchive.length === 0) {
      emptyP.textContent = '还没有待办事项';
      emptySub.textContent = '添加一个新任务开始吧';
    } else if (currentFilter === 'active') {
      emptyP.textContent = '🎉 全部完成！';
      emptySub.textContent = '没有进行中的任务了';
    } else if (currentFilter === 'completed') {
      emptyP.textContent = '还没有已完成的任务';
      emptySub.textContent = '完成一个任务试试吧';
    }
  } else {
    emptyState.classList.add('hidden');

    if (currentFilter === 'completed') {
      renderCompletedGrouped(filtered);
    } else if (currentFilter === 'all') {
      // 全部视图：未完成在前，已完成在后
      const active = filtered.filter(t => !t.completed);
      const completed = filtered.filter(t => t.completed);
      [...active, ...completed].forEach((todo) => {
        const index = todos.indexOf(todo);
        const el = createTodoElement(todo, index);
        todoList.appendChild(el);
      });
    } else {
      filtered.forEach((todo) => {
        const index = todos.indexOf(todo);
        const el = createTodoElement(todo, index);
        todoList.appendChild(el);
      });
    }
  }
}

function getFilteredTodos() {
  switch (currentFilter) {
    case 'active':
      return todos.filter(t => !t.completed);
    case 'completed':
      return getCompletedItems();
    default:
      return todos;
  }
}

function updateTaskCount() {
  const activeCount = todos.filter(t => !t.completed).length;
  taskCount.textContent = activeCount;
}

// ===== 已完成视图：按日期分组 =====
function renderCompletedGrouped(completed) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  function getDateKey(todo) {
    const at = todo.completedAt || todo.createdAt || '';
    const d = new Date(at);
    if (isNaN(d.getTime())) return today;
    d.setHours(0, 0, 0, 0);
    return d;
  }

  const groups = new Map();
  for (const todo of completed) {
    const d = getDateKey(todo);
    const key = d.getTime();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(todo);
  }

  const sortedDates = Array.from(groups.keys()).sort((a, b) => b - a);
  const todayTime = today.getTime();
  const yesterdayTime = yesterday.getTime();

  const reordered = [];
  if (sortedDates.includes(todayTime)) {
    reordered.push(todayTime);
    sortedDates.splice(sortedDates.indexOf(todayTime), 1);
  }
  if (sortedDates.includes(yesterdayTime)) {
    reordered.push(yesterdayTime);
    sortedDates.splice(sortedDates.indexOf(yesterdayTime), 1);
  }
  reordered.push(...sortedDates);

  for (const dateKey of reordered) {
    const items = groups.get(dateKey);
    const d = new Date(dateKey);

    let dateLabel;
    if (dateKey === todayTime) {
      dateLabel = '📅  今天';
    } else if (dateKey === yesterdayTime) {
      dateLabel = '📅  昨天';
    } else {
      dateLabel = `📅  ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    const header = document.createElement('div');
    header.className = 'date-header';
    header.innerHTML = `<span class="date-label">${dateLabel}</span><span class="date-count">${items.length}项</span>`;
    todoList.appendChild(header);

    for (const todo of items) {
      const mainIndex = todos.indexOf(todo);
      if (mainIndex >= 0) {
        const el = createTodoElement(todo, mainIndex, true);
        todoList.appendChild(el);
      } else {
        // 归档中的项，用负索引标记（-1, -2, ...）
        const archiveIndex = completedArchive.indexOf(todo);
        const el = createTodoElement(todo, -(archiveIndex + 1), true);
        todoList.appendChild(el);
      }
    }
  }

  const tip = document.createElement('div');
  tip.className = 'archive-tip';
  tip.innerHTML = '<span>📂 超过7天的记录自动归档到本地文档（点击打开）</span>';
  tip.addEventListener('click', async () => {
    if (window.todoAPI) {
      window.todoAPI.openArchive();
    }
  });
  todoList.appendChild(tip);
}

// ===== 创建待办项元素 =====
function createTodoElement(todo, index, showDelete = true) {
  const div = document.createElement('div');
  div.className = 'todo-item';
  div.setAttribute('data-index', index);
  div.draggable = false;

  const checkbox = document.createElement('div');
  checkbox.className = `todo-checkbox${todo.completed ? ' checked' : ''}`;
  if (index >= 0) {
    checkbox.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleTodo(index);
    });
  } else {
    checkbox.style.cursor = 'default';
  }

  const text = document.createElement('span');
  text.className = `todo-text${todo.completed ? ' completed' : ''}`;
  text.textContent = todo.text;

  if (!todo.completed && index >= 0) {
    text.addEventListener('dblclick', () => {
      startEditTodo(index, text);
    });
  }

  if (showDelete) {
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'todo-delete';
    deleteBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
    </svg>`;
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteTodo(index);
    });
    div.appendChild(checkbox);
    div.appendChild(text);
    div.appendChild(deleteBtn);
  } else {
    div.appendChild(checkbox);
    div.appendChild(text);
  }

  return div;
}

// ===== 操作函数 =====
async function addTodo() {
  const text = todoInput.value.trim();
  if (!text) {
    todoInput.focus();
    return;
  }

  todos.unshift({
    id: Date.now(),
    text,
    completed: false,
    createdAt: new Date().toISOString(),
  });

  await saveTodos(todos);
  todoInput.value = '';
  todoInput.focus();
  renderTodos();
  updateTaskCount();
}

async function toggleTodo(index) {
  if (index < 0 || index >= todos.length) return;
  const todo = todos[index];
  todo.completed = !todo.completed;
  if (todo.completed) {
    todo.completedAt = new Date().toISOString();
  } else {
    delete todo.completedAt;
  }
  await saveTodos(todos);

  await archiveOldCompleted();
  renderTodos();
  updateTaskCount();
}

async function deleteTodo(index) {
  // 负索引：从归档列表中删除
  if (index < 0) {
    const archiveIndex = -(index + 1);
    if (archiveIndex < 0 || archiveIndex >= completedArchive.length) return;
    completedArchive.splice(archiveIndex, 1);
    await saveCompletedArchive(completedArchive);
    renderTodos();
    updateTaskCount();
    return;
  }

  // 正索引：从主列表中删除
  if (index >= todos.length) return;
  const todo = todos[index];

  // 已完成项：移到归档列表
  if (todo.completed) {
    completedArchive.push(todo);
    await saveCompletedArchive(completedArchive);
    todos.splice(index, 1);
    await saveTodos(todos);
    renderTodos();
    updateTaskCount();
    return;
  }

  // 未完成项：正常删除（带动画）
  const el = todoList.querySelector(`[data-index="${index}"]`);
  if (el) {
    el.classList.add('removing');
    el.addEventListener('animationend', async () => {
      todos.splice(index, 1);
      await saveTodos(todos);
      renderTodos();
      updateTaskCount();
    }, { once: true });
  } else {
    todos.splice(index, 1);
    await saveTodos(todos);
    renderTodos();
    updateTaskCount();
  }
}

async function clearCompleted() {
  const allCompleted = getCompletedItems();
  if (allCompleted.length === 0) return;

  if (window.todoAPI) {
    await window.todoAPI.archiveCompleted(allCompleted);
  }

  todos = todos.filter(t => !t.completed);
  completedArchive = [];

  await saveTodos(todos);
  await saveCompletedArchive(completedArchive);
  renderTodos();
  updateTaskCount();
}

function startEditTodo(index, textEl) {
  const todo = todos[index];
  if (!todo || todo.completed) return;

  const originalText = todo.text;

  const input = document.createElement('input');
  input.type = 'text';
  input.value = originalText;
  input.className = 'edit-input';

  Object.assign(input.style, {
    flex: '1',
    height: '28px',
    border: '1.5px solid var(--primary)',
    borderRadius: '6px',
    background: 'var(--bg-input)',
    color: 'var(--text-primary)',
    padding: '0 8px',
    fontSize: '13px',
    outline: 'none',
    fontFamily: 'inherit',
    boxShadow: '0 0 0 3px var(--primary-glow)',
  });

  textEl.replaceWith(input);
  input.focus();
  input.select();

  const finishEdit = async () => {
    const newText = input.value.trim();
    if (newText && newText !== originalText) {
      todos[index].text = newText;
      await saveTodos(todos);
    }
    renderTodos();
  };

  input.addEventListener('blur', finishEdit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      finishEdit();
    } else if (e.key === 'Escape') {
      input.value = originalText;
      finishEdit();
    }
  });
}

function setFilter(filter) {
  currentFilter = filter;
  filterTabs.forEach(tab => {
    tab.classList.toggle('active', tab.dataset.filter === filter);
  });
  renderTodos();
}

// ===== 右键菜单 =====
function showContextMenu(e) {
  e.preventDefault();
  const oldMenu = document.getElementById('contextMenu');
  if (oldMenu) oldMenu.remove();

  const menu = document.createElement('div');
  menu.id = 'contextMenu';
  menu.className = 'context-menu';

  // 主题选择
  const themeLabel = document.createElement('div');
  themeLabel.className = 'context-menu-label';
  themeLabel.textContent = '主题颜色';
  menu.appendChild(themeLabel);

  for (const [key, t] of Object.entries(THEMES)) {
    const item = document.createElement('div');
    item.className = 'context-menu-item';
    item.textContent = t.name;
    if (key === currentTheme) item.style.fontWeight = '600';
    item.addEventListener('click', async () => {
      applyTheme(key);
      if (window.todoAPI) {
        await window.todoAPI.setTheme(key);
      }
      menu.remove();
    });
    menu.appendChild(item);
  }

  const sep1 = document.createElement('div');
  sep1.className = 'context-menu-sep';
  menu.appendChild(sep1);

  // 透明度选项
  const opacityLabel = document.createElement('div');
  opacityLabel.className = 'context-menu-label';
  opacityLabel.textContent = '透明度';
  menu.appendChild(opacityLabel);

  const opacityValues = [0.98, 0.95, 0.92, 0.88, 0.84, 0.80];
  for (const v of opacityValues) {
    const item = document.createElement('div');
    item.className = 'context-menu-item';
    item.textContent = `${Math.round(v * 100)}%`;
    item.addEventListener('click', async () => {
      if (window.todoAPI) {
        await window.todoAPI.setOpacity(v);
      }
      menu.remove();
    });
    menu.appendChild(item);
  }

  const sep2 = document.createElement('div');
  sep2.className = 'context-menu-sep';
  menu.appendChild(sep2);

  // 置顶切换
  const pinItem = document.createElement('div');
  pinItem.className = 'context-menu-item';
  pinItem.textContent = alwaysOnTop ? '📌 取消置顶（自动缩起）' : '📌 置顶（常驻不缩起）';
  pinItem.addEventListener('click', async () => {
    if (window.todoAPI) {
      alwaysOnTop = await window.todoAPI.toggleAlwaysOnTop();
      updatePinButton();
    }
    menu.remove();
  });
  menu.appendChild(pinItem);

  // 退出
  const quitItem = document.createElement('div');
  quitItem.className = 'context-menu-item danger';
  quitItem.textContent = '❌ 退出';
  quitItem.addEventListener('click', () => {
    if (window.todoAPI) {
      window.todoAPI.closeWindow();
    }
    menu.remove();
  });
  menu.appendChild(quitItem);

  menu.style.left = Math.min(e.clientX, window.innerWidth - 160) + 'px';
  menu.style.top = Math.min(e.clientY, window.innerHeight - 320) + 'px';

  document.body.appendChild(menu);

  const closeMenu = (ev) => {
    if (!menu.contains(ev.target)) {
      menu.remove();
      document.removeEventListener('click', closeMenu);
    }
  };
  setTimeout(() => document.addEventListener('click', closeMenu), 10);
}

// ===== 事件监听 =====
addBtn.addEventListener('click', addTodo);

todoInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    addTodo();
  }
});

clearCompletedBtn.addEventListener('click', clearCompleted);

filterTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    setFilter(tab.dataset.filter);
  });
});

pinBtn.addEventListener('click', async () => {
  if (window.todoAPI) {
    alwaysOnTop = await window.todoAPI.toggleAlwaysOnTop();
  } else {
    alwaysOnTop = !alwaysOnTop;
  }
  updatePinButton();
});

minBtn.addEventListener('click', () => {
  if (window.todoAPI) {
    window.todoAPI.minimizeWindow();
  }
});

closeBtn.addEventListener('click', () => {
  if (window.todoAPI) {
    window.todoAPI.closeWindow();
  }
});

document.getElementById('titlebar').addEventListener('contextmenu', showContextMenu);
document.addEventListener('contextmenu', (e) => {
  if (e.target.tagName !== 'INPUT') {
    showContextMenu(e);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'n') {
    e.preventDefault();
    todoInput.focus();
  }
  if (e.ctrlKey && e.key === 'd') {
    e.preventDefault();
    clearCompleted();
  }
});

window.addEventListener('blur', () => {
  const menu = document.getElementById('contextMenu');
  if (menu) menu.remove();
});

// ===== 自动缩起：鼠标进入/离开通知主进程 =====
document.body.addEventListener('mouseenter', () => {
  if (window.todoAPI && window.todoAPI.windowMouseEnter) {
    window.todoAPI.windowMouseEnter();
  }
});

document.body.addEventListener('mouseleave', () => {
  if (window.todoAPI && window.todoAPI.windowMouseLeave) {
    window.todoAPI.windowMouseLeave();
  }
});

init();

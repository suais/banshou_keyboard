// ========== 扳手键盘 Web 客户端 ==========

const API = ''; // 同源
let allItems = [];
let allCategories = ['全部'];
let currentCategory = 'all';
let currentSearch = '';
let currentPage = 'launch';
let serverInfo = null;

// ========== 初始化 ==========
async function init() {
  try {
    await loadServerInfo();
    await loadItems();
    renderCategories();
    renderItems();
    updateServerBadge();
    
    // 隐藏启动页，显示主界面
    setTimeout(() => {
      const splash = document.getElementById('splash');
      splash.style.opacity = '0';
      setTimeout(() => {
        splash.style.display = 'none';
        document.getElementById('main').style.display = 'block';
      }, 500);
    }, 800);

    // 加载主题
    const savedTheme = localStorage.getItem('banshou-theme') || 'dark';
    setTheme(savedTheme);

    // 启动系统状态轮询
    setInterval(updateSystemStatus, 5000);
    updateSystemStatus();
    
    // 初始加载音量
    loadVolume();
  } catch (e) {
    console.error('初始化失败:', e);
    showToast('连接服务器失败', 'error');
    // 仍然显示界面
    document.getElementById('splash').style.display = 'none';
    document.getElementById('main').style.display = 'block';
  }
}

// ========== API 调用 ==========
async function apiCall(path, options = {}) {
  try {
    const res = await fetch(API + path, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const data = await res.json();
    return data;
  } catch (e) {
    console.error('API 调用失败:', path, e);
    throw e;
  }
}

async function loadServerInfo() {
  try {
    serverInfo = await apiCall('/api/info');
  } catch (e) {
    serverInfo = null;
  }
}

async function loadItems() {
  try {
    const data = await apiCall('/api/items');
    allItems = data.items || [];
    allCategories = ['全部', ...(data.categories || [])];
  } catch (e) {
    allItems = [];
  }
}

// ========== 渲染 ==========
function renderCategories() {
  const container = document.getElementById('categoryTabs');
  container.innerHTML = allCategories.map(cat => {
    const value = cat === '全部' ? 'all' : cat;
    return `<button class="cat-tab ${currentCategory === value ? 'active' : ''}" data-cat="${value}">${cat}</button>`;
  }).join('');

  container.querySelectorAll('.cat-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      currentCategory = btn.dataset.cat;
      renderCategories();
      renderItems();
    });
  });
}

function renderItems() {
  const grid = document.getElementById('itemsGrid');
  const empty = document.getElementById('emptyState');
  
  let items = allItems;
  
  // 分类筛选
  if (currentCategory !== 'all') {
    items = items.filter(i => (i.category || '常用') === currentCategory);
  }
  
  // 搜索筛选
  if (currentSearch) {
    const q = currentSearch.toLowerCase();
    items = items.filter(i => 
      (i.name || '').toLowerCase().includes(q) ||
      (i.url || '').toLowerCase().includes(q) ||
      (i.path || '').toLowerCase().includes(q)
    );
  }
  
  if (items.length === 0) {
    grid.style.display = 'none';
    empty.style.display = 'block';
    return;
  }
  
  grid.style.display = 'grid';
  empty.style.display = 'none';
  
  grid.innerHTML = items.map(item => {
    const iconHtml = item.icon 
      ? `<img src="${item.icon}" alt="${item.name}" onerror="this.parentElement.innerHTML='<div class=\\'fallback-icon\\'>${getInitials(item.name)}</div>'">`
      : `<div class="fallback-icon">${getInitials(item.name)}</div>`;
    
    return `
      <div class="launch-card" data-id="${item.id}">
        <div class="card-type ${item.type || 'app'}"></div>
        <div class="card-icon">${iconHtml}</div>
        <div class="card-name">${escapeHtml(item.name)}</div>
      </div>
    `;
  }).join('');
  
  // 绑定点击事件
  grid.querySelectorAll('.launch-card').forEach(card => {
    card.addEventListener('click', () => launchItem(card.dataset.id, card));
  });
}

function getInitials(name) {
  if (!name) return '?';
  // 中文名取第一个字
  if (/[\u4e00-\u9fa5]/.test(name)) return name[0];
  // 英文名取首字母
  return name.substring(0, 2).toUpperCase();
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

// ========== 启动项 ==========
async function launchItem(id, cardEl) {
  if (cardEl) {
    cardEl.classList.add('launching');
    setTimeout(() => cardEl.classList.remove('launching'), 600);
  }
  
  showToast('正在启动...', 'info');
  
  try {
    const result = await apiCall(`/api/launch/${id}`, { method: 'POST' });
    if (result.success) {
      showToast(result.message || '启动成功', 'success');
    } else {
      showToast(result.error || '启动失败', 'error');
    }
  } catch (e) {
    showToast('启动失败: ' + e.message, 'error');
  }
}

// ========== 服务器状态 ==========
function updateServerBadge() {
  const dot = document.getElementById('statusDot');
  const name = document.getElementById('serverName');
  
  if (serverInfo && serverInfo.success) {
    dot.classList.remove('offline');
    name.textContent = serverInfo.serverName || '已连接';
  } else {
    dot.classList.add('offline');
    name.textContent = '未连接';
  }
}

// ========== 搜索 ==========
document.getElementById('searchBtn').addEventListener('click', () => {
  const bar = document.getElementById('searchBar');
  const input = document.getElementById('searchInput');
  if (bar.style.display === 'none') {
    bar.style.display = 'flex';
    input.focus();
  } else {
    bar.style.display = 'none';
    currentSearch = '';
    input.value = '';
    renderItems();
  }
});

document.getElementById('searchInput').addEventListener('input', (e) => {
  currentSearch = e.target.value;
  renderItems();
});

document.getElementById('searchClear').addEventListener('click', () => {
  document.getElementById('searchInput').value = '';
  currentSearch = '';
  renderItems();
});

// ========== 主题切换 ==========
function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('banshou-theme', theme);
  
  const moons = document.querySelectorAll('.icon-moon');
  if (theme === 'light') {
    moons.forEach(m => {
      m.innerHTML = '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>';
    });
  } else {
    moons.forEach(m => {
      m.innerHTML = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    });
  }
}

document.getElementById('themeBtn').addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  setTheme(current === 'dark' ? 'light' : 'dark');
});

document.getElementById('themeBtn2').addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  setTheme(current === 'dark' ? 'light' : 'dark');
});

// ========== 底部导航 ==========
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    showPage(btn.dataset.page);
  });
});

function showPage(page) {
  currentPage = page;
  
  // 更新导航高亮
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.page === page);
  });
  
  // 切换页面
  document.getElementById('main').style.display = page === 'launch' ? 'block' : 'none';
  document.getElementById('systemPage').style.display = page === 'system' ? 'block' : 'none';
  document.getElementById('keyboardPage').style.display = page === 'keyboard' ? 'block' : 'none';
  
  // 系统页面加载状态
  if (page === 'system') {
    updateSystemStatus();
    loadVolume();
  }
  
  // 滚动到顶部
  window.scrollTo(0, 0);
}

// ========== 系统状态 ==========
async function updateSystemStatus() {
  if (currentPage !== 'system' && currentPage !== 'launch') return;
  
  try {
    const data = await apiCall('/api/status');
    if (!data.success) return;
    
    const cpuEl = document.getElementById('cpuUsage');
    const memEl = document.getElementById('memUsage');
    if (cpuEl) {
      cpuEl.textContent = data.cpuUsage + '%';
      document.getElementById('cpuBar').style.width = data.cpuUsage + '%';
    }
    if (memEl) {
      memEl.textContent = data.memUsage + '%';
      document.getElementById('memBar').style.width = data.memUsage + '%';
    }
    
    const hostname = document.getElementById('sysHostname');
    const uptime = document.getElementById('sysUptime');
    const memDetail = document.getElementById('sysMemDetail');
    
    if (hostname) hostname.textContent = data.hostname || '--';
    if (uptime) uptime.textContent = formatUptime(data.uptime || 0);
    if (memDetail) memDetail.textContent = `${data.memUsed}GB / ${data.memTotal}GB`;
  } catch (e) {
    console.error('获取系统状态失败:', e);
  }
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}天 ${hours}小时 ${mins}分钟`;
  if (hours > 0) return `${hours}小时 ${mins}分钟`;
  return `${mins}分钟`;
}

// ========== 音量控制 ==========
async function loadVolume() {
  try {
    const data = await apiCall('/api/volume');
    if (data && data.level >= 0) {
      updateVolumeDisplay(data.level);
    }
  } catch (e) {}
}

function updateVolumeDisplay(level) {
  const fill = document.getElementById('volumeFill');
  const text = document.getElementById('volumeText');
  if (fill) fill.style.width = level + '%';
  if (text) text.textContent = level + '%';
}

document.querySelectorAll('.vol-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    const action = btn.dataset.action;
    try {
      await apiCall(`/api/volume/${action}`, { method: 'POST' });
      showToast(action === 'up' ? '音量+' : action === 'down' ? '音量-' : '已静音', 'info');
      setTimeout(loadVolume, 300);
    } catch (e) {
      showToast('操作失败', 'error');
    }
  });
});

document.querySelectorAll('.quick-btn').forEach(btn => {
  if (btn.dataset.action === 'mute') {
    btn.addEventListener('click', async () => {
      try {
        await apiCall('/api/volume/mute', { method: 'POST' });
        showToast('已静音', 'info');
        setTimeout(loadVolume, 300);
      } catch (e) {}
    });
  } else if (btn.dataset.vol !== undefined) {
    btn.addEventListener('click', async () => {
      const vol = btn.dataset.vol;
      try {
        const result = await apiCall(`/api/volume/set/${vol}`, { method: 'POST' });
        if (result.success && result.level !== undefined) {
          updateVolumeDisplay(result.level);
        }
        showToast(`音量: ${vol}%`, 'info');
      } catch (e) {
        showToast('设置失败', 'error');
      }
    });
  }
});

// 音量条点击
const volumeBar = document.getElementById('volumeBar');
if (volumeBar) {
  volumeBar.addEventListener('click', async (e) => {
    const rect = volumeBar.getBoundingClientRect();
    const pct = Math.round((e.clientX - rect.left) / rect.width * 100);
    try {
      const result = await apiCall(`/api/volume/set/${pct}`, { method: 'POST' });
      if (result.success && result.level !== undefined) {
        updateVolumeDisplay(result.level);
      }
    } catch (e) {}
  });
}

// ========== 媒体控制 ==========
document.querySelectorAll('.media-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    const action = btn.dataset.action;
    try {
      await apiCall(`/api/media/${action}`, { method: 'POST' });
      const labels = { play_pause: '播放/暂停', next: '下一曲', prev: '上一曲', stop: '停止' };
      showToast(labels[action] || action, 'info');
    } catch (e) {
      showToast('操作失败', 'error');
    }
  });
});

// ========== 电源控制 ==========
document.querySelectorAll('.power-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    const action = btn.dataset.action;
    const labels = { shutdown: '关机', restart: '重启', sleep: '休眠', lock: '锁定', logout: '注销' };
    
    if (action === 'shutdown' || action === 'restart') {
      if (!confirm(`确认${labels[action]}？`)) return;
      document.getElementById('powerCancel').style.display = 'flex';
    }
    
    try {
      await apiCall(`/api/power/${action}`, { method: 'POST' });
      showToast(labels[action] + '指令已发送', 'success');
    } catch (e) {
      showToast('操作失败', 'error');
    }
  });
});

document.getElementById('powerCancel').addEventListener('click', async () => {
  try {
    await apiCall('/api/power/cancel', { method: 'POST' });
    showToast('已取消关机/重启', 'success');
    document.getElementById('powerCancel').style.display = 'none';
  } catch (e) {
    showToast('取消失败', 'error');
  }
});

// ========== 系统工具 ==========
document.querySelectorAll('.tool-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    const tool = btn.dataset.tool;
    
    switch (tool) {
      case 'cleanRecycle':
        if (!confirm('确认清空回收站？')) return;
        showLoading('正在清空...');
        try {
          const result = await apiCall('/api/clean/recycle', { method: 'POST' });
          hideLoading();
          showToast(result.success ? '回收站已清空' : '清空失败', result.success ? 'success' : 'error');
        } catch (e) {
          hideLoading();
          showToast('操作失败', 'error');
        }
        break;
        
      case 'cleanTemp':
        if (!confirm('确认清理临时文件？')) return;
        showLoading('正在清理...');
        try {
          const result = await apiCall('/api/clean/temp', { method: 'POST' });
          hideLoading();
          showToast(result.success ? `已清理 ${result.cleaned || 0} 个文件` : '清理失败', result.success ? 'success' : 'error');
        } catch (e) {
          hideLoading();
          showToast('操作失败', 'error');
        }
        break;
        
      case 'screenshot':
        showLoading('正在截图...');
        try {
          const result = await apiCall('/api/screenshot', { method: 'POST' });
          hideLoading();
          if (result.success && result.image) {
            document.getElementById('screenshotImg').src = result.image;
            document.getElementById('screenshotDownload').href = result.image;
            document.getElementById('screenshotModal').style.display = 'flex';
          } else {
            showToast('截图失败', 'error');
          }
        } catch (e) {
          hideLoading();
          showToast('截图失败', 'error');
        }
        break;
        
      case 'clipboard':
        showPage('keyboard');
        break;
        
      case 'taskmgr':
      case 'explorer':
      case 'settings':
      case 'cmd':
        try {
          const sysAppMap = { taskmgr: 'taskmgr', explorer: 'explorer', settings: 'settings', cmd: 'cmd' };
          await apiCall(`/api/sysapp/${sysAppMap[tool]}`, { method: 'POST' });
          showToast('已打开', 'success');
        } catch (e) {
          showToast('打开失败', 'error');
        }
        break;
    }
  });
});

// ========== 虚拟键盘 ==========
document.getElementById('sendTextBtn').addEventListener('click', async () => {
  const text = document.getElementById('keyboardInput').value;
  if (!text) {
    showToast('请输入文本', 'info');
    return;
  }
  
  showLoading('正在发送...');
  try {
    const result = await apiCall('/api/keys/send', {
      method: 'POST',
      body: JSON.stringify({ text })
    });
    hideLoading();
    showToast(result.success ? '已发送到电脑' : '发送失败', result.success ? 'success' : 'error');
  } catch (e) {
    hideLoading();
    showToast('发送失败', 'error');
  }
});

document.getElementById('clipGetBtn').addEventListener('click', async () => {
  try {
    const result = await apiCall('/api/clipboard');
    if (result.success) {
      const display = document.getElementById('clipboardResult');
      display.style.display = 'block';
      display.textContent = result.text || '(剪贴板为空)';
    } else {
      showToast('获取失败', 'error');
    }
  } catch (e) {
    showToast('获取失败', 'error');
  }
});

document.getElementById('clipSendBtn').addEventListener('click', async () => {
  const text = document.getElementById('keyboardInput').value;
  if (!text) {
    showToast('请先输入文本', 'info');
    return;
  }
  
  try {
    const result = await apiCall('/api/clipboard', {
      method: 'POST',
      body: JSON.stringify({ text })
    });
    showToast(result.success ? '已复制到剪贴板' : '失败', result.success ? 'success' : 'error');
  } catch (e) {
    showToast('操作失败', 'error');
  }
});

document.querySelectorAll('.shortcut-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    const key = btn.dataset.key;
    try {
      await apiCall(`/api/keys/special/${key}`, { method: 'POST' });
      showToast('已发送: ' + btn.textContent, 'info');
    } catch (e) {
      showToast('发送失败', 'error');
    }
  });
});

// ========== 辅助函数 ==========
function showToast(msg, type = 'info') {
  const toast = document.getElementById('toast');
  const iconEl = document.getElementById('toastIcon');
  const msgEl = document.getElementById('toastMsg');
  
  toast.className = 'toast ' + type;
  const icons = { success: '✓', error: '✗', info: 'ℹ' };
  iconEl.textContent = icons[type] || '';
  msgEl.textContent = msg;
  toast.style.display = 'block';
  
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.style.display = 'none';
  }, 2500);
}

function showLoading(text = '处理中...') {
  document.getElementById('loadingText').textContent = text;
  document.getElementById('loadingOverlay').style.display = 'flex';
}

function hideLoading() {
  document.getElementById('loadingOverlay').style.display = 'none';
}

function closeModal(id) {
  document.getElementById(id).style.display = 'none';
}

// 启动
init();

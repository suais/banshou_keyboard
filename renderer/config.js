// ========== 扳手键盘 配置面板 ==========

let appConfig = null;
let serverStatus = null;
let editingItemId = null;
let editingCategoryId = null;

// ========== 初始化 ==========
async function init() {
  try {
    appConfig = await window.banshouAPI.getConfig();
    serverStatus = await window.banshouAPI.getServerStatus();
    
    renderItems();
    renderCategoryFilter();
    renderCategories();
    renderServerSettings();
    updateServerStatusMini();
    
    // 导航
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => switchPage(btn.dataset.page));
    });

    // 启动项操作
    document.getElementById('addItemBtn').addEventListener('click', () => openItemModal());
    document.getElementById('saveItemBtn').addEventListener('click', saveItem);
    document.getElementById('browsePathBtn').addEventListener('click', browsePath);
    document.getElementById('extractIconBtn').addEventListener('click', extractIcon);
    document.getElementById('uploadIconBtn').addEventListener('click', uploadIcon);
    document.getElementById('clearIconBtn').addEventListener('click', clearIcon);
    document.getElementById('fetchFaviconBtn').addEventListener('click', fetchFavicon);

    // 类型切换
    document.querySelectorAll('input[name="itemType"]').forEach(radio => {
      radio.addEventListener('change', onTypeChange);
    });

    // 过滤
    document.getElementById('filterType').addEventListener('change', renderItems);
    document.getElementById('filterCategory').addEventListener('change', renderItems);
    document.getElementById('searchItems').addEventListener('input', renderItems);

    // 分类
    document.getElementById('addCategoryBtn').addEventListener('click', () => openCategoryModal());
    document.getElementById('saveCategoryBtn').addEventListener('click', saveCategory);

    // 设置
    document.getElementById('saveSettingsBtn').addEventListener('click', saveSettings);
    document.getElementById('restartServerBtn').addEventListener('click', restartServer);

    // 状态
    document.getElementById('refreshStatusBtn').addEventListener('click', loadSystemStatus);

    // 定期更新状态
    setInterval(updateServerStatusMini, 5000);
    
    // 加载系统状态
    loadSystemStatus();
  } catch (e) {
    console.error('初始化失败:', e);
    showToast('初始化失败: ' + e.message);
  }
}

// ========== 页面切换 ==========
function switchPage(page) {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.page === page);
  });
  document.querySelectorAll('.page').forEach(p => {
    p.classList.toggle('active', p.id === 'page-' + page);
  });
  
  if (page === 'status') {
    loadSystemStatus();
  } else if (page === 'server') {
    renderServerSettings();
  }
}

// ========== 启动项渲染 ==========
function renderItems() {
  const tbody = document.getElementById('itemsTableBody');
  const empty = document.getElementById('itemsEmpty');
  
  let items = [...(appConfig.items || [])];
  
  // 过滤
  const filterType = document.getElementById('filterType').value;
  const filterCat = document.getElementById('filterCategory').value;
  const search = document.getElementById('searchItems').value.toLowerCase();
  
  if (filterType !== 'all') {
    items = items.filter(i => i.type === filterType);
  }
  if (filterCat !== 'all') {
    items = items.filter(i => (i.category || '常用') === filterCat);
  }
  if (search) {
    items = items.filter(i => 
      (i.name || '').toLowerCase().includes(search) ||
      (i.path || '').toLowerCase().includes(search) ||
      (i.url || '').toLowerCase().includes(search)
    );
  }
  
  if (items.length === 0) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  
  empty.style.display = 'none';
  
  const typeLabels = {
    app: '应用程序',
    website: '网站',
    folder: '文件夹',
    command: '命令',
    systemapp: '系统应用'
  };
  
  tbody.innerHTML = items.map(item => {
    const iconHtml = item.icon
      ? `<img src="${item.icon}" onerror="this.parentElement.innerHTML='<span class=\\'fallback\\'>${getInitials(item.name)}</span>'">`
      : `<span class="fallback">${getInitials(item.name)}</span>`;
    
    const pathDisplay = item.type === 'website' 
      ? (item.url || '') 
      : item.type === 'systemapp'
      ? (item.path || '')
      : (item.path || '');
    
    return `
      <tr>
        <td><div class="item-icon-cell">${iconHtml}</div></td>
        <td>${escapeHtml(item.name)}</td>
        <td><span class="type-badge ${item.type}">${typeLabels[item.type] || item.type}</span></td>
        <td><div class="item-path" title="${escapeHtml(pathDisplay)}">${escapeHtml(pathDisplay)}</div></td>
        <td>${escapeHtml(item.category || '常用')}</td>
        <td>
          <div class="item-actions">
            <button class="action-btn" onclick="testItem('${item.id}')" title="测试">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="5 3 19 12 5 21 5 3"/>
              </svg>
            </button>
            <button class="action-btn" onclick="editItem('${item.id}')" title="编辑">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button class="action-btn delete" onclick="deleteItem('${item.id}')" title="删除">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderCategoryFilter() {
  const select = document.getElementById('filterCategory');
  select.innerHTML = '<option value="all">全部</option>' +
    (appConfig.categories || []).map(c => `<option value="${c}">${c}</option>`).join('');
}

// ========== 添加/编辑启动项 ==========
function openItemModal(item = null) {
  editingItemId = item ? item.id : null;
  document.getElementById('itemModalTitle').textContent = item ? '编辑启动项' : '添加启动项';
  
  // 填充分类
  const catSelect = document.getElementById('itemCategory');
  catSelect.innerHTML = (appConfig.categories || ['常用']).map(c => 
    `<option value="${c}">${c}</option>`
  ).join('');
  
  if (item) {
    document.querySelector(`input[name="itemType"][value="${item.type}"]`).checked = true;
    document.getElementById('itemName').value = item.name || '';
    document.getElementById('itemPath').value = item.path || '';
    document.getElementById('itemUrl').value = item.url || '';
    document.getElementById('itemArgs').value = item.args || '';
    document.getElementById('itemSysApp').value = item.path || 'taskmgr';
    if (item.category) catSelect.value = item.category;
    
    if (item.icon) {
      document.getElementById('iconPreview').innerHTML = `<img src="${item.icon}">`;
    } else {
      document.getElementById('iconPreview').innerHTML = '<span class="icon-placeholder">无图标</span>';
    }
  } else {
    // 重置
    document.querySelector('input[name="itemType"][value="app"]').checked = true;
    document.getElementById('itemName').value = '';
    document.getElementById('itemPath').value = '';
    document.getElementById('itemUrl').value = '';
    document.getElementById('itemArgs').value = '';
    document.getElementById('iconPreview').innerHTML = '<span class="icon-placeholder">无图标</span>';
  }
  
  onTypeChange();
  document.getElementById('itemModal').style.display = 'flex';
}

function onTypeChange() {
  const type = document.querySelector('input[name="itemType"]:checked').value;
  
  document.getElementById('pathGroup').style.display = (type === 'app' || type === 'folder' || type === 'command') ? '' : 'none';
  document.getElementById('urlGroup').style.display = type === 'website' ? '' : 'none';
  document.getElementById('argsGroup').style.display = type === 'app' ? '' : 'none';
  document.getElementById('sysAppGroup').style.display = type === 'systemapp' ? '' : 'none';
  document.getElementById('extractIconBtn').style.display = type === 'app' ? '' : 'none';
  document.getElementById('fetchFaviconBtn').style.display = type === 'website' ? '' : 'none';
  
  // 更新路径标签
  const pathLabel = document.getElementById('pathLabel');
  if (type === 'app') pathLabel.innerHTML = '应用路径 <span class="required">*</span>';
  else if (type === 'folder') pathLabel.innerHTML = '文件夹路径 <span class="required">*</span>';
  else if (type === 'command') pathLabel.innerHTML = '命令 <span class="required">*</span>';
  
  // 系统应用选择时自动填充路径
  if (type === 'systemapp') {
    document.getElementById('itemPath').value = document.getElementById('itemSysApp').value;
  }
}

document.getElementById('itemSysApp').addEventListener('change', (e) => {
  document.getElementById('itemPath').value = e.target.value;
  // 自动填充名称
  if (!document.getElementById('itemName').value) {
    const selected = e.target.options[e.target.selectedIndex].text;
    document.getElementById('itemName').value = selected;
  }
});

async function saveItem() {
  const type = document.querySelector('input[name="itemType"]:checked').value;
  const name = document.getElementById('itemName').value.trim();
  const path = document.getElementById('itemPath').value.trim();
  const url = document.getElementById('itemUrl').value.trim();
  const args = document.getElementById('itemArgs').value.trim();
  const category = document.getElementById('itemCategory').value;
  const sysApp = document.getElementById('itemSysApp').value;
  
  if (!name) {
    showToast('请输入名称');
    return;
  }
  
  if ((type === 'app' || type === 'folder' || type === 'command') && !path) {
    showToast('请输入路径');
    return;
  }
  if (type === 'website' && !url) {
    showToast('请输入网站地址');
    return;
  }
  
  const iconEl = document.querySelector('#iconPreview img');
  const icon = iconEl ? iconEl.src : '';
  
  const item = {
    id: editingItemId || ('item_' + Date.now()),
    type,
    name,
    path: type === 'systemapp' ? sysApp : path,
    url: type === 'website' ? url : '',
    args: type === 'app' ? args : '',
    icon,
    category
  };
  
  if (editingItemId) {
    const idx = appConfig.items.findIndex(i => i.id === editingItemId);
    if (idx >= 0) {
      appConfig.items[idx] = { ...appConfig.items[idx], ...item };
    }
  } else {
    appConfig.items.push(item);
  }
  
  await window.banshouAPI.saveConfig(appConfig);
  closeItemModal();
  renderItems();
  showToast(editingItemId ? '已更新' : '已添加');
}

function closeItemModal() {
  document.getElementById('itemModal').style.display = 'none';
}

function editItem(id) {
  const item = appConfig.items.find(i => i.id === id);
  if (item) openItemModal(item);
}

async function deleteItem(id) {
  if (!confirm('确认删除此启动项？')) return;
  appConfig.items = appConfig.items.filter(i => i.id !== id);
  await window.banshouAPI.saveConfig(appConfig);
  renderItems();
  showToast('已删除');
}

async function testItem(id) {
  const item = appConfig.items.find(i => i.id === id);
  if (!item) return;
  
  showToast('正在测试启动...');
  try {
    const response = await fetch(`http://localhost:${appConfig.settings?.serverPort || 8848}/api/launch/${id}`, {
      method: 'POST'
    });
    const result = await response.json();
    showToast(result.success ? '启动成功' : '启动失败: ' + (result.error || ''), result.success ? 'success' : 'error');
  } catch (e) {
    showToast('测试失败: ' + e.message, 'error');
  }
}

// ========== 文件选择 ==========
async function browsePath() {
  const result = await window.banshouAPI.selectFile();
  if (!result) return;

  // 浏览器模式下拿不到完整路径，只给文件名作为提示
  if (typeof result === 'object' && result.name) {
    if (result.warning) {
      showToast(result.warning, 'warning');
    }
    // 自动提取名称
    if (!document.getElementById('itemName').value) {
      const name = result.name.replace(/\.[^.]+$/, '');
      document.getElementById('itemName').value = name;
    }
    // 聚焦到路径框让用户输入完整路径
    document.getElementById('itemPath').focus();
    return;
  }

  // Electron 模式下拿到了完整路径（字符串）
  document.getElementById('itemPath').value = result;
  if (!document.getElementById('itemName').value) {
    const name = result.split('\\').pop().split('/').pop().replace(/\.[^.]+$/, '');
    document.getElementById('itemName').value = name;
  }
  extractIcon();
}

async function extractIcon() {
  const exePath = document.getElementById('itemPath').value.trim();
  if (!exePath) {
    showToast('请先选择应用路径');
    return;
  }
  
  showToast('正在提取图标...');
  try {
    const icon = await window.banshouAPI.extractExeIcon(exePath);
    if (icon) {
      document.getElementById('iconPreview').innerHTML = `<img src="${icon}">`;
      showToast('图标提取成功');
    } else {
      showToast('未找到图标');
    }
  } catch (e) {
    showToast('提取失败: ' + e.message);
  }
}

async function uploadIcon() {
  const icon = await window.banshouAPI.selectImage();
  if (icon) {
    document.getElementById('iconPreview').innerHTML = `<img src="${icon}">`;
    showToast('图标已上传');
  }
}

function clearIcon() {
  document.getElementById('iconPreview').innerHTML = '<span class="icon-placeholder">无图标</span>';
}

async function fetchFavicon() {
  let url = document.getElementById('itemUrl').value.trim();
  if (!url) {
    showToast('请先输入网站地址');
    return;
  }
  
  if (!url.match(/^https?:\/\//)) {
    url = 'https://' + url;
  }
  
  try {
    const domain = new URL(url).hostname;
    const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;
    document.getElementById('iconPreview').innerHTML = `<img src="${faviconUrl}" onerror="this.parentElement.innerHTML='<span class=\\'icon-placeholder\\'>获取失败</span>'">`;
    showToast('网站图标已获取');
  } catch (e) {
    showToast('获取失败: ' + e.message);
  }
}

// ========== 分类管理 ==========
function renderCategories() {
  const list = document.getElementById('categoriesList');
  const categories = appConfig.categories || [];
  
  list.innerHTML = categories.map(cat => {
    const count = (appConfig.items || []).filter(i => (i.category || '常用') === cat).length;
    return `
      <div class="category-item">
        <div class="cat-info">
          <div class="cat-icon">${cat[0]}</div>
          <div>
            <div class="cat-name">${escapeHtml(cat)}</div>
            <div class="cat-count">${count} 个启动项</div>
          </div>
        </div>
        <div class="item-actions">
          <button class="action-btn" onclick="editCategory('${escapeHtml(cat)}')" title="重命名">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>
          <button class="action-btn delete" onclick="deleteCategory('${escapeHtml(cat)}')" title="删除">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
            </svg>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function openCategoryModal(catName = null) {
  editingCategoryId = catName;
  document.getElementById('categoryModalTitle').textContent = catName ? '重命名分类' : '添加分类';
  document.getElementById('categoryName').value = catName || '';
  document.getElementById('categoryModal').style.display = 'flex';
  setTimeout(() => document.getElementById('categoryName').focus(), 100);
}

function closeCategoryModal() {
  document.getElementById('categoryModal').style.display = 'none';
}

async function saveCategory() {
  const name = document.getElementById('categoryName').value.trim();
  if (!name) {
    showToast('请输入分类名称');
    return;
  }
  
  if (editingCategoryId) {
    // 重命名
    const idx = appConfig.categories.indexOf(editingCategoryId);
    if (idx >= 0) {
      appConfig.categories[idx] = name;
    }
    // 更新启动项中的分类
    (appConfig.items || []).forEach(item => {
      if (item.category === editingCategoryId) {
        item.category = name;
      }
    });
  } else {
    // 新增
    if (!appConfig.categories.includes(name)) {
      appConfig.categories.push(name);
    } else {
      showToast('分类已存在');
      return;
    }
  }
  
  await window.banshouAPI.saveConfig(appConfig);
  closeCategoryModal();
  renderCategories();
  renderCategoryFilter();
  showToast('已保存');
}

async function editCategory(catName) {
  openCategoryModal(catName);
}

async function deleteCategory(catName) {
  const count = (appConfig.items || []).filter(i => i.category === catName).length;
  if (count > 0) {
    if (!confirm(`分类"${catName}"下有 ${count} 个启动项，删除后这些启动项将归为"常用"，确认删除？`)) return;
    (appConfig.items || []).forEach(item => {
      if (item.category === catName) {
        item.category = '常用';
      }
    });
  } else {
    if (!confirm(`确认删除分类"${catName}"？`)) return;
  }
  
  appConfig.categories = appConfig.categories.filter(c => c !== catName);
  await window.banshouAPI.saveConfig(appConfig);
  renderCategories();
  renderCategoryFilter();
  renderItems();
  showToast('已删除');
}

// ========== 服务器设置 ==========
function renderServerSettings() {
  const port = appConfig.settings?.serverPort || 8848;
  document.getElementById('serverPort').value = port;
  document.getElementById('autoStart').checked = appConfig.settings?.autoStart || false;
  
  // 地址列表
  const addrList = document.getElementById('addressList');
  if (serverStatus && serverStatus.running && serverStatus.ips) {
    addrList.innerHTML = serverStatus.ips.map(ip => {
      const url = `http://${ip}:${serverStatus.port}`;
      return `
        <div class="address-item">
          <span class="addr-text">${url}</span>
          <button class="copy-btn" onclick="copyText('${url}')">复制</button>
          <button class="copy-btn" onclick="window.open('${url}','_blank')">打开</button>
        </div>
      `;
    }).join('');
  } else {
    addrList.innerHTML = '<div class="address-item"><span class="addr-text">服务器未运行</span></div>';
  }
  
  // QR 码
  const qrContainer = document.getElementById('qrCode');
  if (serverStatus && serverStatus.running && serverStatus.url) {
    qrContainer.innerHTML = `<img src="http://localhost:${serverStatus.port}/api/qrcode?text=${encodeURIComponent(serverStatus.url)}" alt="QR Code">`;
  } else {
    qrContainer.innerHTML = '<span class="icon-placeholder">服务器未运行</span>';
  }
}

async function saveSettings() {
  const port = parseInt(document.getElementById('serverPort').value);
  const autoStart = document.getElementById('autoStart').checked;
  
  if (port < 1024 || port > 65535) {
    showToast('端口范围: 1024-65535');
    return;
  }
  
  appConfig.settings = {
    ...appConfig.settings,
    serverPort: port,
    autoStart
  };
  
  await window.banshouAPI.saveConfig(appConfig);
  
  // 处理开机自启
  await window.banshouAPI.setAutoStart(autoStart);
  
  showToast('设置已保存');
}

async function restartServer() {
  showToast('正在重启服务器...');
  try {
    const port = parseInt(document.getElementById('serverPort').value);
    appConfig.settings.serverPort = port;
    serverStatus = await window.banshouAPI.restartServer(appConfig);
    renderServerSettings();
    updateServerStatusMini();
    showToast('服务器已重启');
  } catch (e) {
    showToast('重启失败: ' + e.message);
  }
}

// ========== 服务器状态 ==========
async function updateServerStatusMini() {
  try {
    serverStatus = await window.banshouAPI.getServerStatus();
    const indicator = document.querySelector('.status-indicator');
    const text = document.querySelector('.status-text');
    
    if (serverStatus.running) {
      indicator.classList.remove('offline');
      text.textContent = `运行中 :${serverStatus.port}`;
    } else {
      indicator.classList.add('offline');
      text.textContent = '未运行';
    }
  } catch (e) {}
}

// ========== 系统状态 ==========
async function loadSystemStatus() {
  const grid = document.getElementById('statusGrid');
  grid.innerHTML = '<div class="status-card"><div class="card-label">加载中...</div></div>';
  
  try {
    const port = appConfig.settings?.serverPort || 8848;
    const response = await fetch(`http://localhost:${port}/api/status`);
    const data = await response.json();
    
    if (!data.success) {
      grid.innerHTML = '<div class="status-card"><div class="card-label">获取失败</div></div>';
      return;
    }
    
    grid.innerHTML = `
      <div class="status-card">
        <div class="card-label">CPU 使用率</div>
        <div class="card-value">${data.cpuUsage}%</div>
        <div class="card-bar"><div class="card-bar-fill" style="width:${data.cpuUsage}%"></div></div>
      </div>
      <div class="status-card">
        <div class="card-label">内存使用率</div>
        <div class="card-value">${data.memUsage}%</div>
        <div class="card-bar"><div class="card-bar-fill" style="width:${data.memUsage}%"></div></div>
      </div>
      <div class="status-card">
        <div class="card-label">CPU 核心</div>
        <div class="card-value">${data.cpuCount}</div>
      </div>
      <div class="status-card">
        <div class="card-label">内存使用</div>
        <div class="card-value">${data.memUsed}<span style="font-size:14px;color:#9ca3af"> / ${data.memTotal} GB</span></div>
      </div>
      <div class="status-card">
        <div class="card-label">主机名</div>
        <div class="card-value" style="font-size:18px">${data.hostname}</div>
      </div>
      <div class="status-card">
        <div class="card-label">运行时间</div>
        <div class="card-value" style="font-size:18px">${formatUptime(data.uptime)}</div>
      </div>
      <div class="status-card">
        <div class="card-label">CPU 型号</div>
        <div class="card-value" style="font-size:14px;line-height:1.4">${data.cpuModel}</div>
      </div>
      <div class="status-card">
        <div class="card-label">操作系统</div>
        <div class="card-value" style="font-size:16px">${data.platform}</div>
      </div>
    `;
  } catch (e) {
    grid.innerHTML = '<div class="status-card"><div class="card-label">获取失败: ' + e.message + '</div></div>';
  }
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}天 ${hours}时 ${mins}分`;
  if (hours > 0) return `${hours}时 ${mins}分`;
  return `${mins}分`;
}

// ========== 辅助 ==========
function getInitials(name) {
  if (!name) return '?';
  if (/[\u4e00-\u9fa5]/.test(name)) return name[0];
  return name.substring(0, 2).toUpperCase();
}

function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function copyText(text) {
  navigator.clipboard.writeText(text).then(() => {
    showToast('已复制');
  });
}

function showToast(msg, type = '') {
  const toast = document.getElementById('toast');
  document.getElementById('toastMsg').textContent = msg;
  toast.style.display = 'block';
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.style.display = 'none';
  }, 2500);
}

// 暴露给 HTML
window.openItemModal = openItemModal;
window.closeItemModal = closeItemModal;
window.editItem = editItem;
window.deleteItem = deleteItem;
window.testItem = testItem;
window.openCategoryModal = openCategoryModal;
window.closeCategoryModal = closeCategoryModal;
window.editCategory = editCategory;
window.deleteCategory = deleteCategory;
window.copyText = copyText;

// 启动
init();

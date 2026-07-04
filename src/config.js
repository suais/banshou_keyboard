const fs = require('fs');
const path = require('path');

// Try electron first, fall back to project directory for standalone mode
let CONFIG_DIR;
try {
  const { app } = require('electron');
  CONFIG_DIR = path.join(app.getPath('userData'), 'banshou-keyboard');
} catch (e) {
  CONFIG_DIR = path.join(__dirname, '..', 'data');
}
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');

const DEFAULT_CONFIG = {
  items: [],
  categories: ['常用', '开发', '浏览', '娱乐', '系统'],
  settings: {
    serverPort: 8848,
    autoStart: false,
    requirePin: false,
    pin: ''
  }
};

function ensureConfigDir() {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
}

function loadConfig() {
  ensureConfigDir();
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const data = fs.readFileSync(CONFIG_FILE, 'utf-8');
      const config = JSON.parse(data);
      // 合并默认值，防止字段缺失
      return {
        items: config.items || [],
        categories: config.categories || DEFAULT_CONFIG.categories,
        settings: { ...DEFAULT_CONFIG.settings, ...(config.settings || {}) }
      };
    }
  } catch (e) {
    console.error('加载配置失败:', e);
  }
  return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
}

function saveConfig(config) {
  ensureConfigDir();
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error('保存配置失败:', e);
    return false;
  }
}

function addItem(item) {
  const config = loadConfig();
  const crypto = require('crypto');
  item.id = item.id || crypto.randomUUID();
  item.sortOrder = config.items.length;
  config.items.push(item);
  saveConfig(config);
  return item;
}

function updateItem(id, updates) {
  const config = loadConfig();
  const idx = config.items.findIndex(i => i.id === id);
  if (idx >= 0) {
    config.items[idx] = { ...config.items[idx], ...updates };
    saveConfig(config);
    return config.items[idx];
  }
  return null;
}

function deleteItem(id) {
  const config = loadConfig();
  config.items = config.items.filter(i => i.id !== id);
  saveConfig(config);
}

function getConfigPath() {
  return CONFIG_FILE;
}

module.exports = {
  loadConfig,
  saveConfig,
  addItem,
  updateItem,
  deleteItem,
  getConfigPath,
  CONFIG_DIR
};

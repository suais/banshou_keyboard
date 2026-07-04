/**
 * 配置面板 API 桥接
 * 通过 HTTP 与服务器通信，替代 Electron IPC（独立运行模式）
 */

const API = (() => {
  const PORT = location.port || '8848';
  const BASE = `http://localhost:${PORT}`;

  async function apiGet(path) {
    const res = await fetch(BASE + path);
    return res.json();
  }

  async function apiPost(path, body) {
    const res = await fetch(BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    });
    return res.json();
  }

  return {
    // 配置管理
    getConfig: () => apiGet('/api/config'),
    saveConfig: (config) => apiPost('/api/config', config),

    // 服务器状态 (包装成 config.js 期望的格式)
    getServerStatus: async () => {
      try {
        const info = await apiGet('/api/info');
        return {
          running: info.success,
          port: info.port,
          ips: info.ips,
          url: info.ips && info.ips.length > 0
            ? `http://${info.ips[0]}:${info.port}`
            : `http://localhost:${info.port}`,
          itemCount: info.itemCount,
          categories: info.categories
        };
      } catch (e) {
        return { running: false, port: PORT, ips: [], url: null };
      }
    },

    // 重启服务器
    restartServer: (config) => apiPost('/api/config', config),

    // 文件选择 - 浏览器安全限制，无法获取完整路径，仅返回文件名
    selectFile: () => {
      return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.exe,.lnk,.bat,.cmd,.ps1';
        input.onchange = (e) => {
          const file = e.target.files[0];
          if (!file) return resolve(null);
          // 浏览器安全策略下只能拿到文件名，需要用户手动输入完整路径
          resolve({ name: file.name, warning: '请手动输入完整文件路径' });
        };
        input.click();
      });
    },

    // 图标提取
    extractExeIcon: async (exePath) => {
      try {
        const res = await apiPost('/api/extract-icon', { path: exePath });
        return res.icon || null;
      } catch (e) {
        console.error('提取图标失败:', e);
        return null;
      }
    },

    // 图片选择
    selectImage: () => {
      return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = (e) => {
          const file = e.target.files[0];
          if (!file) return resolve(null);
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.readAsDataURL(file);
        };
        input.click();
      });
    },

    // 外部链接
    openExternal: (url) => window.open(url, '_blank'),

    // 开机自启 (独立模式不支持，给出提示)
    setAutoStart: async (enabled) => {
      return { success: false, message: enabled ? '请将 start.js 快捷方式放入启动文件夹以开机自启' : '' };
    }
  };
})();

// 挂载到全局 - config.js 依赖 window.banshouAPI
window.banshouAPI = API;

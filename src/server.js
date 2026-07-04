const express = require('express');
const cors = require('cors');
const http = require('http');
const os = require('os');
const path = require('path');
const { loadConfig, saveConfig, addItem, updateItem, deleteItem } = require('./config');
const sys = require('./system');

let serverInstance = null;
let serverStatus = { running: false, port: null, url: null };
let mainWindowRef = null;

function getLocalIPs() {
  const interfaces = os.networkInterfaces();
  const ips = [];
  for (const name in interfaces) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push(iface.address);
      }
    }
  }
  return ips;
}

function getServerStatus() {
  return serverStatus;
}

function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // 静态文件 - Web 界面 (根路径提供 web 相关文件)
  app.use(express.static(path.join(__dirname, '..', 'renderer')));
  app.use('/assets', express.static(path.join(__dirname, '..', 'assets')));

  // 根路径返回 Web 界面
  app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'renderer', 'web.html'));
  });

  // ========== API 路由 ==========

  // 获取所有启动项
  app.get('/api/items', (req, res) => {
    const config = loadConfig();
    res.json({
      success: true,
      items: config.items,
      categories: config.categories
    });
  });

  // 获取服务器信息
  app.get('/api/info', (req, res) => {
    const config = loadConfig();
    const ips = getLocalIPs();
    const primaryIp = ips.length > 0 ? ips[0] : 'localhost';
    res.json({
      success: true,
      running: true,
      serverName: os.hostname(),
      ips: ips,
      url: `http://${primaryIp}:${serverStatus.port}`,
      port: serverStatus.port,
      itemCount: config.items.length,
      categories: config.categories
    });
  });

  // 启动应用
  app.post('/api/launch/:id', async (req, res) => {
    try {
      const config = loadConfig();
      const item = config.items.find(i => i.id === req.params.id);
      if (!item) {
        return res.status(404).json({ success: false, error: '未找到启动项' });
      }

      if (item.type === 'app') {
        await sys.launchApp(item.path, item.args || '');
        res.json({ success: true, message: `已启动: ${item.name}` });
      } else if (item.type === 'website') {
        await sys.openWebsite(item.url);
        res.json({ success: true, message: `已打开: ${item.name}` });
      } else if (item.type === 'folder') {
        await sys.openFolder(item.path);
        res.json({ success: true, message: `已打开: ${item.name}` });
      } else if (item.type === 'command') {
        const result = await sys.runCustomCommand(item.path);
        res.json({ success: result.success, message: result.stdout || result.error });
      } else if (item.type === 'systemapp') {
        await sys.openSystemApp(item.path);
        res.json({ success: true, message: `已打开: ${item.name}` });
      } else {
        res.status(400).json({ success: false, error: '未知类型' });
      }
    } catch (e) {
      console.error('启动失败:', e);
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ========== 音量控制 ==========
  app.post('/api/volume/:action', async (req, res) => {
    try {
      const result = await sys.controlVolume(req.params.action);
      res.json(result);
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.post('/api/volume/set/:level', async (req, res) => {
    try {
      const result = await sys.setVolume(req.params.level);
      res.json(result);
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.get('/api/volume', async (req, res) => {
    try {
      const result = await sys.getVolume();
      res.json(result);
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ========== 电源操作 ==========
  app.post('/api/power/:action', async (req, res) => {
    try {
      const result = await sys.powerAction(req.params.action);
      res.json(result);
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ========== 清理 ==========
  app.post('/api/clean/recycle', async (req, res) => {
    try {
      const result = await sys.cleanRecycleBin();
      res.json(result);
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.post('/api/clean/temp', async (req, res) => {
    try {
      const result = await sys.cleanTemp();
      res.json(result);
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ========== 截图 ==========
  app.post('/api/screenshot', async (req, res) => {
    try {
      const result = await sys.takeScreenshot();
      res.json(result);
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ========== 剪贴板 ==========
  app.post('/api/clipboard', async (req, res) => {
    try {
      const result = await sys.setClipboard(req.body.text || '');
      res.json(result);
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.get('/api/clipboard', async (req, res) => {
    try {
      const result = await sys.getClipboard();
      res.json(result);
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ========== 媒体控制 ==========
  app.post('/api/media/:action', async (req, res) => {
    try {
      const result = await sys.mediaControl(req.params.action);
      res.json(result);
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ========== 虚拟键盘 ==========
  app.post('/api/keys/send', async (req, res) => {
    try {
      const result = await sys.sendKeys(req.body.text || '');
      res.json(result);
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  app.post('/api/keys/special/:key', async (req, res) => {
    try {
      const result = await sys.sendSpecialKey(req.params.key);
      res.json(result);
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ========== 系统状态 ==========
  app.get('/api/status', async (req, res) => {
    try {
      const result = await sys.getSystemStatus();
      res.json({ success: true, ...result });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ========== 系统应用快捷打开 ==========
  app.post('/api/sysapp/:name', async (req, res) => {
    try {
      const result = await sys.openSystemApp(req.params.name);
      res.json(result);
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ========== 配置管理 (完整读写) ==========
  app.get('/api/config', (req, res) => {
    const config = loadConfig();
    res.json({
      success: true,
      items: config.items,
      categories: config.categories,
      settings: config.settings
    });
  });

  app.post('/api/config', (req, res) => {
    try {
      saveConfig(req.body);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 服务器重启
  app.post('/api/restart', async (req, res) => {
    try {
      if (req.body && req.body.settings) {
        saveConfig(req.body);
      }
      await restartServer(req.body?.settings?.serverPort);
      res.json({ success: true, ...serverStatus });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 提取 EXE 图标 (服务端代理)
  app.post('/api/extract-icon', async (req, res) => {
    try {
      const { extractExeIcon } = require('./iconExtractor');
      const exePath = req.body.path;
      if (!exePath) {
        return res.status(400).json({ success: false, error: '缺少路径参数' });
      }
      const icon = await extractExeIcon(exePath);
      res.json({ success: true, icon });
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // ========== QR 码 ==========
  app.get('/api/qrcode', async (req, res) => {
    try {
      const QRCode = require('qrcode');
      const text = req.query.text || (serverStatus.url || 'http://localhost');
      const dataUrl = await QRCode.toDataURL(text, { width: 256, margin: 1 });
      const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
      const imgBuffer = Buffer.from(base64Data, 'base64');
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Content-Length': imgBuffer.length
      });
      res.end(imgBuffer);
    } catch (e) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // 错误处理
  app.use((err, req, res, next) => {
    console.error('服务器错误:', err);
    res.status(500).json({ success: false, error: err.message });
  });

  return app;
}

async function startServer(port = 8848, mainWindow = null) {
  mainWindowRef = mainWindow;

  if (serverInstance) {
    await stopServer();
  }

  const app = createApp();
  serverInstance = http.createServer(app);

  return new Promise((resolve, reject) => {
    serverInstance.listen(port, '0.0.0.0', () => {
      const ips = getLocalIPs();
      const primaryIP = ips[0] || '127.0.0.1';
      serverStatus = {
        running: true,
        port: port,
        url: `http://${primaryIP}:${port}`,
        ips: ips
      };
      console.log(`服务器已启动: http://${primaryIP}:${port}`);
      console.log(`所有地址: ${ips.map(ip => `http://${ip}:${port}`).join(', ')}`);
      resolve(serverStatus);
    });

    serverInstance.on('error', (err) => {
      console.error('服务器启动失败:', err);
      serverStatus = { running: false, port: null, url: null };
      reject(err);
    });
  });
}

async function stopServer() {
  return new Promise((resolve) => {
    if (serverInstance) {
      serverInstance.close(() => {
        serverInstance = null;
        serverStatus = { running: false, port: null, url: null };
        resolve();
      });
    } else {
      resolve();
    }
  });
}

async function restartServer(newPort) {
  const port = newPort || serverStatus.port || 8848;
  await stopServer();
  await startServer(port, mainWindowRef);
  return serverStatus;
}

module.exports = {
  startServer,
  stopServer,
  restartServer,
  getServerStatus,
  getLocalIPs
};

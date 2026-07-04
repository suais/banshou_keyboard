const { app, BrowserWindow, Tray, Menu, ipcMain, shell, nativeImage, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { startServer, getServerStatus, restartServer } = require('./src/server');
const { loadConfig, saveConfig } = require('./src/config');
const { extractExeIcon } = require('./src/iconExtractor');

let mainWindow = null;
let tray = null;
let isQuiting = false;

function createWindow() {
  const config = loadConfig();

  mainWindow = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 900,
    minHeight: 600,
    title: '扳手键盘 - 配置面板',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'src', 'preload.js')
    },
    show: false,
    autoHideMenuBar: true
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'config.html'));

  mainWindow.on('close', (event) => {
    if (!isQuiting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('ready-to-show', () => {
    if (process.argv.includes('--dev') || process.argv.includes('--show')) {
      mainWindow.show();
    }
  });
}

function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'tray-icon.png');
  let trayIcon = nativeImage.createEmpty();
  try {
    if (fs.existsSync(iconPath)) {
      trayIcon = nativeImage.createFromPath(iconPath);
    }
  } catch (e) {
    // 使用空图标
  }

  tray = new Tray(trayIcon);

  function buildTrayMenu() {
    const status = getServerStatus();
    return Menu.buildFromTemplate([
      {
        label: '显示配置面板',
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
          }
        }
      },
      {
        label: '服务器状态',
        submenu: [
          { label: status.running ? '✅ 运行中' : '❌ 未运行', enabled: false },
          { label: `端口: ${status.port || '未启动'}`, enabled: false },
          { label: `地址: ${status.url || '未启动'}`, enabled: false }
        ]
      },
      { type: 'separator' },
      {
        label: '重启应用',
        click: () => {
          app.relaunch();
          app.exit();
        }
      },
      {
        label: '退出',
        click: () => {
          isQuiting = true;
          app.quit();
        }
      }
    ]);
  }

  tray.setToolTip('扳手键盘 - 局域网远程启动器');
  tray.setContextMenu(buildTrayMenu());

  tray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });

  // 定期更新服务器状态菜单
  setInterval(() => {
    if (tray && !tray.isDestroyed()) {
      tray.setContextMenu(buildTrayMenu());
    }
  }, 5000);
}

// === IPC 处理器 ===

ipcMain.handle('get-config', () => {
  return loadConfig();
});

ipcMain.handle('save-config', (event, config) => {
  saveConfig(config);
  return { success: true };
});

ipcMain.handle('get-server-status', () => {
  return getServerStatus();
});

ipcMain.handle('restart-server', async (event, newConfig) => {
  saveConfig(newConfig);
  await restartServer();
  return getServerStatus();
});

ipcMain.handle('select-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: '应用程序', extensions: ['exe', 'bat', 'cmd', 'lnk'] },
      { name: '所有文件', extensions: ['*'] }
    ]
  });
  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

ipcMain.handle('select-image', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: '图片', extensions: ['png', 'jpg', 'jpeg', 'ico', 'bmp', 'svg'] },
      { name: '所有文件', extensions: ['*'] }
    ]
  });
  if (!result.canceled && result.filePaths.length > 0) {
    const filePath = result.filePaths[0];
    const buffer = fs.readFileSync(filePath);
    const ext = path.extname(filePath).slice(1).toLowerCase();
    const mime = ext === 'svg' ? 'image/svg+xml' : `image/${ext === 'jpg' ? 'jpeg' : ext}`;
    return `data:${mime};base64,${buffer.toString('base64')}`;
  }
  return null;
});

ipcMain.handle('extract-exe-icon', async (event, exePath) => {
  try {
    return await extractExeIcon(exePath);
  } catch (e) {
    console.error('提取图标失败:', e);
    return null;
  }
});

ipcMain.handle('open-external', (event, url) => {
  shell.openExternal(url);
});

ipcMain.handle('show-window', () => {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
  }
});

ipcMain.handle('set-auto-start', (event, enable) => {
  app.setLoginItemSettings({ openAtLogin: enable });
  return { success: true };
});

// === 应用启动 ===

app.whenReady().then(async () => {
  createWindow();
  createTray();

  // 启动 Express 服务器
  const config = loadConfig();
  try {
    await startServer(config.settings?.serverPort || 8848, mainWindow);
    console.log('服务器启动成功');
  } catch (e) {
    console.error('服务器启动失败:', e);
  }

  // 开发模式自动打开 DevTools 并显示窗口
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
    mainWindow.show();
  }
});

app.on('window-all-closed', (event) => {
  // 不退出应用，保持托盘运行
  event.preventDefault();
});

app.on('before-quit', () => {
  isQuiting = true;
});

app.on('activate', () => {
  if (mainWindow) {
    mainWindow.show();
  } else {
    createWindow();
  }
});

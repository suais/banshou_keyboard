/**
 * Electron Bridge - Custom module that provides Electron API via _linkedBinding
 * This bypasses the broken built-in 'electron' require for environments where
 * Electron's internal module loading fails.
 */

function loadBinding(name) {
  try {
    return process._linkedBinding(name);
  } catch (e) {
    return null;
  }
}

// Map of binding names to their API key names
const bindingMap = {
  electron_browser_app: 'app',
  electron_browser_ipc_main: 'ipcMain',
  electron_browser_browser_window: 'BrowserWindow',
  electron_browser_tray: 'Tray',
  electron_browser_menu: 'Menu',
  electron_browser_menu_item: 'MenuItem',
  electron_browser_dialog: 'dialog',
  electron_common_shell: 'shell',
  electron_common_native_image: 'nativeImage',
  electron_browser_screen: 'screen',
  electron_browser_global_shortcut: 'globalShortcut',
  electron_browser_power_monitor: 'powerMonitor',
  electron_common_native_theme: 'nativeTheme',
  electron_common_clipboard: 'clipboard',
  electron_browser_crash_reporter: 'crashReporter',
  electron_browser_content_tracing: 'contentTracing',
  electron_browser_web_contents: 'webContents',
  electron_browser_session: 'session',
  electron_browser_net: 'net',
  electron_browser_protocol: 'protocol',
  electron_browser_auto_updater: 'autoUpdater',
  electron_browser_in_app_purchase: 'inAppPurchase',
  electron_browser_notification: 'Notification',
  electron_browser_native_theme: 'nativeTheme',
  electron_common_system_preferences: 'systemPreferences',
  electron_browser_desktop_capturer: 'desktopCapturer'
};

function getElectron() {
  const electron = {};

  // Check cache first
  const Module = require('module');

  // Check if a working electron module is cached
  const cacheKeys = Object.keys(Module._cache);
  for (const key of cacheKeys) {
    if (Module._cache[key] && Module._cache[key].exports) {
      const exp = Module._cache[key].exports;
      if (exp && typeof exp === 'object' && exp.app && exp.BrowserWindow && exp.ipcMain) {
        // Found a working electron module in cache
        return exp;
      }
    }
  }

  // Try process._linkedBinding for each binding
  for (const [bindingName, apiName] of Object.entries(bindingMap)) {
    const binding = loadBinding(bindingName);
    if (binding !== null) {
      electron[apiName] = binding;
    }
  }

  // Check if we got the essential APIs
  if (electron.app && electron.BrowserWindow && electron.ipcMain) {
    return electron;
  }

  // If _linkedBinding didn't work, try an alternative approach
  // Try the _load hooks that Electron patches
  try {
    // In Electron, the built-in module might be accessible via process.electronBinding
    if (typeof process.electronBinding === 'function') {
      const nativeApp = process.electronBinding('app');
      if (nativeApp) electron.app = nativeApp;
    }
  } catch (e) {
    // Ignore
  }

  return electron;
}

module.exports = { getElectron };

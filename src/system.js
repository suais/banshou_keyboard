const { exec, execSync, spawn } = require('child_process');
const os = require('os');
const path = require('path');
const fs = require('fs');

/**
 * 启动应用程序 (使用 spawn + detached 让进程独立运行)
 */
function launchApp(appPath, args = '') {
  return new Promise((resolve, reject) => {
    try {
      const spawnArgs = args ? args.split(/\s+/) : [];
      const child = spawn(appPath, spawnArgs, {
        detached: true,
        stdio: 'ignore',
        windowsHide: false,
        shell: true
      });
      child.on('error', (err) => {
        reject(err);
      });
      child.unref();
      resolve({ success: true });
    } catch (e) {
      reject(e);
    }
  });
}

/**
 * 打开网站 (使用 cmd /c start 调用默认浏览器)
 */
function openWebsite(url) {
  return new Promise((resolve, reject) => {
    if (!url.match(/^https?:\/\//)) {
      url = 'https://' + url;
    }
    try {
      const child = spawn('cmd', ['/c', 'start', '""', url], {
        detached: true,
        stdio: 'ignore',
        shell: true
      });
      child.on('error', reject);
      child.unref();
      resolve({ success: true });
    } catch (e) {
      reject(e);
    }
  });
}

/**
 * 打开文件夹
 */
function openFolder(folderPath) {
  return new Promise((resolve, reject) => {
    try {
      const child = spawn('explorer', [folderPath], {
        detached: true,
        stdio: 'ignore',
        shell: true
      });
      child.on('error', reject);
      child.unref();
      resolve({ success: true });
    } catch (e) {
      reject(e);
    }
  });
}

/**
 * 音量控制 (使用 PowerShell SendKeys)
 */
function controlVolume(action) {
  return new Promise((resolve, reject) => {
    let keyCode;
    switch (action) {
      case 'up':
        keyCode = 175;   // VK_VOLUME_UP
        break;
      case 'down':
        keyCode = 174;   // VK_VOLUME_DOWN
        break;
      case 'mute':
        keyCode = 173;   // VK_VOLUME_MUTE
        break;
      default:
        return reject(new Error('未知音量操作: ' + action));
    }
    const psCmd = `
      Add-Type -AssemblyName System.Windows.Forms;
      $wsh = New-Object -ComObject WScript.Shell;
      $wsh.SendKeys([char]${keyCode});
    `;
    exec(`powershell -NoProfile -Command "${psCmd.replace(/"/g, '\\"').replace(/\n/g, ' ')}"`, (error) => {
      if (error) reject(error);
      else resolve({ success: true, action });
    });
  });
}

/**
 * 设置音量 (0-100) - 使用 CoreAudio API
 */
function setVolume(level) {
  return new Promise((resolve, reject) => {
    level = Math.max(0, Math.min(100, parseInt(level)));
    const psScript = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public class AudioControl {
  [Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioEndpointVolume {
    int RegisterControlChangeNotify(IntPtr pNotify);
    int UnregisterControlChangeNotify(IntPtr pNotify);
    int GetChannelCount(out uint pnChannelCount);
    int SetMasterVolumeLevelScalar(float fLevel, Guid EventContext);
    int GetMasterVolumeLevelScalar(out float pfLevel);
    int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, Guid EventContext);
    int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
    int SetMute(bool bMute, Guid EventContext);
    int GetMute(out bool pbMute);
  }
  [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice {
    int Activate(ref Guid id, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
    int OpenPropertyStore(int access, IntPtr props);
    int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
    int GetState(out int state);
  }
  [Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceCollection {
    int GetCount(out uint count);
    int Item(uint index, out IMMDevice device);
  }
  [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator {
    int EnumAudioEndpoints(int dataFlow, int stateMask, out IMMDeviceCollection devices);
    int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice device);
  }
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
  class MMDeviceEnumeratorClsid {}

  public static void SetVolume(float level) {
    IMMDeviceEnumerator enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorClsid();
    IMMDevice device;
    enumerator.GetDefaultAudioEndpoint(0, 0, out device);
    object iface;
    Guid iid = typeof(IAudioEndpointVolume).GUID;
    device.Activate(ref iid, 1, IntPtr.Zero, out iface);
    IAudioEndpointVolume vol = (IAudioEndpointVolume)iface;
    vol.SetMasterVolumeLevelScalar(level, Guid.Empty);
  }
  public static float GetVolume() {
    IMMDeviceEnumerator enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorClsid();
    IMMDevice device;
    enumerator.GetDefaultAudioEndpoint(0, 0, out device);
    object iface;
    Guid iid = typeof(IAudioEndpointVolume).GUID;
    device.Activate(ref iid, 1, IntPtr.Zero, out iface);
    IAudioEndpointVolume vol = (IAudioEndpointVolume)iface;
    float level;
    vol.GetMasterVolumeLevelScalar(out level);
    return level;
  }
  public static void SetMute(bool mute) {
    IMMDeviceEnumerator enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorClsid();
    IMMDevice device;
    enumerator.GetDefaultAudioEndpoint(0, 0, out device);
    object iface;
    Guid iid = typeof(IAudioEndpointVolume).GUID;
    device.Activate(ref iid, 1, IntPtr.Zero, out iface);
    IAudioEndpointVolume vol = (IAudioEndpointVolume)iface;
    vol.SetMute(mute, Guid.Empty);
  }
}
'@
  [AudioControl]::SetVolume(${level} / 100.0)
  Write-Output ([math]::Round([AudioControl]::GetVolume() * 100))
`;
    const tempFile = path.join(os.tmpdir(), 'banshou_volume.ps1');
    fs.writeFileSync(tempFile, psScript, 'utf-8');
    exec(`powershell -NoProfile -ExecutionPolicy Bypass -File "${tempFile}"`, (error, stdout) => {
      try { fs.unlinkSync(tempFile); } catch(e) {}
      if (error) {
        // 回退到 SendKeys 方式
        controlVolume('up').then(() => resolve({ success: true, level: level })).catch(reject);
      } else {
        const actualLevel = parseInt(stdout.trim()) || level;
        resolve({ success: true, level: actualLevel });
      }
    });
  });
}

/**
 * 获取当前音量
 */
function getVolume() {
  return new Promise((resolve) => {
    const psScript = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class AudioControl2 {
  [Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioEndpointVolume {
    int RegisterControlChangeNotify(IntPtr pNotify);
    int UnregisterControlChangeNotify(IntPtr pNotify);
    int GetChannelCount(out uint pnChannelCount);
    int SetMasterVolumeLevelScalar(float fLevel, Guid EventContext);
    int GetMasterVolumeLevelScalar(out float pfLevel);
  }
  [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice {
    int Activate(ref Guid id, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
    int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
    int GetState(out int state);
  }
  [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator {
    int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice device);
  }
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
  class MMDeviceEnumeratorClsid2 {}
  public static float GetVol() {
    IMMDeviceEnumerator enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorClsid2();
    IMMDevice device;
    enumerator.GetDefaultAudioEndpoint(0, 0, out device);
    object iface;
    Guid iid = typeof(IAudioEndpointVolume).GUID;
    device.Activate(ref iid, 1, IntPtr.Zero, out iface);
    IAudioEndpointVolume vol = (IAudioEndpointVolume)iface;
    float level;
    vol.GetMasterVolumeLevelScalar(out level);
    return level;
  }
}
'@
  Write-Output ([math]::Round([AudioControl2]::GetVol() * 100))
`;
    const tempFile = path.join(os.tmpdir(), 'banshou_getvol.ps1');
    fs.writeFileSync(tempFile, psScript, 'utf-8');
    exec(`powershell -NoProfile -ExecutionPolicy Bypass -File "${tempFile}"`, (error, stdout) => {
      try { fs.unlinkSync(tempFile); } catch(e) {}
      if (error) {
        resolve({ level: -1 });
      } else {
        resolve({ level: parseInt(stdout.trim()) || 0 });
      }
    });
  });
}

/**
 * 电源操作
 */
function powerAction(action) {
  return new Promise((resolve, reject) => {
    let cmd;
    switch (action) {
      case 'shutdown':
        cmd = 'shutdown /s /t 3';
        break;
      case 'restart':
        cmd = 'shutdown /r /t 3';
        break;
      case 'sleep':
        cmd = 'rundll32.exe powrprof.dll,SetSuspendState 0,1,0';
        break;
      case 'hibernate':
        cmd = 'shutdown /h';
        break;
      case 'lock':
        cmd = 'rundll32.exe user32.dll,LockWorkStation';
        break;
      case 'logout':
        cmd = 'shutdown /l';
        break;
      case 'cancel':
        cmd = 'shutdown /a';
        break;
      default:
        return reject(new Error('未知电源操作: ' + action));
    }
    exec(cmd, (error) => {
      if (error) reject(error);
      else resolve({ success: true, action });
    });
  });
}

/**
 * 清空回收站
 */
function cleanRecycleBin() {
  return new Promise((resolve, reject) => {
    exec('powershell -NoProfile -Command "Clear-RecycleBin -Force -ErrorAction SilentlyContinue"', (error) => {
      if (error) reject(error);
      else resolve({ success: true });
    });
  });
}

/**
 * 清理临时文件
 */
function cleanTemp() {
  return new Promise((resolve, reject) => {
    const tempDir = os.tmpdir();
    let cleanedCount = 0;
    let failedCount = 0;
    try {
      const files = fs.readdirSync(tempDir);
      files.forEach(file => {
        try {
          const filePath = path.join(tempDir, file);
          const stat = fs.statSync(filePath);
          if (stat.isFile()) {
            fs.unlinkSync(filePath);
            cleanedCount++;
          }
        } catch (e) {
          failedCount++;
        }
      });
      resolve({ success: true, cleaned: cleanedCount, failed: failedCount });
    } catch (e) {
      reject(e);
    }
  });
}

/**
 * 截图
 */
function takeScreenshot() {
  return new Promise((resolve, reject) => {
    const outputFile = path.join(os.tmpdir(), `banshou_screenshot_${Date.now()}.png`);
    const psScript = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$bmp = New-Object System.Drawing.Bitmap($bounds.Width, $bounds.Height)
$graphics = [System.Drawing.Graphics]::FromImage($bmp)
$graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
$bmp.Save("${outputFile.replace(/\\/g, '\\\\')}")
$graphics.Dispose()
$bmp.Dispose()
Write-Output "${outputFile.replace(/\\/g, '\\\\')}"
`;
    const tempFile = path.join(os.tmpdir(), 'banshou_screenshot.ps1');
    fs.writeFileSync(tempFile, psScript, 'utf-8');
    exec(`powershell -NoProfile -ExecutionPolicy Bypass -File "${tempFile}"`, (error, stdout) => {
      try { fs.unlinkSync(tempFile); } catch(e) {}
      if (error) {
        reject(error);
      } else {
        try {
          const imgBuffer = fs.readFileSync(outputFile);
          const base64 = imgBuffer.toString('base64');
          resolve({ success: true, image: `data:image/png;base64,${base64}` });
          // 延迟删除临时文件
          setTimeout(() => {
            try { fs.unlinkSync(outputFile); } catch(e) {}
          }, 60000);
        } catch (e) {
          reject(e);
        }
      }
    });
  });
}

/**
 * 剪贴板操作
 */
function setClipboard(text) {
  return new Promise((resolve, reject) => {
    const tempFile = path.join(os.tmpdir(), 'banshou_clip.txt');
    fs.writeFileSync(tempFile, text, 'utf-8');
    exec(`powershell -NoProfile -Command "Get-Content '${tempFile.replace(/\\/g, '\\\\')}' -Raw | Set-Clipboard"`, (error) => {
      try { fs.unlinkSync(tempFile); } catch(e) {}
      if (error) reject(error);
      else resolve({ success: true });
    });
  });
}

function getClipboard() {
  return new Promise((resolve, reject) => {
    exec('powershell -NoProfile -Command "Get-Clipboard"', (error, stdout) => {
      if (error) reject(error);
      else resolve({ success: true, text: stdout });
    });
  });
}

/**
 * 媒体控制
 */
function mediaControl(action) {
  return new Promise((resolve, reject) => {
    let keyCode;
    switch (action) {
      case 'play_pause':
        keyCode = 179;   // VK_MEDIA_PLAY_PAUSE
        break;
      case 'next':
        keyCode = 176;   // VK_MEDIA_NEXT_TRACK
        break;
      case 'prev':
        keyCode = 177;   // VK_MEDIA_PREV_TRACK
        break;
      case 'stop':
        keyCode = 178;   // VK_MEDIA_STOP
        break;
      default:
        return reject(new Error('未知媒体操作: ' + action));
    }
    const psCmd = `Add-Type -AssemblyName System.Windows.Forms; $wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys([char]${keyCode});`;
    exec(`powershell -NoProfile -Command "${psCmd.replace(/"/g, '\\"')}"`, (error) => {
      if (error) reject(error);
      else resolve({ success: true, action });
    });
  });
}

/**
 * 虚拟键盘输入
 */
function sendKeys(text) {
  return new Promise((resolve, reject) => {
    // 使用剪贴板粘贴方式输入文本
    const tempFile = path.join(os.tmpdir(), 'banshou_sendkeys.txt');
    fs.writeFileSync(tempFile, text, 'utf-8');
    const psScript = `
$text = Get-Content '${tempFile.replace(/\\/g, '\\\\')}' -Raw
Set-Clipboard -Value $text
Add-Type -AssemblyName System.Windows.Forms
Start-Sleep -Milliseconds 200
[System.Windows.Forms.SendKeys]::SendWait("^v")
`;
    const scriptFile = path.join(os.tmpdir(), 'banshou_sendkeys.ps1');
    fs.writeFileSync(scriptFile, psScript, 'utf-8');
    exec(`powershell -NoProfile -ExecutionPolicy Bypass -File "${scriptFile}"`, (error) => {
      try { fs.unlinkSync(scriptFile); fs.unlinkSync(tempFile); } catch(e) {}
      if (error) reject(error);
      else resolve({ success: true });
    });
  });
}

/**
 * 发送按键
 */
function sendSpecialKey(key) {
  return new Promise((resolve, reject) => {
    const keyMap = {
      'enter': '{ENTER}',
      'esc': '{ESC}',
      'tab': '{TAB}',
      'backspace': '{BACKSPACE}',
      'space': ' ',
      'win': '^{ESC}',
      'ctrl_c': '^c',
      'ctrl_v': '^v',
      'ctrl_a': '^a',
      'ctrl_z': '^z',
      'ctrl_s': '^s',
      'alt_tab': '%{TAB}',
      'f5': '{F5}',
      'del': '{DELETE}',
      'home': '{HOME}',
      'end': '{END}',
      'up': '{UP}',
      'down': '{DOWN}',
      'left': '{LEFT}',
      'right': '{RIGHT}'
    };
    const keys = keyMap[key] || key;
    const psCmd = `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait("${keys.replace(/"/g, '""')}");`;
    exec(`powershell -NoProfile -Command "${psCmd.replace(/"/g, '\\"')}"`, (error) => {
      if (error) reject(error);
      else resolve({ success: true });
    });
  });
}

/**
 * 获取系统状态
 */
function getSystemStatus() {
  return new Promise((resolve) => {
    const cpus = os.cpus();
    let totalIdle = 0;
    let totalTick = 0;
    cpus.forEach(cpu => {
      for (const type in cpu.times) {
        totalTick += cpu.times[type];
      }
      totalIdle += cpu.times.idle;
    });
    const cpuUsage = Math.round((1 - totalIdle / totalTick) * 100);

    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const memUsage = Math.round((1 - freeMem / totalMem) * 100);

    resolve({
      cpuUsage,
      cpuCount: cpus.length,
      cpuModel: cpus[0]?.model || 'Unknown',
      memUsage,
      memTotal: Math.round(totalMem / 1024 / 1024 / 1024),
      memUsed: Math.round((totalMem - freeMem) / 1024 / 1024 / 1024),
      uptime: Math.round(os.uptime()),
      platform: os.platform(),
      hostname: os.hostname(),
      loadavg: os.loadavg()
    });
  });
}

/**
 * 运行自定义命令
 */
function runCustomCommand(command) {
  return new Promise((resolve, reject) => {
    exec(command, { timeout: 30000 }, (error, stdout, stderr) => {
      if (error) {
        resolve({ success: false, error: error.message, stderr });
      } else {
        resolve({ success: true, stdout: stdout.substring(0, 1000) });
      }
    });
  });
}

/**
 * 打开常见系统应用
 */
function openSystemApp(appName) {
  const apps = {
    'taskmgr': 'taskmgr.exe',
    'cmd': 'cmd.exe',
    'powershell': 'powershell.exe',
    'notepad': 'notepad.exe',
    'calc': 'calc.exe',
    'snippingtool': 'snippingtool.exe',
    'control': 'control.exe',
    'settings': 'ms-settings:',
    'regedit': 'regedit.exe',
    'explorer': 'explorer.exe',
    'mstsc': 'mstsc.exe',
    'devmgmt': 'devmgmt.msc'
  };
  const cmd = apps[appName];
  if (!cmd) return Promise.reject(new Error('未知系统应用: ' + appName));
  return new Promise((resolve, reject) => {
    try {
      const child = spawn('cmd', ['/c', 'start', '""', cmd], {
        detached: true,
        stdio: 'ignore',
        shell: true
      });
      child.on('error', reject);
      child.unref();
      resolve({ success: true });
    } catch (e) {
      reject(e);
    }
  });
}

module.exports = {
  launchApp,
  openWebsite,
  openFolder,
  controlVolume,
  setVolume,
  getVolume,
  powerAction,
  cleanRecycleBin,
  cleanTemp,
  takeScreenshot,
  setClipboard,
  getClipboard,
  mediaControl,
  sendKeys,
  sendSpecialKey,
  getSystemStatus,
  runCustomCommand,
  openSystemApp
};

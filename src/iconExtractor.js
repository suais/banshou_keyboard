const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

/**
 * 从 exe 文件中提取图标并返回 base64
 */
function extractExeIcon(exePath) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(exePath)) {
      return reject(new Error('文件不存在: ' + exePath));
    }

    const outputFile = path.join(os.tmpdir(), `banshou_icon_${Date.now()}.png`);
    const psScript = `
Add-Type -AssemblyName System.Drawing
$icon = [System.Drawing.Icon]::ExtractAssociatedIcon("${exePath.replace(/\\/g, '\\\\')}")
if ($icon) {
    $bmp = $icon.ToBitmap()
    $bmp.Save("${outputFile.replace(/\\/g, '\\\\')}", [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    $icon.Dispose()
    Write-Output "OK"
} else {
    Write-Output "NO_ICON"
}
`;
    const scriptFile = path.join(os.tmpdir(), 'banshou_extract_icon.ps1');
    fs.writeFileSync(scriptFile, psScript, 'utf-8');

    exec(`powershell -NoProfile -ExecutionPolicy Bypass -File "${scriptFile}"`, (error, stdout) => {
      try { fs.unlinkSync(scriptFile); } catch(e) {}

      if (error) {
        return reject(error);
      }

      const result = stdout.trim();
      if (result === 'NO_ICON' || !fs.existsSync(outputFile)) {
        return resolve(null);
      }

      try {
        const buffer = fs.readFileSync(outputFile);
        const base64 = buffer.toString('base64');
        fs.unlinkSync(outputFile);
        resolve(`data:image/png;base64,${base64}`);
      } catch (e) {
        reject(e);
      }
    });
  });
}

module.exports = { extractExeIcon };

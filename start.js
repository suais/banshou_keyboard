/**
 * 扳手键盘 - 独立启动器
 * 无需 Electron，可直接用 Node.js 运行
 * 用法: node start.js [--port 8848] [--no-browser]
 */

const { startServer, getServerStatus, getLocalIPs } = require('./src/server');
const { loadConfig } = require('./src/config');

const args = process.argv.slice(2);
const portArg = args.indexOf('--port');
const port = portArg >= 0 ? parseInt(args[portArg + 1]) : null;
const noBrowser = args.includes('--no-browser');

const config = loadConfig();
const serverPort = port || config.settings?.serverPort || 8848;

console.log('');
console.log('  ╔══════════════════════════════════╗');
console.log('  ║      🔧 扳手键盘 Banshou       ║');
console.log('  ║   局域网远程启动器 v1.0.0      ║');
console.log('  ╚══════════════════════════════════╝');
console.log('');

async function main() {
  try {
    const status = await startServer(serverPort);
    
    console.log('  ✅ 服务器已启动');
    console.log('');
    console.log('  📱 手机访问地址:');
    const ips = getLocalIPs();
    ips.forEach(ip => {
      console.log(`     http://${ip}:${serverPort}`);
    });
    console.log('');
    console.log('  💻 配置面板:');
    console.log(`     http://localhost:${serverPort}/config.html`);
    console.log('');
    console.log('  💡 提示:');
    console.log('     - 确保手机与电脑在同一局域网');
    console.log('     - 手机浏览器扫码或输入地址即可访问');
    console.log('     - 按 Ctrl+C 停止服务器');
    console.log('');

    // 自动打开浏览器
    if (!noBrowser) {
      const url = `http://localhost:${serverPort}/config.html`;
      try {
        const { exec } = require('child_process');
        const cmd = process.platform === 'win32' 
          ? `start "" "${url}"`
          : process.platform === 'darwin'
          ? `open "${url}"`
          : `xdg-open "${url}"`;
        exec(cmd, (err) => {
          if (err) console.log('  ⚠️  无法自动打开浏览器，请手动访问配置面板');
        });
      } catch (e) {
        // 忽略浏览器打开错误
      }
    }
  } catch (err) {
    console.error('  ❌ 服务器启动失败:', err.message);
    
    if (err.code === 'EADDRINUSE') {
      console.log(`    端口 ${serverPort} 已被占用，尝试其他端口:`);
      console.log(`    node start.js --port ${serverPort + 1}`);
    }
    
    process.exit(1);
  }
}

// 优雅退出
process.on('SIGINT', () => {
  console.log('\n  🛑 正在关闭服务器...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  process.exit(0);
});

main();

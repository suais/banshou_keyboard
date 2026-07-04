/**
 * 测试服务器 - 用于快速测试 Web 界面，包含模拟数据
 * 用法: node test-server.js
 */
const express = require('express');
const cors = require('cors');
const path = require('path');
const qrcode = require('qrcode');

const app = express();
const PORT = 8848;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'renderer')));

// 模拟数据
const mockData = {
  items: [
    { id: '1', type: 'website', name: '百度', url: 'https://www.baidu.com', icon: '', category: '浏览' },
    { id: '2', type: 'website', name: 'GitHub', url: 'https://github.com', icon: '', category: '开发' },
    { id: '3', type: 'app', name: '记事本', path: 'notepad.exe', icon: '', category: '常用' },
    { id: '4', type: 'app', name: '计算器', path: 'calc.exe', icon: '', category: '常用' },
    { id: '5', type: 'folder', name: '文档', path: process.env.USERPROFILE + '\\Documents', icon: '', category: '常用' },
    { id: '6', type: 'systemapp', name: '任务管理器', path: 'taskmgr', icon: '', category: '系统' },
    { id: '7', type: 'systemapp', name: '控制面板', path: 'control', icon: '', category: '系统' },
    { id: '8', type: 'website', name: 'B站', url: 'https://www.bilibili.com', icon: '', category: '娱乐' },
  ],
  categories: ['常用', '开发', '浏览', '娱乐', '系统']
};

// API 路由
app.get('/api/items', (req, res) => res.json({ success: true, ...mockData }));
app.get('/api/info', (req, res) => res.json({
  success: true, serverName: 'Test-PC', ips: ['192.168.1.100'], port: PORT, itemCount: mockData.items.length, categories: mockData.categories
}));
app.post('/api/launch/:id', (req, res) => {
  const item = mockData.items.find(i => i.id === req.params.id);
  if (!item) return res.status(404).json({ success: false, error: '未找到' });
  res.json({ success: true, message: `模拟启动: ${item.name}` });
});
app.post('/api/volume/:action', (req, res) => res.json({ success: true, volume: 50 }));
app.post('/api/power/:action', (req, res) => res.json({ success: true, message: '模拟操作' }));
app.post('/api/clean/:type', (req, res) => res.json({ success: true, message: '模拟清理' }));
app.post('/api/screenshot', (req, res) => res.json({ success: true, dataUrl: '' }));
app.get('/api/status', (req, res) => res.json({
  success: true, cpuUsage: 35, memUsage: 62, cpuCount: 8, memUsed: 2.4, memTotal: 16,
  hostname: 'Test-PC', uptime: 86400, cpuModel: 'Intel Core i7', platform: 'Windows 11'
}));
app.get('/api/qrcode', async (req, res) => {
  try {
    const dataUrl = await qrcode.toDataURL(req.query.text || 'http://localhost:8848', { width: 256 });
    const buf = Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64');
    res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': buf.length });
    res.end(buf);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.listen(PORT, () => {
  console.log(`测试服务器已启动: http://localhost:${PORT}`);
  console.log(`Web 界面: http://localhost:${PORT}`);
});

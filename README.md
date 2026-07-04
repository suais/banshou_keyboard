# 扳手键盘 (Banshou Keyboard)

> 局域网远程启动器 — 手机/平板一键唤起电脑上的应用和网站

## 功能特性

- **一键启动** — 手机扫码访问，点击按钮即可在电脑上打开应用、网站、文件夹或执行命令
- **系统控制** — 远程调节音量、关机重启、清理垃圾、控制媒体播放
- **虚拟键盘** — 手机端输入文字实时发送到电脑，支持剪贴板同步
- **截图查看** — 远程触发电脑截图并在手机上预览
- **分类管理** — 桌面端配置面板，按分类管理所有快捷启动项
- **暗色/亮色主题** — 移动端自动适配，也可手动切换
- **二维码分享** — 自动生成局域网访问二维码，扫码即用

## 快速开始

```bash
# 安装依赖
npm install

# 启动应用
npm start

# 指定端口
node start.js --port 9999

# 测试模式（含模拟数据，不需要实际系统调用）
npm test
```

启动后，终端会显示局域网地址和二维码，手机/平板浏览器访问即可。

## 项目结构

```
banshou_keyboard/
├── start.js             # 独立启动器（当前推荐使用）
├── main.js              # Electron 主进程（需桌面环境）
├── test-server.js       # 测试服务器（模拟数据）
├── package.json
├── src/
│   ├── server.js        # Express HTTP 服务 + REST API
│   ├── config.js        # 配置文件读写管理
│   ├── system.js        # Windows 系统操作（PowerShell 桥接）
│   ├── preload.js       # Electron 预加载脚本（IPC 桥接）
│   ├── electron-bridge.js # Electron 内置模块桥接
│   └── iconExtractor.js # EXE 图标提取
├── renderer/
│   ├── web.html         # 移动端 Web 界面
│   ├── web.css          # 移动端样式
│   ├── web.js           # 移动端逻辑
│   ├── config.html      # 桌面配置面板
│   ├── config.css       # 配置面板样式
│   ├── config.js        # 配置面板逻辑
│   └── config-api.js    # 配置面板 HTTP API 桥接
├── assets/
│   ├── icon.png         # 应用图标
│   └── tray-icon.png    # 托盘图标
└── data/
    └── config.json      # 用户配置数据
```

## API 接口

| 路径 | 方法 | 说明 |
|------|------|------|
| `/api/items` | GET | 获取所有快捷启动项 |
| `/api/items` | POST | 添加/更新快捷启动项 |
| `/api/items/:id` | DELETE | 删除快捷启动项 |
| `/api/launch/:id` | POST | 执行启动操作 |
| `/api/config` | GET | 获取完整配置 |
| `/api/config` | POST | 保存完整配置 |
| `/api/info` | GET | 获取服务器信息（IP、端口） |
| `/api/status` | GET | 获取系统状态（CPU、内存） |
| `/api/volume` | GET | 获取当前音量 |
| `/api/volume/set/:level` | POST | 设置音量（0-100） |
| `/api/volume/mute` | POST | 切换静音 |
| `/api/power/:action` | POST | 电源操作（shutdown/restart/logoff/sleep） |
| `/api/clean/recycle` | POST | 清空回收站 |
| `/api/clean/temp` | POST | 清理临时文件 |
| `/api/screenshot` | GET | 截取屏幕 |
| `/api/clipboard` | GET | 获取剪贴板内容 |
| `/api/clipboard` | POST | 设置剪贴板内容 |
| `/api/media/:action` | POST | 媒体控制（play/pause/next/prev/stop） |
| `/api/keys/text` | POST | 发送文本到活动窗口 |
| `/api/keys/special/:key` | POST | 发送特殊按键 |
| `/api/sysapp/:name` | POST | 打开系统应用 |
| `/api/qrcode` | GET | 获取服务器二维码 |

## 添加快捷启动项

可以通过配置面板或直接编辑 API 添加启动项，支持以下类型：

- **app** — 本地应用程序（需配置 exePath）
- **website** — 网页（需配置 url）
- **folder** — 文件夹（需配置 path）
- **command** — 自定义命令（需配置 command）
- **sysapp** — 系统应用（calc/notepad/explorer 等）

## 技术栈

- **后端**: Node.js + Express
- **前端**: 原生 HTML/CSS/JS（移动端响应式）
- **桌面端**: Electron（可选，当前推荐 `start.js` 独立运行）
- **系统操作**: PowerShell（Windows）

## 环境要求

- Node.js >= 18
- Windows 10/11（系统控制功能依赖 Windows API）
- 电脑和手机需在同一局域网

## 开发说明

当前版本使用 `start.js` 独立启动，不依赖 Electron。如需打包为桌面应用：

```bash
npm run build          # NSIS 安装包
npm run build-portable # 便携版
```

Electron 桌面模式在部分 Windows Server 环境下存在原生绑定兼容问题，详见 `.workbuddy/memory/` 中的开发日志。

## License

MIT

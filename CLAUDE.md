# LYNKCO Surface Middleware — Web 版

把 Unity 工程 `SurfaceMiddleware` 的设备控制功能迁移到 Web（Node.js + Vue 3）。

## 两个工作目录

| 用途 | 路径 |
| --- | --- |
| Web 项目（本仓库） | `D:\Workflow\Project\Claude\LYNKCOMiddleware` |
| Unity 参考工程 | `D:\Workflow\Project\Unity\202603LYNKCO\SurfaceMiddleware` |

Unity 侧需要参考的代码全部在 `Assets/Main/Scripts`（`HomeManager` / `VRHeadsetManager` / `SixAxisManager` /
`UIManager` / `*ButtonHelper` / `Constant`），UDP 收发实现在
`Assets/ToneTuneToolkit/Scripts/Networking/UDP/UDPCommunicator.cs`。
Unity 的原始配置在 `Assets/StreamingAssets/Configs/`，本项目的配置已重整合到 `configs/`。

## 目录结构

```
LYNKCOMiddleware/
├── CLAUDE.md
├── MEMORY.md               开发进度与决策记录
├── _Ref/                   Unity 程序界面参考图 00=主页 01=VR头显 02=六轴
├── configs/                运行时配置，Web 后端启动时读取（唯一数据源）
│   ├── vrheadset.json
│   └── sixaxis.json
├── install.bat             换机器时手动安装依赖 + 构建前端
├── start.bat               启动页面服务
├── start-dev.bat           开发模式：Vite 热更新 + 后端
├── package.json            前后端共用一个 package.json，只需一次 npm install
├── vite.config.js          构建产物输出到 server/public
├── client/                 Vue 3 前端源码（Vite）
│   ├── index.html
│   └── src/
│       ├── main.js
│       ├── App.vue
│       ├── router/index.js
│       ├── services/api.js
│       ├── styles/main.css
│       ├── components/DeviceCell.vue
│       └── views/{HomeView,VrHeadsetView,SixAxisView}.vue
└── server/                 Express + ws + dgram 后端
    ├── index.js
    ├── lib/{config-loader,udp-endpoint,vr-headset-service,six-axis-service}.js
    ├── routes/api.js
    └── public/             Vite 构建产物（生成物，勿手改）
```

## 架构要点

浏览器**不能直接发 UDP**，所以必须是「Node 后端发 UDP + 前端通过 HTTP/WebSocket 驱动后端」的两层结构：

- 前端 Vue → HTTP POST 下发指令 → 后端 `dgram` 发 UDP 给设备
- 设备 UDP 回执 → 后端 → WebSocket 推给前端刷新连接状态
- 生产模式下后端同时托管前端静态文件，**只占一个端口 8080**，`start.bat` 起一个进程即可

## 设备协议（务必遵守，与现场硬件一致）

### VR 头显 — `configs/vrheadset.json`

- 每台头显有**独立 IP**，指令**原样发送**，不拼编号：`play` / `pause` / `stop` / `reset` / `check`
- 心跳：每 `heartbeat_packet_time` 秒向所有头显发 `check`，头显 UDP 回 `playing` / `paused` / `stopped`
- 判定：某台设备在**下一次 check 发出前**没有回执 → 状态置为 `disconnected`（红），有回执则绿色显示回执原文
- **收发共用同一个 socket**，绑定在 `local_port`（默认 1001）。这样发送源端口恒为 1001，
  设备「原路返回」必然落回该 socket；若现场设备硬编码回别的端口，只改 json 的 `local_port` 即可
- 回执按 `rinfo.address` 匹配设备
- 设备数量会从 8 台增加到 12 台，Cell 数量必须由 `devices` 长度动态决定，禁止硬编码

### 六轴模拟器 — `configs/sixaxis.json`

- **所有 Cell 共用 `devices[0]` 的 IP 和端口**，靠**指令后缀**区分是哪一台（源自 `SixAxisManager.cs`）
  - 单台：`指令 + (index+1)` → `start1` / `stop2` / `up3` / `Go4` / `back1`
  - 全部：`指令 + "all"` → `startall` / `stopall` / `upall` / `Goall` / `backall`
- Cell 数量由 `cell_count` 决定（`devices` 只有 1 条，不能拿它算 Cell 数）
- **无回执、无心跳**，只管单向发送
- 指令表顺序即 UI 顺序：`start`=开始 `stop`=停止 `up`=升起 `Go`=降下 `back`=回正
  （注意 `Go` 对应的是「降下」，不是「开始」，这是硬件方的命名）

### 一键操作 — 对齐 `HomeManager.cs`

| 按钮 | VR 头显 | 六轴模拟器 |
| --- | --- | --- |
| 一键开始 | `play` 发给全部 | `startall` |
| 一键停止 | `stop` 发给全部 | `stopall` |
| 一键压杆升起 | — | `upall` |
| 一键压杆降下 | — | `Goall` |
| 一键回正 | — | `backall` |
| 一键重置 | `reset` 发给全部 | — |

VR 头显群发时**每台之间间隔 200ms**（对应 `Constant.COMMAND_DELAY_MSEC`），六轴群发是单条 `xxxall`，不需要间隔。

## 开发约定

- 文件夹/文件名用 kebab-case，Vue 组件文件用 PascalCase
- 所有设备参数只来自 `configs/*.json`，代码里不写死 IP、端口、台数、指令
- 页面配色沿用 Unity 版：主页深灰、VR 页深蓝、六轴页深红（见 `_Ref/`）

## 常用命令

```bat
install.bat     :: 安装依赖并构建前端（换机器时用）
start.bat       :: 启动服务，浏览器访问 http://localhost:8080
start-dev.bat   :: 开发模式，前端热更新（Vite 5173 + 后端 8080）
```

## 测试流程

需要测试时**告诉用户**，由用户手动关闭 `start.bat`、重启后在浏览器验证。不要擅自假定服务已重启。

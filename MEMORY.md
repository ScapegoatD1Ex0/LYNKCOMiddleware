# 开发进度与决策记录

## 项目目标

将 Unity 工程 `SurfaceMiddleware`（VR 头显 + 六轴模拟器的 UDP 控制台）迁移为 Web 程序，
技术栈 Node.js + Vue 3，运行在 Windows 10。

## 已确认的决策

| 日期 | 决策 | 原因 |
| --- | --- | --- |
| 2026-08-07 | 六轴沿用 Unity 协议：单 IP + 指令后缀，Cell 数由 `cell_count` 决定 | 与现场硬件实际协议一致；`SixAxisManager.SendCommand` 就是 `command + (index+1)` |
| 2026-08-07 | VR 头显收发共用一个绑定在 `local_port`(默认 1001) 的 UDP socket | 兼容「原路返回」与「硬编码端口」两种设备行为，改 json 即可切换 |
| 2026-08-07 | 前后端合并为一个 `package.json`，生产模式单端口 8080 | 换机器只需一次 `npm install`，`start.bat` 只起一个进程 |
| 2026-08-07 | 配置唯一数据源是仓库根的 `configs/`，不复制进 `web/` | 用户明确要求 json 放在 `LYNKCOMiddleware\configs` |

## 待确认 / 有风险的点

- **VR 头显回执端口未经现场实测**。当前实现为「绑定 1001 收发同一 socket」。
  若现场收不到回执，第一步改 `configs/vrheadset.json` 的 `local_port`，无需改代码。
- **六轴 `cell_count` 当前设为 4**（依据参考图 `_Ref/02.png`），实际台数需用户确认。
- **VR 头显第 12 台是 `192.168.1.17:4399`**，与前 11 台的 `192.168.15.x` 不同网段，疑似测试机，需用户确认是否保留。
- Unity 的 `VRHeadsetManager.SendAllCommand` 硬编码只循环前 8 台；Web 版改为遍历配置中的**全部**设备。

## 进度

- [x] 阅读 Unity `Main/Scripts` 全部代码与 `UDPCommunicator`
- [x] 建立 CLAUDE.md / MEMORY.md
- [x] Web 项目骨架 + install.bat / start.bat
- [x] 后端 UDP 服务与心跳
- [x] 页面② VR 头显控制
- [x] 页面③ 六轴模拟器控制
- [x] 页面① 主页便捷控制
- [x] install.bat / start.bat / start-dev.bat 重写为纯英文 + 无 BOM（Windows cmd.exe 对 UTF-8 BOM 不友好，会吞掉首行命令）

## 跨机器 / 跨工具链注意事项

- **.bat 必须纯 ASCII 且无 BOM**。`cmd.exe` 会把 UTF-8 BOM 的 `﻿` 当作首行第一个字符，导致第一句命令被当作无效命令，错误信息极隐晦。规则：所有 `.bat` / `.cmd` 文件一律纯英文，写完后用 `head -c 3 file.bat | xxd` 确认首字节为 `40` (`@`)，且用 `LC_ALL=C grep -c '[^[:print:][:space:]]'` 确认零非 ASCII 字节。
- 配置 json 文件**保留中文也没问题**（前端运行时数据），但**不要**写进 `.bat`。前端代码里的中文字符串属于运行时数据，与此规则无关。
- 项目已 `npm install` + `npm run build` 通过；换机器时**只需重跑 `web\install.bat`**，会自动检测并执行。

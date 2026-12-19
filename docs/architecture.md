# 组件、来源和信任边界

```mermaid
flowchart LR
    A[百炼额度助手] --> W[WinForms 与 WebView2]
    Q[Qwen Code Free] --> W
    W --> B[北京百炼控制台]
    W --> L[本机登录状态与额度缓存]
    Q --> K[当前用户 DPAPI]
    Q <-->|匿名管道| N[Node.js 桥接]
    N --> S[裁剪的 TypeScript SDK]
    S <--> C[原版 CLI]
    C -->|临时令牌与回环 HTTP| R[额度路由]
    R -->|HTTPS| D[北京 DashScope]
    C --> T[本地工具与审批]
```

两套 WinForms 程序分别保留原有界面。控制台 WebView 禁用宿主消息，读取器限定北京额度页的 HTTPS 来源与路径，逐页核对列表总数和模型 ID。另一个 WebView 显示内嵌 UI。units.json 仅提供模型用途和单位，不含余额。首次使用没有历史额度。实际结果保存在当前 Windows 用户目录。

## 来源与差异

- 上游为 [QwenLM/qwen-code v0.29.3](https://github.com/QwenLM/qwen-code/tree/v0.29.3)，提交 [eec27c5](https://github.com/QwenLM/qwen-code/commit/eec27c5d01c76665b6d712d5e3f3cf213d083672)。对照官方标签核验上传的 TypeScript 目录。未复刻上游完整仓库。
- npm 官方 [@qwen-code/qwen-code 0.29.3](https://www.npmjs.com/package/@qwen-code/qwen-code/v/0.29.3) 提供 CLI 及 chunks。构建按白名单复制无头引擎、工作线程、本地化、生成式 UI 资源和 Windows ripgrep，文件内容保持原样。未部署独立 Web Shell、Bun、其他平台二进制或音频、剪贴板等可选原生模块。不能据此推断支持全部上游 CLI 功能。
- apps/qwen-code-free/src/sdk.ts 使用 esbuild 打包真实调用链。保留 SDK 查询、流、校验、进程传输等运行所需源码。ProcessTransport.ts 清理常见供应商变量，指定本地端点和临时令牌，使用 bare 模式，关闭遥测和更新检查，隐藏子窗口。alibaba-standard.ts 将 AuthType 依赖缩小为 openai 常量。其余保留的运行模块与该标签一致。这是运行时子集，不单独提供完整上游类型检查环境。
- 二次开发模块包括 App.cs、Host.cs、额度读取和页面、chat 前端、bridge.mjs、router.mjs、sdk.ts 以及相关测试。客户端以当前用户 DPAPI 保护本机密钥，真实密钥仅供宿主和桥接使用。引擎向本机桥接发送聊天补全请求。工具审批沿 SDK 控制通道返回。引擎工具有当前用户的权限。
- 本次整理删除历史快照依赖，将初始化改为空列表，隔离自检目录，加入模拟网页、断流和耗尽测试、可复现构建与发行检查。原有设计说明整理为本文和 model-routing.md。未导入原始安装目录、缓存、完整上游归档或个人配置。

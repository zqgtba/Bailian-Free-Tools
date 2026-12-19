# 百炼免费额度工具箱

[English](README_EN.md) · [下载预发布版](https://github.com/zqgtba/Bailian-Free-Tools/releases) · [安装](docs/installation.md) · [配置](docs/configuration.md) · [测试范围](docs/verification.md) · [更新记录](CHANGELOG.md)

用一个 Windows 看板查看阿里云百炼免费额度，也可以在 Qwen Code Free 中直接使用这些额度开展编程会话。两个工具都面向北京地域，可独立运行。

> **使用前先核对计费设置。** 免费额度由阿里云提供。本软件不提供额度，不能绕过平台计费机制，也不保证零费用。请确认 API Key 与登录账号、地域和业务空间一致，并在控制台为目标模型开启「用完即停」。本项目为个人开发的第三方工具，与阿里云、通义千问及 Qwen Code 官方无隶属关系。

## 选择下载

| Windows x64 便携包 | 适合的任务 | 需要准备 |
|---|---|---|
| [百炼额度助手](https://github.com/zqgtba/Bailian-Free-Tools/releases/download/v1.0.0/Bailian-Quota-Monitor-v1.0.0-Windows-x64.zip) | 看剩余量、总量、百分比和到期时间，按模型搜索、筛选和排序 | 百炼控制台登录 |
| [Qwen Code Free](https://github.com/zqgtba/Bailian-Free-Tools/releases/download/v1.0.0/Qwen-Code-Free-v1.0.0-Windows-x64.zip) | 内置额度看板，按免费额度选模型，在指定目录进行多轮会话和工具审批 | 同一账号的北京普通 API Key |

**v1.0.0 为预发布版。** Windows 10/11 x64 需 .NET Framework 4.8 和 Edge WebView2 Evergreen。下载 [SHA256SUMS.txt](https://github.com/zqgtba/Bailian-Free-Tools/releases/download/v1.0.0/SHA256SUMS.txt)，按[校验步骤](docs/installation.md)核对文件后完整解压。双击对应 EXE，保留 Qwen 包内的 runtime 目录。程序未签名。

## 第一次使用

1. 点击「登录阿里云」，核对官方域名。登录后点击「完成登录并同步」。默认每 5 分钟刷新，可切换为 1、15、30 分钟或仅手动。按 F5 立即刷新。
2. 只查看额度时，点击「7 天内到期」「30 天内到期」「每月重置」或「用尽或过期」。到期提醒显示在看板内，关闭窗口后没有后台通知。同步失败时核对缓存时间。
3. 使用 Qwen 时，先在[北京免费额度页](https://bailian.console.aliyun.com/cn-beijing/costing-balance/free-quota)逐项开启「用完即停」，确认「已开启」后重新同步。在百炼控制台创建同一账号的北京普通 API Key，点击「配置密钥」并「加密保存」。[配置与轮换指南](docs/configuration.md)
4. 选择可信的工作目录并新建会话。可用自动、编程、推理、快速策略或指定首选模型。操作前核对审批窗口的路径和参数。工作目录不提供隔离保护。

## 实际界面

以下为 [Windows 自动化测试](https://github.com/zqgtba/Bailian-Free-Tools/actions/runs/50489707375)从程序内嵌 WebView2 捕获的真实画面。使用未登录的隔离配置，Demo 为测试目录名。

<details open>
<summary>百炼额度助手 · 首次启动</summary>

![额度助手空白看板](docs/screenshots/Bailian-Quota-Monitor.png)

</details>
<details open>
<summary>Qwen Code Free · 工作台</summary>

![Qwen Code Free 空白工作台](docs/screenshots/Qwen-Code-Free.png)

</details>

## 架构和调度

```mermaid
flowchart LR
  M[额度助手] --> W[WebView2 控制台读取]
  Q[Qwen 桌面] --> W
  W --> B[北京百炼]
  Q --> N[本机桥接与 SDK]
  N <--> C[原版 Qwen Code CLI]
  C --> R[免费额度路由]
  R --> D[北京 DashScope]
```

只考虑预设内、余额为正、明确开启用完即停且有效期可判断的模型。优先续用当前会话的可用模型，其次照顾指定模型，再按到期日排序。同日再看策略、剩余量和预设顺序。月重置、长期有效的额度可查看，当前不参与调度。

```mermaid
flowchart TD
  A[核对同步状态和快照] --> B{有合格候选?}
  B -->|否| Z[停止]
  B -->|是| C[请求一个模型]
  C -->|成功| D[传递响应，断流不回放]
  C -->|明确免费额度耗尽| E[屏蔽该模型，保留工具结果]
  E --> B
  C -->|其他错误| Z
```

仅 HTTP 403 且错误码为 `AllocationQuota.FreeTierOnly` 时触发切换。路由器只重发本次模型请求。限流、认证错误和断流不会触发换模。模型可能再次请求同类操作，仍需检查每次审批。[完整规则](docs/model-routing.md) · [模块与上游变更](docs/architecture.md)

## 验证、隐私和限制

- **已测试**　Windows x64 构建、解压启动、空白界面、模拟分页、DPAPI 往返、14 项读取与路由测试。真实 CLI 配合本地模拟服务完成两轮会话，在文件编辑前后各发生一次额度拒绝，观察到一次审批及预期文件内容。
- **待实测**　真实阿里云登录和计费、不同模型的工具兼容性、长任务取消与断流、Windows 客户端版本差异。读取依赖控制台页面结构，额度可能延迟。仅面向文本编程会话。
- **数据位置**　两款应用共享本机登录状态和额度缓存。API Key 使用当前用户 DPAPI 加密。会话、项目路径、缓存和工具记录可能明文保留。对话和相关文件内容可能发送至不同模型。不要在聊天里粘贴密钥。[隐私与清理](SECURITY.md)

## 常见问题

**看板有余额，为什么不能发送？** 核对 18 个预设、固定到期日、开关、同步时间及已屏蔽模型。快照超过 10 分钟会被拒绝。切换前先检查控制台。

**需要同时运行两个程序吗？** Qwen 已内置看板。只查看额度可使用独立助手。两者共享登录状态，建议错开登录和刷新。

**登录或同步失败怎么办？** 检查 WebView2、网络和控制台权限，再登录并手动刷新。页面改版后可能需要更新读取器。不要上传原始页面或个人配置。

## 从源码构建

在 Windows PowerShell 中运行以下命令。构建自动校验官方依赖，使用系统 C# 编译器，结果写入 dist。无需本机安装副本或私人密钥。

```powershell
git clone https://github.com/zqgtba/Bailian-Free-Tools.git
cd Bailian-Free-Tools
.\build.ps1 -Test
```

[构建说明](docs/installation.md) · [GitHub Actions](https://github.com/zqgtba/Bailian-Free-Tools/actions/workflows/build.yml) · [助手源码](apps/bailian-quota-monitor/) · [Qwen 桌面源码](apps/qwen-code-free/)

后续计划包括真实账号小范围验证、控制台变化检测、模型屏蔽状态管理和 Windows 签名评估。

## 许可证与致谢

原创部分采用 [Apache License 2.0](LICENSE)。感谢 [QwenLM/qwen-code v0.29.3](https://github.com/QwenLM/qwen-code/tree/v0.29.3)、Microsoft WebView2、Node.js、Marked、DOMPurify、Zod 等项目。上游代码及依赖保留各自版权和许可，详见[第三方声明](THIRD_PARTY_NOTICES.md)。

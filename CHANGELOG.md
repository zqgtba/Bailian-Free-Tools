# 更新说明

## v1.0.0（正式版）

- 从已有 Windows 代码整理独立额度助手和内置额度面板的 Qwen Code Free。支持手动与定时刷新、到期分类、搜索、排序及本地缓存。
- 接入原版 Qwen Code 0.29.3 CLI，保留 SDK 和模型预设的桌面改动。按会话、指定模型、到期日和策略选择，明确免费额度拒绝时切换。保留本地密钥保护、多轮记录和工具审批。
- 去掉历史额度资源，首次运行显示空白。用隔离测试目录和虚构额度替代原始调试数据。加入带 SHA256 校验的构建、打包、隐私扫描与启动测试。
- 仍需验证真实账号登录、页面变化、真实模型和计费行为、长任务断流以及不同 Windows 版本兼容性。未签名。未逐一审计上游 CLI 全部捆绑组件。请在受控环境试用。

### 安装与首次运行

适用于 Windows 10/11 x64，需 .NET Framework 4.8 和 Microsoft Edge WebView2 Evergreen。下载所需 ZIP 和 SHA256SUMS.txt，校验后完整解压到新目录。双击对应 EXE，保留 Qwen 的 runtime 文件夹。首次启动为空白状态，在「登录阿里云」中完成登录并同步。只查额度无需密钥。

使用 Qwen 前，请先在北京百炼为目标模型逐项确认「用完即停」，再在「配置密钥」中加密保存同一账号和业务空间的普通 API Key。请选择可信目录并核对每次工具审批。免费额度由阿里云提供，软件无法绕过计费，也不保证零费用。

[安装与校验](https://github.com/zqgtba/Bailian-Free-Tools/blob/v1.0.0/docs/installation.md) · [配置与计费风险](https://github.com/zqgtba/Bailian-Free-Tools/blob/v1.0.0/docs/configuration.md) · [测试范围](https://github.com/zqgtba/Bailian-Free-Tools/blob/v1.0.0/docs/verification.md)

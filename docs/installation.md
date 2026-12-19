# 安装、检查和重新构建

## 便携包

使用 Windows 10 或 11 x64，安装 [.NET Framework 4.8](https://dotnet.microsoft.com/download/dotnet-framework/net48) 或更高的 4.x 版，以及 [Microsoft Edge WebView2 Evergreen x64](https://developer.microsoft.com/microsoft-edge/webview2/)。图形界面需要交互式桌面。程序未签名，请只从[项目发布页](https://github.com/zqgtba/Bailian-Free-Tools/releases)下载。不要关闭系统安全保护。

将所需 ZIP 与同一版本的 SHA256SUMS.txt 放在同一目录，打开 PowerShell 执行以下命令。若命令报错或找不到目标文件，请停止使用并重新下载。

```powershell
Get-ChildItem *-Windows-x64.zip | ForEach-Object {
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $_.FullName).Hash.ToLowerInvariant()
    if ((Get-Content SHA256SUMS.txt) -cnotcontains "$hash  $($_.Name)") { throw "校验失败 $($_.Name)" }
    Expand-Archive -LiteralPath $_.FullName -DestinationPath $_.BaseName
}
```

打开解压后的新目录，双击「百炼额度助手.exe」或「Qwen Code Free.exe」。保留 runtime 及许可证文件。无需安装 Node.js。首次使用按 configuration.md 登录。程序会向当前用户的本机应用数据目录写入缓存。升级时关闭窗口并解压到新的目录，避免与旧版混装。删除解压目录不会清除个人数据。

## 从源码构建

从 GitHub 下载源码 ZIP 并解压，或安装 Git 并克隆。使用系统的 Windows PowerShell 5.1 或 PowerShell 7，选择较短、无逗号的构建路径。需能访问 python.org、nodejs.org、NuGet 和 npm。无需管理员权限、API Key 或已登录的阿里云账号。

```powershell
git clone https://github.com/zqgtba/Bailian-Free-Tools.git
cd Bailian-Free-Tools
.\build.ps1 -Test
```

若本机策略拦截脚本，请先检查文件和组织策略。仅构建单个程序可用 `-App monitor` 或 `-App qwen`。脚本校验 Python 3.13.9、Node 24.22.3、WebView2 SDK 1.0.3650.58 和官方 CLI 0.29.3 的 SHA256。npm ci 依照 package-lock.json 校验其余依赖，忽略安装脚本。内置 .NET Framework x64 csc.exe 编译 WinForms 宿主。输出在 dist，缓存与临时测试数据在 .build，构建结束后可清理。可重复构建不保证时间戳、编译器和 ZIP 元数据逐字节一致。

普通构建运行离线读取、路由及 CLI 集成测试（按所选应用）；-Test 还会在交互式 Windows 桌面运行分页测试、解压并以隔离模式启动正式 EXE，检查空白界面、桥接就绪和 DPAPI 往返。分发前运行两款完整测试。脚本不会使用你的安装目录。GitHub Actions 在 main 代码推送、手动触发或版本标签时构建。只有与 package.json 版本匹配的 v 标签会在测试成功后发布。常规版本标签发布正式版，带有 -rc.1 等预发布后缀的版本标签发布测试版。

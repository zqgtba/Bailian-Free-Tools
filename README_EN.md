# Bailian Free Tools

[简体中文](README.md) · [Releases](https://github.com/zqgtba/Bailian-Free-Tools/releases) · [Builds](https://github.com/zqgtba/Bailian-Free-Tools/actions/workflows/build.yml) · [Changes](CHANGELOG.md)

Two independent Windows x64 applications for Alibaba Cloud Model Studio (Bailian) in Beijing. Choose the quota dashboard for tracking allowances, or use the same dashboard inside a Qwen Code desktop session.

> **Check billing controls first.** Alibaba Cloud supplies all free allowances. These third-party tools provide no credits, cannot bypass billing and cannot guarantee zero charges. The developer is unaffiliated with Alibaba Cloud, Tongyi Qianwen and the official Qwen Code project.

## Download v1.0.0 prerelease

| Portable ZIP | Use it for | Access required |
|---|---|---|
| [Bailian Quota Monitor](https://github.com/zqgtba/Bailian-Free-Tools/releases/download/v1.0.0/Bailian-Quota-Monitor-v1.0.0-Windows-x64.zip) | Check remaining and total quota, percentages, expiry and monthly resets. Search, filter and sort models. | Console sign-in |
| [Qwen Code Free](https://github.com/zqgtba/Bailian-Free-Tools/releases/download/v1.0.0/Qwen-Code-Free-v1.0.0-Windows-x64.zip) | Use the dashboard plus coding sessions, a working folder, local history, tool approvals and model routing. | Same account and a standard Beijing API key |

Use Windows 10/11 x64 with .NET Framework 4.8 and Microsoft Edge WebView2 Evergreen. Compare `Get-FileHash -Algorithm SHA256 .\your-download.zip` with [SHA256SUMS.txt](https://github.com/zqgtba/Bailian-Free-Tools/releases/download/v1.0.0/SHA256SUMS.txt). Extract the entire archive to a new directory and open the desktop EXE. Keep the runtime folder alongside Qwen Code Free. The binaries are unsigned. The interface is in Chinese.

## First session

1. Choose **登录阿里云** and check the official domain. Sign in and select **完成登录并同步**. Refresh with F5 or set a 1, 5, 15 or 30 minute interval. Manual mode is also available. The 7-day and 30-day expiry alerts appear in the dashboard. Exhausted and expired models share a category.
2. For Qwen, open the [Beijing quota page](https://bailian.console.aliyun.com/cn-beijing/costing-balance/free-quota), enable **用完即停** (stop when free quota runs out) for each intended model and check **已开启**. Refresh the dashboard. If you cannot verify coverage, stop here.
3. Create a standard Beijing key under API Key management in the same Model Studio account and workspace. Choose **配置密钥** and **加密保存**. Plan keys and AccessKeys are unsuitable. The app cannot verify account ownership. Check usage and billing in the console.
4. Pick a trusted folder with **选择工作目录**. Start a session with **新建会话**. Review every approval request. Some read operations may run automatically. The folder is not a sandbox.

## Actual Windows screens

Captured from the embedded WebView2 views during an [isolated startup test](https://github.com/zqgtba/Bailian-Free-Tools/actions/runs/50489707375). No account was signed in. Demo is a test folder label.

![Empty quota dashboard](docs/screenshots/Bailian-Quota-Monitor.png)
![Empty Qwen workspace](docs/screenshots/Qwen-Code-Free.png)

## Architecture and selection

```mermaid
flowchart LR
  M[Monitor] --> W[WebView2 quota reader]
  Q[Desktop] --> W
  W --> B[Beijing console]
  Q --> N[Local bridge and SDK]
  N <--> C[Stock CLI]
  C --> R[Loopback quota router]
  R --> D[Beijing DashScope]
```

The desktop uses the stock Qwen Code 0.29.3 CLI, a bundled runtime subset of the TypeScript SDK and a local bridge. The modified transport filters provider variables, disables telemetry and targets loopback. The Alibaba preset uses an inline OpenAI authentication constant. The Windows UI, quota reader and routing layer are maintained here.

Eligible models must be in the 18-model preset, active, unblocked, have positive quota, an explicit valid expiry and the cloud stop switch enabled. Monthly and indefinite entries are display-only. The current successful model takes precedence, then a selected model, earliest expiry, same-day strategy preference (automatic, coding, reasoning or fast), smaller balance and preset order.

```mermaid
flowchart TD
  A[Check fresh data] --> B{Eligible candidate?}
  B -->|No| Z[Stop]
  B -->|Yes| C[Request one completion]
  C -->|Success| D[Stream without router replay]
  C -->|Free quota refusal| E[Block model and keep tool results]
  E --> B
  C -->|Other error| Z
```

Only HTTP 403 with code `AllocationQuota.FreeTierOnly` triggers switching. The router resends the current completion request. It does not restart the entire agent turn. A model can still request similar actions again. Rate limits, authentication failures and broken streams do not trigger a model switch.

## Verification and privacy

Windows tests cover compilation, portable extraction, isolated startup, DPAPI round trips and simulated pagination. Fourteen reader and routing tests plus the real CLI with a local mock service cover empty pools, two switches around one approved edit and session resumption. Live login, cloud billing, model-specific tool behavior, long-running cancellation and client OS coverage need further verification. Console layout changes can break synchronization.

The apps share a WebView2 profile and quota cache under %LOCALAPPDATA%\BailianMeter. QwenCodeFree stores the API key using current-user DPAPI. Chat, paths and engine records can persist in plain text. Tools running under your account can access local data. Prompts, tool results and relevant files may reach different providers via Bailian. Never paste secrets into chat. Revoke compromised keys in the cloud. See [security and cleanup](SECURITY.md).

## FAQ

**Why are there no candidates?** Check the model list, expiry, cloud stop switch and blocked entries. Snapshots older than ten minutes are rejected. Refresh after signing in.

**Do I need both apps?** Qwen includes the dashboard. Use the standalone monitor for quota tracking alone.

**Why did synchronization stop?** Check WebView2, account permissions and connectivity. Sign in again. Cached data can be stale.

## Build and roadmap

Run the following in Windows PowerShell with Git installed. The script checks official downloads against pinned hashes, uses the lockfile and system C# compiler, and writes archives to dist. No private key or existing installation is needed.

```powershell
git clone https://github.com/zqgtba/Bailian-Free-Tools.git
cd Bailian-Free-Tools
.\build.ps1 -Test
```

Next steps include limited live account validation, console layout detection, better handling of renewed quotas and signing evaluation.

Original work is licensed under [Apache-2.0](LICENSE). Thanks to [QwenLM/qwen-code v0.29.3](https://github.com/QwenLM/qwen-code/tree/v0.29.3), WebView2, Node.js, Marked, DOMPurify and Zod. Upstream components retain their respective terms. See [third-party notices](THIRD_PARTY_NOTICES.md).

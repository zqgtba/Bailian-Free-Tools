# Third-party notices / 第三方声明

本项目为第三方桌面工具。项目原创部分按 Apache-2.0 发布。上游版权归原权利人，许可证文本随源码或相应二进制包提供。

| Component | Source and distribution |
|---|---|
| Qwen Code 0.29.3 | Copyright 2026 Qwen Team. [Source](https://github.com/QwenLM/qwen-code/tree/eec27c5d01c76665b6d712d5e3f3cf213d083672), Apache-2.0 (LICENSE). SDK runtime subset and Alibaba preset included. ProcessTransport.ts changes child environment, window visibility, bare mode, telemetry and endpoint. alibaba-standard.ts inlines the OpenAI authentication constant. The unmodified headless CLI files come from @qwen-code/qwen-code 0.29.3. Retain runtime/engine/LICENSE, embedded notices and generated-ui/THIRD_PARTY_NOTICES.txt. |
| Microsoft.Web.WebView2 1.0.3650.58 | Microsoft Corporation, BSD-style terms. See licenses/WebView2-LICENSE.txt and WebView2-NOTICE.txt in both ZIPs. The installed Evergreen runtime and .NET Framework have their own Microsoft terms. |
| Node.js 24.22.3 | MIT plus bundled components, licenses/Node.txt in Qwen package. |
| DOMPurify 3.5.1 | Apache-2.0 option, licenses/dompurify.txt. |
| Marked 18.4.2 and Zod 4.6.7 | MIT, licenses/marked.txt and licenses/zod.txt. |
| ripgrep 15.0.0 / PCRE2 | MIT option and PCRE2 terms. See vendor/ripgrep/COPYING in engine and licenses/ripgrep-MIT.txt, licenses/PCRE2.md. |
| Build tools | esbuild 0.28.2 (MIT), Python 3.13.9 (PSF), npm and the system C# compiler are build-only. License texts remain with their distributions. |

The monitor package does not redistribute the Qwen stack. The CLI distribution bundles third-party code with inline license annotations. Its manifest does not enumerate every transitive bundle component. Independent legal review of all bundled code is pending. Keep all notices intact.

The supplementary licenses/CLI-NOTICES.txt inventory maps 291 distinct npm names visible in CLI JS module paths to 388 candidate package versions in the upstream lockfile. Ambiguous versions are included conservatively. The package manifest and README for @wecom/aibot-node-sdk specify MIT without a standalone license file. The supplemental attribution is identified as such. The Apache-2.0 license of this repository does not replace these terms. No top-level NOTICE was present at the pinned Qwen Code revision.

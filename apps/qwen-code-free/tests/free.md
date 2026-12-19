# Windows acceptance checklist

Run `./build.ps1 -Test` at repository root. The tests use disposable directories, a loopback mock provider and the actual bundled CLI. Check refusal before streaming and after the tool result, exactly one edit approval, two switches and a resumed turn. No account or network model call is needed. The desktop self-test checks first launch, empty state, bridge readiness, sanitized Markdown and DPAPI.

Manual checks remain for real login, cloud permissions, live synchronization, quota and billing, rejection and cancellation during long tasks. Never post real account captures, approval payloads or chat history.

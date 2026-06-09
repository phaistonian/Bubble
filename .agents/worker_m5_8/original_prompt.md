## 2026-06-08T20:08:33Z
You are a Worker subagent in `/Users/gp/www/Bubble`.
Your task is to fix a critical WebRTC signaling bug that causes SDP parsing errors in Chromium and test timeouts in the E2E multiplayer suite, and resolve a test race condition.

1. **SDP Trimming Fix**:
In `src/ui/UIController.js`, the buttons `#btn-accept-client` and `#btn-complete-connect` extract and trim SDP offers/answers using `.trim()`. However, Chromium's RTCPeerConnection SDP parser requires proper line endings (CRLF `\r\n`) on all lines, including the last one. `.trim()` strips the trailing CRLF from the last line (e.g. `a=max-message-size:262144`), causing it to fail validation with `OperationError: Failed to parse SessionDescription... Invalid SDP line.`.
Modify `src/ui/UIController.js` to ensure the trimmed SDP string has a trailing CRLF. Specifically:
- In the `#btn-accept-client` click handler, change:
  `const offerSdp = sigInput ? sigInput.value.trim() : '';`
  to:
  `const offerSdp = sigInput ? sigInput.value.trim() + '\r\n' : '';`
- In the `#btn-complete-connect` click handler, change:
  `const answerSdp = sigInput ? sigInput.value.trim() : '';`
  to:
  `const answerSdp = sigInput ? sigInput.value.trim() + '\r\n' : '';`

2. **Test Race Condition Fix**:
In `tests/e2e/multiplayer.test.js` at line 417-418 inside `T2_NET_08`, change the wait condition or remove the redundant navigation/wait. Since the `beforeEach` hook already loads `/` and waits for `window.__THREE_APP__?.initialized === true`, you can safely remove:
```javascript
      await page.goto('/');
      await page.waitForFunction(() => typeof window.__GAME__ !== 'undefined');
```
from the beginning of the `T2_NET_08` test to avoid race conditions and redundant page loads.

Please write your actions and handoff report to `/Users/gp/www/Bubble/.agents/worker_m5_8/handoff.md`.

MANDATORY INTEGRITY WARNING:
> DO NOT CHEAT. All implementations must be genuine. DO NOT
> hardcode test results, create dummy/facade implementations, or
> circumvent the intended task. A Forensic Auditor will independently
> verify your work. Integrity violations WILL be detected and your
> work WILL be rejected.

# Implementation Plan - WebRTC Signaling and E2E Test Race Condition Fixes

## 1. SDP Trimming Fix in `src/ui/UIController.js`
Modify the click handlers for `#btn-accept-client` and `#btn-complete-connect` to append a trailing `\r\n` to the trimmed SDP strings. This ensures Chromium's RTCPeerConnection parser receives valid session descriptions.

Target code 1:
```javascript
            btnAcceptClient.addEventListener('click', () => {
                const sigInput = document.getElementById('signaling-input');
                const offerSdp = sigInput ? sigInput.value.trim() : '';
```
Replacement:
```javascript
            btnAcceptClient.addEventListener('click', () => {
                const sigInput = document.getElementById('signaling-input');
                const offerSdp = sigInput ? sigInput.value.trim() + '\r\n' : '';
```

Target code 2:
```javascript
            btnCompleteConnect.addEventListener('click', () => {
                const sigInput = document.getElementById('signaling-input');
                const answerSdp = sigInput ? sigInput.value.trim() : '';
```
Replacement:
```javascript
            btnCompleteConnect.addEventListener('click', () => {
                const sigInput = document.getElementById('signaling-input');
                const answerSdp = sigInput ? sigInput.value.trim() + '\r\n' : '';
```

## 2. Test Race Condition Fix in `tests/e2e/multiplayer.test.js`
In the test case `T2_NET_08: Delta-time Lerping Math Integration`, remove the redundant `page.goto('/')` and `page.waitForFunction(...)` statements at the beginning of the test. The `beforeEach` block already navigates to the root path and waits for application initialization, making these redundant statements source of potential test race conditions.

Target code:
```javascript
    test('T2_NET_08: Delta-time Lerping Math Integration', async ({ page }) => {
      await page.goto('/');
      await page.waitForFunction(() => typeof window.__GAME__ !== 'undefined');

      const lerpApplied = await page.evaluate(() => {
```
Replacement:
```javascript
    test('T2_NET_08: Delta-time Lerping Math Integration', async ({ page }) => {
      const lerpApplied = await page.evaluate(() => {
```

## 3. Verification Method
Verify that E2E tests pass and that SDP signals are correctly generated and received with valid CRLF formats.

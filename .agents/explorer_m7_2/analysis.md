# Analysis: E2E Test Suite Status

## Executive Summary
This report analyzes the failure in the Playwright E2E multiplayer test suite (specifically `T2_NET_02: Lag Spike Interpolation` in `tests/e2e/multiplayer.test.js`). The failure is a `RangeError: Maximum call stack size exceeded` originating from a cyclic dependency between the multiplayer `latency` setter in `Engine.js` and `setNetworkCondition` in `SyncManager.js`.

While the current source files on disk have the cycle-breaking guard logic, the compiled production build in `dist` and potentially cached modules served by Vite still contain the legacy cycle.

---

## 1. Direct Observations & Evidence

### Error Details
According to `playwright-report/data/11d55239145cdc2488d64db5e9683433fe24e61b.md`, the failure is:
```
Error: page.evaluate: RangeError: Maximum call stack size exceeded
    at set latency (http://localhost:5173/src/game/Engine.js:535:60)
    at SyncManager.setNetworkCondition (http://localhost:5173/src/network/SyncManager.js:19:53)
    at set latency (http://localhost:5173/src/game/Engine.js:535:60)
    at SyncManager.setNetworkCondition (http://localhost:5173/src/network/SyncManager.js:19:53)
```

### Code Analysis: Production Bundle
Inside `/Users/gp/www/Bubble/dist/assets/index-D_RSd8Or.js` (line 3688), the compiled version of `SyncManager.setNetworkCondition` is:
```javascript
setNetworkCondition(e){
    e&&e.latency!==void 0&&(
        this.latency=e.latency,
        window.__GAME__&&window.__GAME__.multiplayer&&(window.__GAME__.multiplayer.latency=e.latency)
    )
}
```
Setting `window.__GAME__.multiplayer.latency = e.latency` inside `SyncManager.setNetworkCondition` triggers the setter on the `multiplayer` object.

### Code Analysis: Source Code on Disk
1. **Engine.js (`src/game/Engine.js` lines 555-559):**
   ```javascript
   set latency(val) {
       if (self.syncManager && self.syncManager.latency !== val) {
           self.syncManager.setNetworkCondition({ latency: val });
       }
   }
   ```
2. **SyncManager.js (`src/network/SyncManager.js` lines 15-19):**
   ```javascript
   setNetworkCondition(cond) {
       if (cond && cond.latency !== undefined) {
           this.latency = cond.latency;
       }
   }
   ```
On disk, `SyncManager.js` does **not** have the assignment back to `window.__GAME__.multiplayer.latency`.

---

## 2. Logic Chain & Root Cause

1. The test `T2_NET_02` evaluates `window.__GAME__.multiplayer.setNetworkCondition({ latency: 400 })`.
2. This invokes the wrapper in `Engine.js` which delegates to `self.syncManager.setNetworkCondition({ latency: 400 })`.
3. In the compiled code (and cached dev server modules), `SyncManager.setNetworkCondition` sets `this.latency = 400` and then assigns `window.__GAME__.multiplayer.latency = 400`.
4. Assigning `window.__GAME__.multiplayer.latency` invokes the `set latency(400)` setter in `Engine.js`.
5. The setter checks `self.syncManager.latency !== val`. If `self.syncManager.latency` was not yet updated, or if there is a mismatch, the setter triggers `self.syncManager.setNetworkCondition({ latency: 400 })` again.
6. This results in infinite recursion: `setNetworkCondition` -> `set latency` -> `setNetworkCondition` -> `set latency` -> stack overflow.

**Why does this happen despite the source code on disk being corrected?**
- **Vite/Browser Cache:** The dev server may be running with stale/cached memory of `SyncManager.js` containing the self-referencing line.
- **WebServer Reuse:** Playwright's config has `reuseExistingServer: true`, which means if a Vite instance was started prior to editing the source file, it will serve the cached version of `SyncManager.js`.
- **Out-of-Sync Build:** The production build (`dist/assets/index-D_RSd8Or.js`) was compiled when the bug was present and has not been rebuilt since the source edit.

---

## 3. Concrete Fix Strategy

Since the fix has already been implemented in `src/network/SyncManager.js` but is not reflected in the running environment:

1. **Clear Vite Cache and Restart Server:**
   Force Vite to rebuild its module graph and discard cached versions of files:
   ```bash
   # Kill any running Vite servers on port 5173
   npx kill-port 5173
   # Restart Vite dev server forcing a clean cache
   npx vite --force
   ```

2. **Rebuild Production Assets:**
   Sync the bundled JS files with the current disk state:
   ```bash
   npm run build
   ```

3. **Enhance Cycle-Safety (Optional but Recommended):**
   To completely guard against any future cycle, add an explicit check in `SyncManager.setNetworkCondition` to prevent setting `this.latency` if it already matches:
   ```javascript
   setNetworkCondition(cond) {
       if (cond && cond.latency !== undefined && this.latency !== cond.latency) {
           this.latency = cond.latency;
       }
   }
   ```

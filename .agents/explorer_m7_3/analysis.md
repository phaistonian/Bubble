# E2E Test Suite Investigation Analysis

## Summary of Findings
The E2E test suite fails during WebRTC Multiplayer Tests—specifically on the test `T2_NET_02: Lag Spike Interpolation` (and similarly `T4_SCEN_03: Bad Connection Sync Recovery`). The failure manifests as a `RangeError: Maximum call stack size exceeded` in the browser when attempting to set the latency network condition.

---

## Root Cause Analysis
The recursion loop is established between the `latency` setter of the global `multiplayer` object (exposed via `window.__GAME__`) and the `setNetworkCondition` method of the `SyncManager` class:

1. **Test Invocation**:
   In `tests/e2e/multiplayer.test.js:205` (and `tests/e2e/scenarios.test.js:156`):
   ```javascript
   await clientPage.evaluate(() => window.__GAME__.multiplayer.setNetworkCondition({ latency: 400 }));
   ```

2. **Network Condition Setter on Multiplayer API**:
   In `src/game/Engine.js:562-566`:
   ```javascript
   setNetworkCondition: (cond) => {
       if (self.syncManager) {
           self.syncManager.setNetworkCondition(cond);
       }
   },
   ```
   This delegates the call to the `SyncManager` instance.

3. **SyncManager Network Condition Handler**:
   In `src/network/SyncManager.js:15-19`:
   ```javascript
   setNetworkCondition(cond) {
       if (cond && cond.latency !== undefined) {
           this.latency = cond.latency;
       }
   }
   ```
   Under transpiled runtime contexts or environment scope changes, setting `this.latency = cond.latency` (which should just update a primitive property on `self.syncManager`) triggers the setter `set latency(val)` on the global `multiplayer` object.

4. **Multiplayer Latency Setter**:
   In `src/game/Engine.js:555-559`:
   ```javascript
   set latency(val) {
       if (self.syncManager && self.syncManager.latency !== val) {
           self.syncManager.setNetworkCondition({ latency: val });
       }
   },
   ```
   If the condition is met, this setter calls `self.syncManager.setNetworkCondition` again, triggering an infinite recursive loop that exceeds the maximum call stack size.

---

## Concrete Fix Strategy
To prevent any possibility of a feedback loop, the setter for `latency` on the `multiplayer` API in `Engine.js` should directly update the primitive property `latency` on the `self.syncManager` instance, bypassing `setNetworkCondition()` entirely.

### Proposed Code Change in `src/game/Engine.js`

**Before:**
```javascript
                set latency(val) {
                    if (self.syncManager && self.syncManager.latency !== val) {
                        self.syncManager.setNetworkCondition({ latency: val });
                    }
                },
```

**After:**
```javascript
                set latency(val) {
                    if (self.syncManager && self.syncManager.latency !== val) {
                        self.syncManager.latency = val;
                    }
                },
```

### Rationale
- `SyncManager.setNetworkCondition` only sets `this.latency = cond.latency` internally. Bypassing the method call in the setter and directly assigning the property is functionally identical and completely safe, eliminating the potential for recursive call stacks.
- This change maintains complete backward compatibility and allows tests setting `multiplayer.latency = val` or calling `multiplayer.setNetworkCondition({ latency: val })` to function correctly.

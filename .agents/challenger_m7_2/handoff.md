# Handoff Report — White-box Adversarial Tester 2

## 1. Observation

### File & Code Segment Observations

#### A. Malformed LocalStorage Bug (`src/ui/Storage.js`)
In `src/ui/Storage.js` lines 2-27:
```javascript
export class Storage {
    static getHighScores() {
        let list = [];
        try {
            list = JSON.parse(localStorage.getItem('bubble_high_scores') || '[]');
        } catch (e) {}

        // Combine with temp memory if any
        if (typeof window !== 'undefined' && window.__GAME__ && window.__GAME__.highScoresTempMemory) {
            // Avoid duplicating elements that might already be in both lists
            window.__GAME__.highScoresTempMemory.forEach(tempItem => {
                if (!list.some(item => item.name === tempItem.name && item.score === tempItem.score)) {
                    list.push(tempItem);
                }
            });
        }

        // Sort descending by score, alphabetical by name on tie
        list.sort((a, b) => {
            if (b.score !== a.score) {
                return b.score - a.score;
            }
            return (a.name || '').localeCompare(b.name || '');
        });

        return list;
    }
```
No validation check (e.g. `Array.isArray(list)`) is performed after `JSON.parse`.

#### B. High Score List Unbounded Growth (`src/ui/Storage.js`)
In `src/ui/Storage.js` lines 43-51:
```javascript
        try {
            // Test if localStorage is full or writes throw
            let list = [];
            try {
                list = JSON.parse(localStorage.getItem('bubble_high_scores') || '[]');
            } catch (e) {}
            list.push(newRecord);
            localStorage.setItem('bubble_high_scores', JSON.stringify(list));
        } catch (e) {
```
The new record is pushed to the list and saved directly without capping the size of the array.

#### C. Performance Overhead from Muted Sequencer Loop (`src/game/AudioManager.js`)
In `src/game/AudioManager.js` lines 157-181:
```javascript
        this.bgmInterval = setInterval(() => {
            if (!this.bgMusicPlaying || !this.ctx || this.ctx.state === 'suspended') return;
            try {
                const now = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.connect(gain);
                gain.connect(this.masterGain);

                const freq = notes[currentStep % notes.length];
                osc.frequency.setValueAtTime(freq, now);
                gain.gain.setValueAtTime(0.02, now);
                const stopTime = now + 0.4;
                gain.gain.exponentialRampToValueAtTime(0.0001, stopTime);

                osc.start(now);
                osc.stop(stopTime);
                this.bgmSequence.push({ osc, gain, stopTime });

                // Filter out old, expired notes
                this.bgmSequence = this.bgmSequence.filter(item => item.stopTime > now);

                currentStep++;
            } catch (e) {}
        }, 500);
```
No check for `this.isMuted` is executed in the `bgmInterval` loop callback. The oscillators and gains are continuously created even when volume is 0.

#### D. Victory Overlay Screen Conflict (`src/game/Engine.js` & `src/game/StageManager.js`)
In `src/game/Engine.js` lines 241-246:
```javascript
                if (self.stageManager.currentStage > 3) {
                    const compOverlay = document.getElementById('game-completed-overlay');
                    if (compOverlay) compOverlay.style.display = 'flex';
                    const goOverlay = document.getElementById('game-over-overlay');
                    if (goOverlay) goOverlay.style.display = 'flex';
                }
```
And in `src/game/StageManager.js` lines 179-187:
```javascript
            const compOverlay = document.getElementById('game-completed-overlay');
            if (compOverlay) {
                compOverlay.style.display = 'flex';
            }
            const goOverlay = document.getElementById('game-over-overlay');
            if (goOverlay) {
                goOverlay.style.display = 'flex';
            }
```
Both full-screen overlays are set to `display: flex` simultaneously on victory.

#### E. Silent WebRTC Signaling Failures (`src/ui/UIController.js`)
In `src/ui/UIController.js` lines 211-225:
```javascript
        const btnAcceptClient = document.getElementById('btn-accept-client');
        if (btnAcceptClient) {
            btnAcceptClient.addEventListener('click', () => {
                const sigInput = document.getElementById('signaling-input');
                const trimmed = sigInput ? sigInput.value.trim() : '';
                const offerSdp = trimmed !== '' ? trimmed + '\r\n' : '';
                if (offerSdp && window.__GAME__ && window.__GAME__.pcm) {
                    window.__GAME__.pcm.acceptOffer(offerSdp).then(answer => {
                        if (sigInput) sigInput.value = answer;
                    }).catch(err => {
                        console.error("Accept offer error:", err);
                    });
                }
            });
        }
```
If `acceptOffer` fails, it prints to the console but does not update any UI status elements.

### Execution Observations
When trying to execute `npx playwright test`, the command timed out waiting for user permission:
```
Encountered error in step execution: Permission prompt for action 'command' on target 'npx playwright test tests/e2e/adversarial_2.test.js' timed out waiting for user response.
```

---

## 2. Logic Chain

1. **LocalStorage Malformation Crash**:
   - `localStorage.getItem('bubble_high_scores')` returns a string.
   - If that string parses to a non-array (e.g. a plain JSON object or string), `JSON.parse` will return it.
   - Since `list` is not an array, functions like `list.some` or `list.sort` are undefined.
   - The game will throw a `TypeError` and crash when rendering high scores or trying to save a high score.

2. **Unbounded High Score Board**:
   - Pushing items to local storage without checking `list.length` or using `.slice(0, 10)` will cause the score array to grow without bound.
   - This breaks standard arcade cabinet top-10 behavior and causes local storage bloat.

3. **Mute Performance Overhead**:
   - `setInterval` schedules notes every 500ms.
   - Inside the callback, `this.isMuted` is not verified.
   - Oscillators and gain nodes are continuously initialized and added to the Audio graph, wasting CPU time and causing potential leaks in the browser audio thread.

4. **Victory Overlay Visual Bug**:
   - Victory overlay (`game-completed-overlay`) and Game Over overlay (`game-over-overlay`) both have `display: flex`.
   - Because they both occupy the entire viewport with the same `z-index`, the browser displays the one defined later in the HTML source (`game-over-overlay`) on top.
   - This displays "Game Over" to players who successfully completed all 3 levels.

5. **Silent Signaling Failures**:
   - Clicking `Accept Client` with a malformed SDP triggers an error in `setRemoteDescription`.
   - The UI doesn't display any error message to the host, resulting in a silent freeze from the host's perspective.

---

## 3. Caveats

- We could not execute the playwright command because the system timed out waiting for user permission on `run_command`.
- Testing behavior was modeled statically by tracing the code lines and creating Playwright tests in `tests/e2e/adversarial_2.test.js` based on identified DOM selectors.

---

## 4. Conclusion

The application has several critical gaps in robustness, performance, and UI styling on victory. 

### Actionable Fixes Proposed

1. **LocalStorage Fix**:
   In `src/ui/Storage.js` (lines 5 and 48), check if `list` is a valid array:
   ```javascript
   list = JSON.parse(localStorage.getItem('bubble_high_scores') || '[]');
   if (!Array.isArray(list)) {
       list = [];
   }
   ```

2. **High Score List Limit Fix**:
   In `src/ui/Storage.js` (inside `saveHighScore`), sort and slice the list before saving:
   ```javascript
   list.sort((a, b) => b.score - a.score);
   list = list.slice(0, 10);
   localStorage.setItem('bubble_high_scores', JSON.stringify(list));
   ```

3. **Mute Sequencer Fix**:
   In `src/game/AudioManager.js` `toggleMute()`:
   ```javascript
   toggleMute() {
       this.isMuted = !this.isMuted;
       try {
           localStorage.setItem('audio_muted', this.isMuted ? 'true' : 'false');
       } catch (e) {}

       if (this.masterGain && this.ctx) {
           this.masterGain.gain.setValueAtTime(this.getVolume(), this.ctx.currentTime);
       }
       if (this.isMuted) {
           this.stopBGM();
       } else {
           this.playMusic();
       }
   }
   ```

4. **Victory Overlay Fix**:
   In both `src/game/Engine.js` (line 241) and `src/game/StageManager.js` (line 178), remove the line that displays `goOverlay`:
   ```javascript
   // Remove this:
   // const goOverlay = document.getElementById('game-over-overlay');
   // if (goOverlay) goOverlay.style.display = 'flex';
   ```

5. **Host Signaling Error Fix**:
   In `src/ui/UIController.js` (inside `btn-accept-client` listener), update host UI if an error is caught:
   ```javascript
   .catch(err => {
       console.error("Accept offer error:", err);
       alert("Failed to accept client offer: Malformed signaling SDP");
   });
   ```

---

## 5. Verification Method

To verify the bugs and fixes, run the following E2E test command:

```bash
npx playwright test tests/e2e/adversarial_2.test.js
```

### Invalidation Conditions:
- The tests should initially fail on the unbounded high score list size, the simultaneous display of victory/game-over overlays, and the active muted sequencer check.
- Applying the proposed fixes should make the tests pass successfully.

# E2E Test Infrastructure Analysis & Design

This document contains the analysis of the testing requirements for Bubble Bobble 3D, the proposed E2E testing framework, and the draft of `TEST_INFRA.md` which includes a detailed inventory of 82 test cases across 4 tiers.

---

## Part 1: E2E Testing Framework & Runner Proposal

### 1. Framework & Runner Selection: Playwright + Node.js
To verify the E2E behavior of a 3D multiplayer HTML5 game built with Three.js and WebRTC, **Playwright** is the recommended framework.
* **Multi-Context Capabilities**: WebRTC multiplayer testing requires two separate players running concurrently. Playwright allows starting multiple independent browser contexts in a single test script. This makes it possible to launch one browser context for the Host player, generate a connection code, spin up a second browser context for the Client player, paste the code, and test real-time state synchronization.
* **Real Browser Environment**: Unlike `jsdom` or mock environments which do not implement WebGL, canvas rendering, layout engines, or actual WebRTC connection routines, Playwright runs real Chromium, Firefox, and Webkit instances.
* **Deterministic White-Box State Inspection**: In addition to standard UI/DOM checks, the game engine will expose a debug hook on the `window` object (e.g., `window.__GAME__`). This allows Playwright to run `page.evaluate()` to query precise internal state variables (like player coordinates, bubble lists, active enemies, and network connection status) for assertion purposes.

### 2. Handling WebGL, WebRTC, and Audio in Headless CI
* **WebGL**: Standard headless browsers often lack GPU acceleration. Playwright handles this by running Chromium with software WebGL rendering flags:
  ```javascript
  const browser = await chromium.launch({
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--ignore-gpu-blocklist'
    ]
  });
  ```
  This guarantees that Three.js will successfully initialize its `WebGLRenderer` and render the canvas inside headless environments (like GitHub Actions, GitLab CI, or local headless test execution) without WebGL errors.
* **WebRTC**: To automate WebRTC testing, Playwright will run Chromium with flags that bypass camera/mic permission prompts and mock media streams:
  ```javascript
  const context = await browser.newContext({
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream'
    ]
  });
  ```
  Since the connection uses an exchange of SDP strings (join codes), Playwright can easily automate copying the host's offer string from the DOM, switching contexts, pasting it into the client's input, copying the client's answer string, switching back to the host, and pasting it. This facilitates a complete offline WebRTC verification loop without external signaling server dependencies.
* **Audio**: Browsers block audio autoplay until a user click occurs. Playwright tests will start by simulating a click on the "Start Game" or menu button to resume the Web Audio Context. Additionally, the `--mute-audio` flag will be passed to Chromium during launch to avoid audio output issues in CI pipelines:
  ```javascript
  const browser = await chromium.launch({
    args: ['--mute-audio']
  });
  ```

### 3. Assertion Strategy
Instead of relying on fragile screenshot diffing (which is prone to false failures due to rendering anti-aliasing differences, coordinate variations, or timing issues in 3D), we will use a **state-driven assertion strategy**.
The game code will expose:
```javascript
window.__GAME__ = {
  engine: engineInstance,
  players: engineInstance.players,       // Array of players with x, y, z, score, lives
  bubbles: engineInstance.bubbles,       // Array of active bubbles with x, y, z, state
  enemies: engineInstance.enemies,       // Array of enemies with x, y, z, state, anger
  stageManager: engineInstance.stageMgr,  // Current stage, layout definition
  audioManager: engineInstance.audioMgr,  // Muted state, current track
  peerConnection: networkController      // WebRTC connection state, synced state
};
```
Playwright scripts will query `window.__GAME__` using `page.evaluate()` to verify correctness.

---

## Part 2: Draft of `TEST_INFRA.md`

Below is the draft of the test infrastructure configuration, feature inventory, methodology, and the complete list of 82 test cases categorized by tier.

```markdown
# Bubble Bobble 3D E2E Test Infrastructure

This document details the E2E testing architecture, test execution methodology, feature inventory, and detailed test cases spanning 4 tiers.

## 1. Test Architecture & Environment Setup

The Bubble Bobble 3D E2E test suite runs on Node.js using Playwright.

### Directory Structure
```
tests/
├── e2e/
│   ├── movement.test.js      # Player movement, wrapping, gravity
│   ├── bubbles.test.js       # Bubble shooting, limits, lifetime
│   ├── enemies.test.js       # Enemy patrolling, AI states, damage
│   ├── scoring.test.js       # Trapping, popping, fruit score sync
│   ├── stages.test.js        # Stage loading, transitions
│   ├── multiplayer.test.js   # WebRTC host/join, sync testing
│   ├── ui_audio.test.js      # Menus, audio mute, high score localStorage
│   ├── combinations.test.js  # Tier 3 cross-feature combinations
│   └── scenarios.test.js     # Tier 4 real-world user scenarios
├── run-tests.js              # Test runner orchestrator (spins up local server & runs Playwright)
└── mocks/
    └── webRTC.mock.js        # Helper script for local peer simulation
```

### Test Runner Initialization (`tests/run-tests.js`)
The test runner performs the following steps:
1. Starts a local Vite development server in the background on port `5173`.
2. Launches Playwright Chromium instances.
3. Executes the test files in `tests/e2e/`.
4. Shuts down the Vite server and writes test results to a report file.

---

## 2. Feature Inventory

The test suite covers the following 7 core features:
1. **Player Movement (MOVE)**: Left/right controls, jumping (gravity, platform landing), dropping through platforms, and screen edge wrap-around (horizontal and vertical).
2. **Bubble Shooting (BUB)**: Spawning bubbles in facing direction, initial horizontal float trajectory, subsequent vertical float phase, bubble lifetime popping, and shooting cooldowns/limits.
3. **Enemy AI (ENE)**: Patrolling platforms, bouncing off vertical walls, platform edge turning or dropping, colliding with and damaging players, and enraged state behaviors.
4. **Popping & Scoring (POP)**: Trapping enemies inside bubbles, player collision triggering pops, spawning fruits, collecting fruits, and score updates with multiplier bonuses.
5. **Stage Transition (STG)**: Detecting stage-clear, loading stage-specific structures/layouts, resetting player/enemy spawn points, and progression to the next levels.
6. **WebRTC Multiplayer (NET)**: Generating join codes, establishing peer connection, syncing coordinates/animations/bubble spawns/enemy positions/scores.
7. **Intro UI, Audio & High Scores (UI)**: Menu click navigation, background loop play/mute, sound effects, and persistent `localStorage` high score ladder.

---

## 3. Test Cases Inventory (82 Test Cases)

### Tier 1: Feature Coverage (35 Test Cases)
Detailed validation of basic feature mechanics under nominal conditions.

#### Feature 1: Player Movement (MOVE)
* **T1_MOVE_01: Walk Left & Right**
  * *Description*: Verify that holding move keys updates the player's position horizontally.
  * *Steps*: Load game, start Single Player, hold `ArrowRight` for 500ms, release, hold `ArrowLeft` for 500ms.
  * *Assertions*: Player `x` increases after moving right; player `x` decreases after moving left. Facing direction matches movement direction.
* **T1_MOVE_02: Jump and Land**
  * *Description*: Verify that pressing jump applies upward force and gravity returns the player to the platform.
  * *Steps*: Load game, press `Space` key.
  * *Assertions*: Player velocity `vy` becomes positive; player `y` increases; player `y` subsequently decreases; player `y` lands back on the initial platform coordinate.
* **T1_MOVE_03: Drop Down Platform**
  * *Description*: Verify that pressing down + jump triggers a drop through thin platforms.
  * *Steps*: Position player on a pass-through platform, hold `ArrowDown` and press `Space`.
  * *Assertions*: Player collision with platform is ignored; player falls through to the platform level below.
* **T1_MOVE_04: Horizontal Wrap-Around**
  * *Description*: Verify player wraps around screen borders horizontally.
  * *Steps*: Move player past the right-most screen boundary.
  * *Assertions*: Player position resets to the left-most edge of the screen, preserving horizontal velocity.
* **T1_MOVE_05: Vertical Wrap-Around**
  * *Description*: Verify player wraps around screen borders vertically.
  * *Steps*: Move player off the bottom screen edge (e.g. falling through a gap at the bottom).
  * *Assertions*: Player position resets to the top edge of the screen, falling downwards.

#### Feature 2: Bubble Shooting (BUB)
* **T1_BUB_01: Bubble Spawn**
  * *Description*: Verify shooting spawns a bubble entity in front of the player.
  * *Steps*: Press `KeyX` (shoot bubble).
  * *Assertions*: A bubble entity is added to the active bubbles array. Its spawn coordinates correspond to the player's facing position.
* **T1_BUB_02: Bubble Float Forward**
  * *Description*: Verify the bubble moves horizontally forward initially.
  * *Steps*: Press `KeyX` and poll bubble position for 500ms.
  * *Assertions*: Bubble `x` changes in the player's facing direction; bubble `y` remains constant during this horizontal velocity phase.
* **T1_BUB_03: Bubble Float Upward**
  * *Description*: Verify bubble floats upward after completing its forward movement.
  * *Steps*: Press `KeyX`, wait 1000ms.
  * *Assertions*: Bubble horizontal velocity decays to zero; vertical velocity becomes positive, and bubble `y` increases.
* **T1_BUB_04: Bubble Lifetime Expiry**
  * *Description*: Verify bubbles pop automatically after their lifespan expires.
  * *Steps*: Press `KeyX`, wait 6000ms (configured lifespan is 5000ms).
  * *Assertions*: Bubble is removed from the active bubbles array.
* **T1_BUB_05: Cooldown Limit**
  * *Description*: Verify player cannot shoot faster than the allowed rate limit.
  * *Steps*: Rapidly press `KeyX` 5 times in 100ms.
  * *Assertions*: Active bubble array size is exactly 1 (subsequent shots ignored due to cooldown).

#### Feature 3: Enemy AI (ENE)
* **T1_ENE_01: Enemy Patrol**
  * *Description*: Verify enemies walk back and forth along platforms.
  * *Steps*: Load game, observe enemy position over 3000ms.
  * *Assertions*: Enemy coordinates `x` change continuously between platform boundaries.
* **T1_ENE_02: Enemy Wall Bounce**
  * *Description*: Verify enemies reverse horizontal direction upon colliding with a vertical wall block.
  * *Steps*: Observe enemy approaching a static stage wall boundary.
  * *Assertions*: On contact with wall, enemy velocity `vx` changes sign, and enemy walks in opposite direction.
* **T1_ENE_03: Enemy Edge Turning**
  * *Description*: Verify patrolling enemies turn around before walking off platform edges (for standard patrol AI).
  * *Steps*: Observe a standard enemy patrolling near a platform edge.
  * *Assertions*: Enemy reverses direction at platform boundaries, preventing them from falling off.
* **T1_ENE_04: Enemy Player Collision**
  * *Description*: Verify enemy collision damages player.
  * *Steps*: Move player into contact with an active patrolling enemy.
  * *Assertions*: Player life counter decrements by 1; player enters blinking "invincibility" state; player is knocked back.
* **T1_ENE_05: Enemy Angry Speedup**
  * *Description*: Verify enemy enters an angry, fast state when time runs out.
  * *Steps*: Load level, wait for level timer (e.g. 30 seconds) to expire.
  * *Assertions*: Enemy state updates to "angry" (visual color changes to red, velocity `vx` multiplier increases).

#### Feature 4: Popping & Scoring (POP)
* **T1_POP_01: Bubble Trapping**
  * *Description*: Verify shooting a bubble at an enemy traps them.
  * *Steps*: Shoot bubble at a nearby enemy.
  * *Assertions*: Enemy entity is removed from patrol state and attached to bubble entity; bubble state changes to "trapped" (visual color changes to green).
* **T1_POP_02: Pop Collision**
  * *Description*: Verify player colliding with trapped bubble pops it.
  * *Steps*: Shoot enemy with bubble, wait for bubble to float up, jump player into the bubble.
  * *Assertions*: Bubble state changes to "popped" and is removed; trapped enemy is marked dead.
* **T1_POP_03: Fruit Spawning**
  * *Description*: Verify popping an enemy spawns a fruit item.
  * *Steps*: Pop a trapped enemy bubble.
  * *Assertions*: A fruit collectible entity spawns at the coordinates of the popped bubble and falls downward due to gravity.
* **T1_POP_04: Fruit Collection**
  * *Description*: Verify collecting fruit increases the player's score.
  * *Steps*: Spawn fruit, walk player into the fruit entity.
  * *Assertions*: Fruit entity is removed; player score increases by the fruit's score value (e.g., 500 points).
* **T1_POP_05: High Value Fruits on Multi-Pop**
  * *Description*: Verify popping multiple enemies at once yields higher score items.
  * *Steps*: Trap 2 enemies in bubbles close to each other, pop them together.
  * *Assertions*: Two fruits of higher score value (e.g. melons instead of apples, giving 2000 points instead of 500) spawn.

#### Feature 5: Stage Transition (STG)
* **T1_STG_01: Stage Clear Detection**
  * *Description*: Verify stage clear triggers when all enemies are dead.
  * *Steps*: Destroy all enemies in Stage 1.
  * *Assertions*: StageManager switches state to "level cleared", pausing normal physics loop.
* **T1_STG_02: Stage Layout Loading**
  * *Description*: Verify Stage 2 layout loads after Stage 1 clears.
  * *Steps*: Defeat all enemies in Stage 1, wait for transition screen to complete.
  * *Assertions*: StageManager level counter is 2; new platform array matches Stage 2's design configuration.
* **T1_STG_03: Position Reset**
  * *Description*: Verify player spawns at level-specific coordinates upon transition.
  * *Steps*: Clear Stage 1.
  * *Assertions*: Player position matches Stage 2's defined start coordinates, and velocities are reset to 0.
* **T1_STG_04: HUD Stage Counter Update**
  * *Description*: Verify HUD displays correct stage number.
  * *Steps*: Transition from Stage 1 to Stage 2.
  * *Assertions*: DOM element representing stage number displays "Stage 2".
* **T1_STG_05: Game Win Screen**
  * *Description*: Verify clearing the final stage shows the game win screen.
  * *Steps*: Defeat all enemies on final stage (Stage 3).
  * *Assertions*: "Game Completed" overlay appears with total score and high-score entry button.

#### Feature 6: WebRTC Multiplayer (NET)
* **T1_NET_01: Host Code Generation**
  * *Description*: Verify host generates a connection code string.
  * *Steps*: Click "Host Game" on Main Menu.
  * *Assertions*: A join code text block is populated in the UI.
* **T1_NET_02: Client Peer Connection**
  * *Description*: Verify peer connection is established using host code.
  * *Steps*: Start Host, copy join code. Start Client, click "Join Game", paste code, click Connect. Copy client answer, paste into host.
  * *Assertions*: WebRTC PeerConnection connectionState changes to "connected" on both Host and Client.
* **T1_NET_03: Player Position Sync**
  * *Description*: Verify players synchronize their movement real-time.
  * *Steps*: Establish P2P. On Host page, move right.
  * *Assertions*: On Client page, the remote player entity position `x` matches host's `x` coordinate.
* **T1_NET_04: Bubble Shooting Sync**
  * *Description*: Verify bubbles shot by one player appear on both screens.
  * *Steps*: Establish P2P. Client presses shoot key.
  * *Assertions*: Both Host and Client have a new active bubble spawned in their game entities array at identical coordinates.
* **T1_NET_05: Enemy Sync on Client**
  * *Description*: Verify Host-controlled enemies sync to Client.
  * *Steps*: Establish P2P. Wait for Host-controlled enemies to patrol.
  * *Assertions*: Client enemy positions continuously match coordinates sent by Host.

#### Feature 7: Intro UI, Audio & High Scores (UI)
* **T1_UI_01: Start Menu Navigation**
  * *Description*: Verify menu buttons display correct screens.
  * *Steps*: Load page, click "High Scores", click "Back", click "Host Game".
  * *Assertions*: Corresponding DOM overlays show/hide; canvas game loop is not active on menus.
* **T1_UI_02: Audio Autoplay and Loop**
  * *Description*: Verify background music plays on game start.
  * *Steps*: Click "Single Player".
  * *Assertions*: Audio Context state is "running"; background audio track is playing.
* **T1_UI_03: Mute Toggle**
  * *Description*: Verify toggle button mutes all audio.
  * *Steps*: Start game, click mute button.
  * *Assertions*: `AudioManager.isMuted` is true; game audio output volume is 0.
* **T1_UI_04: LocalStorage Score Persistence**
  * *Description*: Verify score persists after page reload.
  * *Steps*: Force write high scores to localStorage, reload page, navigate to High Scores.
  * *Assertions*: Score ladder shows the injected scores sorted in descending order.
* **T1_UI_05: High Score Entry UI**
  * *Description*: Verify entering name on game over updates ladder.
  * *Steps*: Trigger Game Over, type "BUB" in name input, click Submit.
  * *Assertions*: High Score view is loaded, and "BUB" with the final score is listed.

---

### Tier 2: Boundary & Corner Cases (35 Test Cases)
Testing limits, extreme inputs, and edge behaviors.

#### Feature 1: Player Movement (MOVE)
* **T2_MOVE_01: Platform Corner Snagging**
  * *Description*: Verify player jumping near platform corner slips smoothly onto the surface instead of getting stuck inside.
  * *Steps*: Align player `x` exactly with a platform edge boundary, jump vertically.
  * *Assertions*: Player is pushed slightly horizontally to resolve collision overlap; player lands on top of the platform successfully.
* **T2_MOVE_02: Jump Key Spam Prevention**
  * *Description*: Verify rapid jump key pressing doesn't allow infinite vertical climbing.
  * *Steps*: Set game tick to run, spam `Space` at 50ms intervals.
  * *Assertions*: Only the first jump is registered; subsequent jump inputs are ignored until the player's y-velocity becomes zero and they land.
* **T2_MOVE_03: Extreme Velocity Wrap-around**
  * *Description*: Verify wrap-around remains accurate under extreme velocities.
  * *Steps*: Teleport player close to left boundary, apply large leftward velocity (`vx = -100`).
  * *Assertions*: Player wraps to right edge and does not clip out-of-bounds or crash the collision system.
* **T2_MOVE_04: Fall-Through Wrap-Around**
  * *Description*: Verify dropping down from the lowest platform correctly wraps player to top of the level.
  * *Steps*: Place player on bottom-most platform, press down + jump.
  * *Assertions*: Player falls off bottom edge, wraps to top, and falls down safely from the ceiling.
* **T2_MOVE_05: Opposing Inputs**
  * *Description*: Verify holding both Left and Right keys simultaneously handles movement gracefully.
  * *Steps*: Press and hold `ArrowLeft` and `ArrowRight` together.
  * *Assertions*: Player horizontal velocity `vx` is 0, or player continues moving in the direction of the key that was pressed last.

#### Feature 2: Bubble Shooting (BUB)
* **T2_BUB_01: Wall-Flush Shooting**
  * *Description*: Verify shooting when standing flush against a wall doesn't spawn bubbles inside or behind the wall.
  * *Steps*: Move player right against a solid vertical wall block, face the wall, and shoot.
  * *Assertions*: Bubble spawns at player mouth and immediately triggers collision with the wall, or slides along it, without getting stuck inside collision boxes.
* **T2_BUB_02: Bubble Limit Lifespan Recycle**
  * *Description*: Verify shooting beyond the maximum active bubbles limit recycles the oldest bubble.
  * *Steps*: Set max bubble limit to 10. Shoot 11 bubbles quickly.
  * *Assertions*: Active bubble array size does not exceed 10; the 1st bubble shot is popped/removed to accommodate the 11th bubble.
* **T2_BUB_03: Bubble Corner Grazing**
  * *Description*: Verify bubbles floating upward slide around platform corners.
  * *Steps*: Spawn bubble directly below a platform edge, let it float vertically.
  * *Assertions*: Bubble `x` is adjusted by collision resolution to slip past the platform corner rather than halting.
* **T2_BUB_04: Bubble Spawn at Wrap Boundary**
  * *Description*: Verify shooting a bubble while player is wrapping screen edge spawns the bubble on the correct side.
  * *Steps*: Position player on wrap border, shoot.
  * *Assertions*: Bubble spawns on the same side the player's visual model is currently rendering.
* **T2_BUB_05: Shooting in High-Speed Fall**
  * *Description*: Verify shooting a bubble while falling at maximum velocity does not cause the bubble to spawn behind the player.
  * *Steps*: Drop player from high platform, shoot bubble mid-fall.
  * *Assertions*: Bubble spawns in front of the player model, avoiding player-bubble self-collision.

#### Feature 3: Enemy AI (ENE)
* **T2_ENE_01: Intersection Push-Out**
  * *Description*: Verify that if an enemy gets spawned inside a platform, it is pushed out to the surface.
  * *Steps*: Teleport enemy entity inside a solid platform collision box.
  * *Assertions*: Physics engine resolves overlap by moving the enemy `y` coordinate to the top of the platform.
* **T2_ENE_02: Patrol on Micro-Platform**
  * *Description*: Verify enemy behaves correctly on a platform smaller than its collision box width.
  * *Steps*: Place enemy on a platform of width 1 unit (enemy width is 1.5 units).
  * *Assertions*: Enemy does not jitter endlessly; it falls off or remains stationary depending on edge behavior code.
* **T2_ENE_03: Bubble Freed Recovery**
  * *Description*: Verify enemy recovers and enters angry mode when not popped from bubble.
  * *Steps*: Trap enemy in bubble, wait for bubble lifetime to expire without player collision.
  * *Assertions*: Bubble pops automatically, enemy is released, enters angry state (velocity increased, red tint active).
* **T2_ENE_04: Simultaneous Player Collision**
  * *Description*: Verify two players hitting same enemy on the same frame both take damage.
  * *Steps*: Position Player A and Player B at the exact same location, move enemy into them.
  * *Assertions*: Both players lose a life; both players enter invincibility state.
* **T2_ENE_05: Enraged Trapped Collision**
  * *Description*: Verify trapping an already angry/enraged enemy works, and they remain angry when freed.
  * *Steps*: Wait for enemy to become angry, shoot with bubble to trap, wait for bubble to pop naturally.
  * *Assertions*: Enemy is trapped successfully; when freed, enemy retains angry speed/visual indicators.

#### Feature 4: Popping & Scoring (POP)
* **T2_POP_01: Out-of-Bounds Pop Coordinate Sync**
  * *Description*: Verify popping an enemy bubble while it wraps screen edges spawns fruit correctly.
  * *Steps*: Pop a trapped bubble exactly at the horizontal wrapping boundary.
  * *Assertions*: Fruit spawns at the wrapped coordinate where the bubble was visually rendering.
* **T2_POP_02: Overlapping Bubble Chain Pop**
  * *Description*: Verify popping overlapping trapped bubbles triggers a chain reaction.
  * *Steps*: Place 3 trapped bubbles at overlapping positions. Collide with 1.
  * *Assertions*: All 3 bubbles pop in the same frame; player is awarded a chain multiplier score.
* **T2_POP_03: Fruit Platform Fall-Through**
  * *Description*: Verify fruit does not fall through solid platforms but passes through pass-through platforms.
  * *Steps*: Spawn fruit above a solid platform, and another above a pass-through platform.
  * *Assertions*: Fruit on solid platform lands on top; fruit on pass-through platform falls through to the floor below.
* **T2_POP_04: Collection During Transition Fade**
  * *Description*: Verify collecting a fruit during the stage transition fade still increments score.
  * *Steps*: Clear last enemy, immediately run into a falling fruit during the fade-out phase.
  * *Assertions*: Score increases in player stats before the state is synchronized to next level.
* **T2_POP_05: Double Collision (Death + Pop)**
  * *Description*: Verify colliding with a trapped enemy bubble and a normal enemy on the same frame pops the bubble and hurts the player.
  * *Steps*: Position a trapped bubble and an active enemy together, run player into them.
  * *Assertions*: Trapped bubble pops (fruit spawns, score awarded), and player loses a life.

#### Feature 5: Stage Transition (STG)
* **T2_STG_01: Simultaneous Clear & Death**
  * *Description*: Verify killing last enemy and losing last life on same frame handles game state gracefully.
  * *Steps*: Shoot bubble at last enemy, enemy is trapped. Player runs into trapped enemy bubble and a normal enemy hazard at the same frame, popping the bubble (stage clear) but losing final life.
  * *Assertions*: Game Over state takes priority, displaying high score entry.
* **T2_STG_02: Malformed Layout Graceful Fail**
  * *Description*: Verify stage manager handles a level layout with missing player spawn coordinates.
  * *Steps*: Force load a custom level layout that lacks player spawn coordinates.
  * *Assertions*: StageManager uses default coordinates `(0, 0, 0)` and logs a warning without crashing.
* **T2_STG_03: Mid-Transition Bubble Cleansing**
  * *Description*: Verify active bubbles are cleared during stage transition.
  * *Steps*: Shoot bubbles, kill last enemy.
  * *Assertions*: All active bubbles are removed from the scene; no bubbles persist into the next stage.
* **T2_STG_04: Host-Client Load Lag**
  * *Description*: Verify game handles Client loading stage slower than Host.
  * *Steps*: Delay Client stage load by 1000ms after Host clears.
  * *Assertions*: Host pauses game loop updates until Client sends "ready_next_stage" confirmation.
* **T2_STG_05: Wrap Border Reset**
  * *Description*: Verify a player wrapping a screen border when stage is cleared spawns correctly.
  * *Steps*: Clear stage while player is mid-wrap.
  * *Assertions*: Player spawn position in the next level is exactly the default stage spawn, not the wrap boundary.

#### Feature 6: WebRTC Multiplayer (NET)
* **T2_NET_01: Malformed Join Code**
  * *Description*: Verify entering a garbage string in join code does not crash the client.
  * *Steps*: Click "Join Game", enter "INVALID_CODE", click Connect.
  * *Assertions*: Connection status displays "Failed to connect", menu remains interactive.
* **T2_NET_02: Lag Spike Interpolation**
  * *Description*: Verify player positions do not teleport jarringly under brief network lag.
  * *Steps*: Establish P2P. Pause network packets for 400ms, then resume.
  * *Assertions*: Other player's model slides smoothly to new position rather than snapping instantly.
* **T2_NET_03: Double Trap Conflict**
  * *Description*: Verify Host resolves when both players hit an enemy with bubbles simultaneously.
  * *Steps*: Host and Client shoot bubbles that collide with the same enemy on the same frame.
  * *Assertions*: Host assigns the trap to the bubble that arrived first according to local tick, syncing this state to the client.
* **T2_NET_04: Mid-Game Disconnection**
  * *Description*: Verify sudden network drop returns players to menu with info.
  * *Steps*: Establish P2P, kill the WebRTC data channel connection on client side.
  * *Assertions*: Both windows display a "Connection lost" overlay with a button to return to the Main Menu.
* **T2_NET_05: Update Rate Throttle**
  * *Description*: Verify network system throttles state update packets to prevent browser lag.
  * *Steps*: Send 200 state updates per second from Host.
  * *Assertions*: Client parses updates at a throttled rate (e.g. 60Hz), discarding stale packets.

#### Feature 7: Intro UI, Audio & High Scores (UI)
* **T2_UI_01: Extreme Name Inputs**
  * *Description*: Verify high-score submission is secure against buffer overflows and XSS.
  * *Steps*: Go to score entry, paste 1000 characters or `<script>alert(1)</script>`, submit.
  * *Assertions*: Name is truncated to 3 characters, HTML tags are sanitized/escaped, score ladder renders safely.
* **T2_UI_02: LocalStorage Quota Exceeded**
  * *Description*: Verify game functions when localStorage is full or disabled.
  * *Steps*: Fill localStorage, trigger high score save.
  * *Assertions*: Application does not crash; it logs error and holds high scores in temporary JS memory.
* **T2_UI_03: Audio Context Blocked**
  * *Description*: Verify game runs without sound if browser blocks audio autoplay.
  * *Steps*: Launch browser with autoplay block, bypass Start Menu click by directly executing single player code.
  * *Assertions*: Audio context is "suspended"; game runs at normal 60fps without throwing JavaScript audio errors.
* **T2_UI_04: Rapid Mute Toggling**
  * *Description*: Verify spamming mute/unmute buttons keeps audio state correct.
  * *Steps*: Click mute button 20 times in 1 second.
  * *Assertions*: Audio state corresponds to the final click state (muted or unmuted) with no overlapping audio play loops.
* **T2_UI_05: Scoring Tie-Breaker**
  * *Description*: Verify ranking for identical high scores.
  * *Steps*: Submit two scores of 10000 points (Name "AAA" and "BBB").
  * *Assertions*: The older score ("AAA") is ranked higher, or they are ordered alphabetically.

---

### Tier 3: Cross-Feature Combinations (10 Test Cases)
Testing complex interactions between multiple systems.

* **T3_COMB_01: Multiplayer Wrap-Around Sync**
  * *Description*: Verify Host and Client wrap around opposite edges of the screen, colliding on the wrap boundary.
  * *Steps*: Host wraps from right-to-left. Client wraps from left-to-right. They collide at the wrap transition point.
  * *Assertions*: Both clients render the collision simultaneously; player collision resolution (push-back) is computed and synchronized.
* **T3_COMB_02: Wrap-Around Bubble Trap**
  * *Description*: Verify a bubble wrapping around horizontal boundaries traps an enemy on the opposite side.
  * *Steps*: Shoot a bubble off the right edge of the screen where an enemy is patrolling near the left edge.
  * *Assertions*: The bubble wraps to the left edge, collides with the enemy, traps them, and floats upward.
* **T3_COMB_03: Score Accumulation & High Score Save**
  * *Description*: Verify multi-stage scores carry over and save.
  * *Steps*: Play through Stage 1 (earn 1000 pts) and Stage 2 (earn 2000 pts). Die on Stage 3, input name "WIN".
  * *Assertions*: Score of 3000 points is saved to localStorage; High score ladder shows "WIN" with 3000 points.
* **T3_COMB_04: Coop Multi-Pop Fruit Sync**
  * *Description*: Verify Client-spawned fruit is collectible by Host with synchronized scores.
  * *Steps*: Host traps Enemy A. Client traps Enemy B. Client pops both. Host walks into spawned fruit.
  * *Assertions*: Both Host and Client HUD scores increase synchronously by correct fruit values.
* **T3_COMB_05: Transition Audio Sync**
  * *Description*: Verify audio transition playing during level change.
  * *Steps*: Defeat last enemy. Level transition starts.
  * *Assertions*: Normal level music stops; "Stage Clear" fanfare plays; when Stage 2 loads, Stage 2 music begins looping.
* **T3_COMB_06: Multiplayer Stage Transition**
  * *Description*: Verify both players transition together when stage is cleared.
  * *Steps*: Client pops the last trapped enemy bubble.
  * *Assertions*: Host and Client screens fade out simultaneously, load Stage 2 layout, reset positions, and resume play together.
* **T3_COMB_07: Jump-Shoot Wrap-Around Physics**
  * *Description*: Verify physics forces on bubbles shot while jump-wrapping.
  * *Steps*: Jump player into vertical wrap-around. Shoot bubble at maximum upward velocity.
  * *Assertions*: Bubble's starting position is resolved with wrap-around logic, and it floats upwards from the correct relative position.
* **T3_COMB_08: Enraged Enemy Player Collision & Death SFX**
  * *Description*: Verify collision with angry enemy plays correct death sound and resets player score combo.
  * *Steps*: Let enemy become enraged, run player into enemy, verify audio triggers and multiplier resets.
  * *Assertions*: Damage/death SFX is played, score multiplier is reset to 1x, player lives decrease.
* **T3_COMB_09: Persistent Score HUD Mute Toggle**
  * *Description*: Verify player can toggle mute during stage transition and score calculations without losing progress.
  * *Steps*: Clear stage, during the score tally screen toggle mute.
  * *Assertions*: Audio is instantly muted, next level loads with muted audio, score tally completes successfully.
* **T3_COMB_10: WebRTC Connection Failure & Single-Player Fallback**
  * *Description*: Verify that if a connection fails, the host can choose to fall back to single-player mode.
  * *Steps*: Host initiates game, client connection times out/fails. Host clicks "Play Offline".
  * *Assertions*: Game starts in single-player mode with default HUD.

---

### Tier 4: Real-World Scenarios (7 Test Cases)
Modeling complete player playthrough journeys and network sessions.

* **T4_SCEN_01: Single Player Full Campaign Run**
  * *Description*: Complete 3 levels, lose a life, win game, save high score, check persistence.
  * *Steps*:
    1. Load game, click Single Player.
    2. Move, jump, shoot bubbles, trap and pop all enemies on Stage 1.
    3. Stage transitions to Stage 2.
    4. On Stage 2, hit an enemy, lose a life. Recover, clear all enemies.
    5. Stage transitions to Stage 3 (final).
    6. Defeat all enemies. Win screen appears.
    7. Enter name "BUB", click submit.
    8. Check high score page.
  * *Assertions*: High score page lists "BUB" with total earned score; localStorage holds the record; no JS errors thrown.
* **T4_SCEN_02: Host-Client Cooperative Campaign**
  * *Description*: Two players establish WebRTC connection, clear Stage 1, sync actions, handle graceful disconnect.
  * *Steps*:
    1. Host creates lobby, gets code.
    2. Client joins lobby with code.
    3. Both spawn in Stage 1.
    4. Host moves left, Client moves right.
    5. Client shoots bubble, traps Enemy A. Host pops it.
    6. Client collects spawned fruit.
    7. They defeat remaining enemies. Stage transitions to Stage 2.
    8. Host simulates browser close / tab termination.
    9. Client observes state.
  * *Assertions*: All movements/spawns/scores sync in real-time. Client displays "Peer disconnected. Returning to menu" overlay when Host leaves.
* **T4_SCEN_03: Bad Connection Sync Recovery**
  * *Description*: Verify players synchronize and recover during high latency, packet loss, and jitter.
  * *Steps*:
    1. Establish P2P multiplayer.
    2. Inject 300ms latency and 10% packet loss on the data channel using WebRTC network conditioning mocks.
    3. Host and Client move, shoot bubbles, and jump.
    4. Disable latency injection.
  * *Assertions*: Player positions converge smoothly (no wild rubber-banding); scores and enemy deaths reconcile correctly.
* **T4_SCEN_04: Stress Test Input Spamming**
  * *Description*: Verify stability of collision and rendering systems under maximum input pressure.
  * *Steps*:
    1. Load Stage 1.
    2. Simulate rapid WASD/Arrow movement, jump, and bubble shooting.
    3. Spawn maximum possible active bubbles (10) and let them collide with platforms.
    4. Keep enemies moving.
  * *Assertions*: Frame rate remains above 55fps; memory usage remains stable; no player or enemy clippings through platforms.
* **T4_SCEN_05: Session Restore & Audio State Mute**
  * *Description*: Verify settings are saved in localStorage, audio context resumes, and scores persist.
  * *Steps*:
    1. Load game, click mute.
    2. Reload page.
    3. Click Single Player.
    4. Earn 5000 points, exit game to Main Menu.
    5. Inspect localStorage.
  * *Assertions*: Muted setting is preserved and active on page load; audio context is resumed muted; high score is correctly recorded.
* **T4_SCEN_06: Host Disconnection Migration**
  * *Description*: Verify client handles host connection loss gracefully mid-play.
  * *Steps*:
    1. Connect Host and Client.
    2. Reach Stage 2.
    3. Break network connection (Host tab crashed/closed).
  * *Assertions*: Client freezes game state, displays connection lost overlay, and allows returning to menu with stats preserved.
* **T4_SCEN_07: Dual Player Score Race**
  * *Description*: Two players compete for fruits in multiplayer, verifying individual scores.
  * *Steps*:
    1. Start co-op session.
    2. Pop trapped enemy bubble.
    3. Fruit spawns. Player A and Player B race to collect it.
    4. Player A touches fruit first.
  * *Assertions*: Player A's score increments; Player B's score remains unchanged; fruit is removed on both screens simultaneously.

```

---

## Part 3: Step-by-Step Implementation Plan for the E2E Test Suite

To roll out the designed test infrastructure, the following sequential steps should be executed by the implementing team:

1. **Setup Dependencies**:
   * Add `@playwright/test` to `devDependencies` in `package.json`.
   * Install Playwright browsers via `npx playwright install chromium`.
2. **Configure Playwright (`playwright.config.js`)**:
   * Create configuration pointing to `tests/e2e/`.
   * Configure a local web server command (`npm run dev`) so Playwright boots Vite automatically before running tests.
   * Enable recording of traces and screenshots on test failure.
3. **Expose Game Hooks**:
   * In `src/main.js` or `src/game/Engine.js`, assign the running engine/game instance to `window.__GAME__` under a development or testing flag.
4. **Implement Tier 1 Tests**:
   * Write tests for basic movement, shooting, enemy patrolling, and scoring in `tests/e2e/`.
   * Use `page.evaluate()` to verify coordinate changes, array lengths, and entity states.
5. **Implement WebRTC P2P Mocking/Automation**:
   * Write a helper in `tests/mocks/` to automate the copying and pasting of connection codes between two Playwright page contexts.
   * Write `tests/e2e/multiplayer.test.js` using this helper.
6. **Implement Tiers 2, 3, and 4**:
   * Write edge case tests (T2), multi-system integration tests (T3), and long-running scenarios (T4).
7. **CI/CD Integration**:
   * Add a test script in `package.json`: `"test:e2e": "playwright test"`.
   * Integrate `xvfb-run` or headless execution in the CI configuration.

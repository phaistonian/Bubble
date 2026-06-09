# Challenge Report — Milestone 3 Implementation

## Challenge Summary

**Overall risk assessment**: HIGH

Milestone 3 implementation introduces custom 3D composite shapes for players and Zen-Chan enemies, glowing bubbles, and basic gameplay mechanics. However, an in-depth code path analysis has revealed several critical physics, AI, and synchronization bugs that break gameplay fidelity, collision accuracy, and multiplayer stability.

---

## Challenges

### [Critical] Challenge 1: Solid Platform Push-Out Warp-through Teleportation Bug
- **Assumption challenged**: Collision push-out math correctly resolves enemy-platform overlaps.
- **Attack scenario**: In `src/main.js` (lines 903-909), when an enemy overlaps a solid platform from below (e.g., when jumping up or walking underneath), the collision resolver triggers:
  ```javascript
  // Solid Platform: ensure they are pushed out to the top of solid platforms when intersecting them from below (T2_ENE_01)
  if (enemy.y < platTop) {
      enemy.y = platTop;
      enemy.vy = 0;
      enemy.isGrounded = true;
  }
  ```
  Since the enemy's bottom (`enemy.y`) is below the top of the platform (`platTop`), this condition is always met upon initial overlap. The enemy is instantly teleported to the top of the solid platform (`enemy.y = platTop`), warping through the platform ceiling.
- **Blast radius**: Complete breakdown of solid platform physics. Enemies cannot be blocked by solid platforms from below; they will teleport through them.
- **Mitigation**: Implement proper vertical resolution that checks the direction of entry (or uses relative velocities / previous coordinates) to enforce head bumps (ceiling collisions) rather than teleportation.

### [High] Challenge 2: Enemy Patrol Turn Cooldown Causes Fall-off on Narrow Platforms
- **Assumption challenged**: Turn cooldown prevents micro-platform jittering while preserving patrol behavior.
- **Attack scenario**: In `src/main.js` (lines 928-941), a `turnCooldown` of `0.5s` is applied to prevent jittering:
  ```javascript
  if (!enemy.turnCooldown || enemy.turnCooldown <= 0) {
      if (enemy.vx < 0 && (enemy.x - platLeft) < 0.35) { ... }
      else if (enemy.vx > 0 && (platRight - enemy.x) < 0.35) { ... }
      if (reversed) { enemy.turnCooldown = 0.5; }
  }
  ```
  On a micro-platform of width $W \le 1.7$ (or $W \le 3.2$ when angry), an enemy that reverses at one edge will reach the opposite edge before the `turnCooldown` of 0.5s has elapsed (at calm speed $2.0$, traveling $1.0$ unit takes only $0.5$s; at angry speed $5.0$, it takes $0.2$s). Since `turnCooldown` is still active, the edge check is skipped, and the enemy walks off the platform.
- **Blast radius**: Enemies cannot stay on narrow platforms and will fall off immediately after their first turn.
- **Mitigation**: Store turn direction history or use edge-specific cooldowns (e.g., `leftTurnCooldown` and `rightTurnCooldown`) rather than a global `turnCooldown` that blocks all turning.

### [High] Challenge 3: Multiplayer State Desynchronization
- **Assumption challenged**: Client actions are fully replicated and synchronized.
- **Attack scenario**: Client bubble shooting and bubble popping are completely local and never broadcasted to the host. When the client pops a bubble and sets an enemy `isDead = true`, the host (which acts as the authority and does not simulate client bubbles) continues simulating the enemy as alive. The host's next `state_update` message overwrites the client's state, instantly resurrecting the dead enemy on the client's screen.
- **Blast radius**: WebRTC multiplayer gameplay is broken for the client, causing severe visual and gameplay desynchronization.
- **Mitigation**: Implement message channels for bubble spawning and popping from the client to the host, or run all physics simulation exclusively on the host and replicate all entities down to the client.

### [Medium] Challenge 4: Post-Level-Clear Fruit Collectible Lockout
- **Assumption challenged**: Fruit collection during transition fade allows players to gather remaining rewards.
- **Attack scenario**: Once the last enemy dies, the state becomes `'level cleared'`, which freezes player controls and movement. If a bubble is popped far from the player, the fruit is spawned far away. Because the player is frozen, they cannot walk to collect the fruit. The fruit is then discarded when the next level loads.
- **Blast radius**: Players are locked out of collecting fruits spawned far away from their ending positions, losing potential score points.
- **Mitigation**: Do not freeze player movement entirely during the level transition, or automatically collect all active collectibles when the stage transitions.

### [Low] Challenge 5: GPU Memory Leakage in Meshes and Materials
- **Assumption challenged**: StageManager, Player, and Enemy clean up resources cleanly on destruction.
- **Attack scenario**: `StageManager.clearStage()`, `Player.destroy()`, and `Enemy.destroy()` remove the respective meshes from the scene, but fail to call `.dispose()` on their geometries, materials, or textures.
- **Blast radius**: Gradual memory leak of GPU resources across stage loads and game restarts, eventually leading to performance degradation or browser crashes.
- **Mitigation**: Call `.dispose()` on all geometries and materials of child meshes when disposing of game entities.

---

## Stress Test Results

- **Shooting bubbles at screen boundary** → Bubble wraps on first update, but is initialized outside boundaries for 1 frame → **PASS (with visual jitter on wrap)**
- **Zen-Chan patrol on micro-platform (width 1)** → Enemy turns at one edge, moves to other edge, cooldown blocks turn, walks off platform → **FAIL (patrol stability broken)**
- **Enemy hitting solid platform from below** → Instantly teleports to top of platform → **FAIL (collision physics broken)**
- **Bubble popping chain at wrap boundary** → Popping propagates correctly using wrapped distance formulas → **PASS**
- **Fruit collection during level transition** → Collection works if fruit lands directly on frozen player, but player cannot move to collect distant fruits → **FAIL (design flaw)**

---

## Unchallenged Areas

- **Audio playback and controls** — Out of scope for this milestone validation phase.
- **WebRTC network latency simulation** — Not challenged due to local environment restrictions.

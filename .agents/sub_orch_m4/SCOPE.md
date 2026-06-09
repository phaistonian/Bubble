# Scope: Milestone 4 — Trapping & Scoring

## Architecture
This milestone implements:
- **Bubble popping cascades & pop multipliers**: Popping a trapped bubble triggers adjacent bubbles to pop within a radius (1.5 units) using wrapped coordinate distances. Pop scores scale with the size of the pop chain (e.g. 100 for single, 1000 * chain_length for chain pop).
- **Fruit spawning & collection**: Fruit collectibles (apples, cherries, melons) spawn at the coordinates of popped trapped enemy bubbles (using wrapped boundaries). Player collision with fruits increments score. Ensure correct collision detection during stage transitions.
- **Stage progression & victory/game-over screens**: Detect when all enemies are dead. Transition from 'playing' to 'level cleared', clear active bubbles, increment stage counter in HUD, and load next stage layout (resetting player coordinates). If all stages (1, 2, 3) are cleared, show the victory overlay. If player's lives reach 0, show the game over overlay.
- **Persistent high scores**: Save high scores to `localStorage` and retrieve/render them on the High Scores overlay menu.

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | M4.1: Exploration | Explore codebase, check current implementation of scoring and stages, run initial tests | None | DONE |
| 2 | M4.2: Cascades & Multipliers | Bubble popping cascade reactions within 1.5 units, wrapped distance check, pop multipliers | M4.1 | DONE |
| 3 | M4.3: Fruits | Fruit spawning, visuals, wrapped coords, collection logic, score increment | M4.2 | DONE |
| 4 | M4.4: Stage Progression & Overlays | Level clear transition, clearing bubbles, loading stage layouts, victory/game-over screens | M4.3 | DONE |
| 5 | M4.5: High Scores | LocalStorage saving, High Scores table UI rendering | M4.4 | DONE |
| 6 | M4.6: Verification & Audit | E2E Playwright verification (scoring.test.js & stages.test.js) and forensic audit | M4.5 | DONE |

## Interface Contracts
### Bubble popping cascades
- Radius: 1.5 units, utilizing wrapped distance check.
- Score increment: 100 for single pop, 1000 * length for chain pops.

### Collectible / Fruit Spawning
- Spawn at popped enemy position.
- Wrap boundaries logic in Physics.

### Stage progression
- Stages: Stage 1, Stage 2, Stage 3.
- Next stage resets player coordinates.

# Scope: Milestone 3 — Bubbles & Enemies

## Architecture
This milestone implements:
- **Bubble shooting & float mechanics**: Firing, horizontal transition to vertical rise, wrap-around, and custom materials.
- **Enemy Patrol AI (Zen-Chan)**: Patrol movement, bouncing off walls/viewport limits, reversing direction at platform edges to prevent falling off, damaging the player, and custom visuals.
- **Bubble-Enemy Interactions**: Trapping enemies, automatic bubble pop/recovery to enraged state upon age expiration, and manual player pops triggering fruits.

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | M3.1: Exploration | Explore codebase, identify existing states, run initial tests | None | DONE |
| 2 | M3.2: Bubble Implementation | Firing, physics transitions, horizontal ranges, glowing material | M3.1 | DONE |
| 3 | M3.3: Enemy Patrol AI | Zen-Chan visual style, edge turning, wall bounces, player collision | M3.2 | DONE |
| 4 | M3.4: Trap & Recovery | Capture mechanics, pop cascade, age expiry, angry speedup, recovery | M3.3 | DONE |
| 5 | M3.5: Verification & Audit | Playwright tests verification, forensic audit check | M3.4 | DONE |

## Interface Contracts
### Player ↔ Bubble
- `spawnBubble()`: Spawn bubble in front of the player's facing direction.
- `spawnBubbleAt(x, y, facing)`: Create a bubble at specific coordinates.
- `bubbles`: Array of active bubbles in the game loop.

### Enemy ↔ Bubble
- `trapEnemy(enemy)`: Attach enemy to the bubble's position, set states.
- `popBubble(bubble)`: Handle bubble pop cascade, spawn fruits, mark enemy dead.
- Trapped enemy recovery: Free trapped enemy after bubble lifetime expires (5 seconds), setting enraged state.

### Enemy ↔ Player
- Player damage on collision, invincibility frames activation, and knockback.

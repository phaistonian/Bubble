# Scope: Milestone 6 (UI & Audio Polish)

## Architecture
- **src/ui/UIController.js**: Manages DOM overlays (Menus, HUD, High Scores)
- **src/ui/Storage.js**: LocalStorage wrapper for high-score ladder
- **src/game/AudioManager.js**: Sound effects and music controller
- **src/game/Renderer.js** / **Player.js** / **Enemy.js** / **Collectible.js**: 3D mesh rendering, styling, lighting, shadows, and particles.

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | M6.1 Graphics Overhaul | Round, cute Bub/Bob/Zen-Chan models, glowing bubbles, fruits | None | DONE |
| 2 | M6.2 Lighting & Shadows | Light sources, shadows setup on actors | M6.1 | DONE |
| 3 | M6.3 Particles & Pops | Pop bursts, sparkling stars, defeat fragments | M6.1 | DONE |
| 4 | M6.4 Audio & UI Polish | Theme loop, SFX, mute, styled start/join menu, game-over, HUD, and high-scores | M6.2, M6.3 | DONE |
| 5 | M6.5 E2E Verification & Audit | Pass ui_audio.test.js and obtain CLEAN verdict from Forensic Auditor | M6.4 | DONE |

## Interface Contracts

### 1. Audio Manager Interface
- `playMusic(trackName)`: Starts loop background music.
- `stopMusic()`: Stops playing music.
- `playSound(effectName)`: Plays a single sound effect (e.g. shoot, pop, jump).
- `toggleMute()`: Mutes/unmutes all sounds.
- `getVolume()`: Returns current volume level (0 when muted).
- `isMuted`: Boolean flag for mute status.
- `bgMusic`: Howl or other audio player object with a `.playing()` method returning boolean.
- `context`: AudioContext object with a `.state` property ('running' or 'suspended').
- `mockBlockedAutoplay()`: Sets up mock to simulate blocked autoplay state (for E2E tests).

### 2. High Score Storage Interface
- `saveHighScore(name, score)`: Saves score to localStorage. Sanitizes name to 3 alphanumeric/uppercase characters.
- `getHighScores()`: Retrieves list of high scores, sorted descending (alphabetical tie-breaker).
- `highScoresTempMemory`: In-memory array fallback if localStorage quota exceeded.

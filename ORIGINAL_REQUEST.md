# Original User Request

## Initial Request — 2026-06-08T15:47:14Z

A fully playable modern 3D version of the classic arcade platformer Bubble Bobble built using Three.js and HTML5. Players control green and blue dinosaurs (Bub and Bob) who shoot bubbles to trap enemies and pop them to progress. It features real-time peer-to-peer multiplayer using WebRTC, 3D graphics, sound effects/music, and a persistent high-score ladder.

Working directory: `/Users/gp/www/Bubble`
Integrity mode: development

## Requirements

### R1. 3D Platformer & Bubble Mechanics
- **Player Movement**: 3D control of dinosaur character (move left/right, jump, drop down platforms).
- **Bubble Shooting**: Shoot bubbles that float forward, trap enemies on contact, and float upward.
- **Popping Mechanics**: Collision detection for popping trapped enemies by running into them, triggering score items (fruits).
- **Stages**: A set of stages matching classic Bubble Bobble layouts (platforms, wrap-around screen edges where falling off the bottom wraps to the top, etc.) with progressive difficulty.
- **Enemies**: Moving enemies that patrol platforms, bounce off walls, and can trap or hurt the player.

### R2. WebRTC Peer-to-Peer Multiplayer
- **Connection**: Host/Join system using WebRTC (sharing connection string or using a public signal server/broker) for 2-player co-op play.
- **Synchronization**: Sync player coordinates, animations, bubble states, enemy positions, popped states, and scores in real-time.

### R3. Audio & UI Polish
- **Intro Screen**: Sleek 3D/2.5D start screen with options for Single Player, Host Game, Join Game, and High Scores.
- **Music & Sound**: Background loop music (classic Bubble Bobble theme or modern remix) and sound effects for shooting, trapping, popping, jumping, and game over.
- **Score System & Persistence**: High-score ladder displaying top scores, saved locally via localStorage.

## Verification Plan

### Automated Tests
- Run a headless browser test (e.g., via Playwright or a node validation script) to verify that the application builds and serves successfully, loads the Three.js canvas, and runs without uncaught JavaScript exceptions.

### Manual Verification
- Visual inspection of the 3D stage rendering and character movement.
- Verify bubble shoot, trap, pop loop, and level progression.
- Verify WebRTC peer connection by opening two browser instances, establishing a connection, and validating real-time synchronization.

## Acceptance Criteria

### Core Game Loop
- [ ] Game loads and initializes a 3D canvas rendering using Three.js with zero console errors.
- [ ] Keyboard inputs (arrow keys/WASD/Space) control player character movement and bubble shooting.
- [ ] Trapping an enemy in a bubble, popping it, and collecting fruit increases the player's score.
- [ ] Defeating all enemies on a screen automatically transitions the player to the next stage.
- [ ] Player losing all lives displays a Game Over screen and allows entering name for the high-score list.

### Multiplayer
- [ ] UI allows hosting a game (generating join code/link) and joining a game.
- [ ] A WebRTC peer connection can be established between two browser windows/tabs.
- [ ] Both players are visible on screen, and movement/actions (shooting, popping) are synchronized across peers.

### UI & Audio
- [ ] Background music plays on game start (following browser user-interaction rules) and can be muted.
- [ ] High-score ladder reads/writes to `localStorage` and persists across page refreshes.

## Follow-up — 2026-06-08T17:11:48Z

The user expects the game to look and play like the classic Bubble Bobble (as shown in the classic arcade reference: green dinosaur Bub, blue dinosaur Bob, purple wind-up Zen-Chan enemies with pink shoes and blue bows, green/yellow glowing bubbles, and the classic yellow/pink patterned platforms) rather than just simple placeholder 'random boxes' or basic color shapes. 

Ensure that all 3D models in Three.js are crafted beautifully (using groups of primitive shapes like spheres/cylinders/boxes styled to look like the characters, custom materials, or detailed pixel/voxel style geometry) to represent the authentic retro look of Bubble Bobble characters, enemies, bubbles, and stages. DO NOT use plain colored boxes as the final visuals. Make sure the platforms use the iconic checkered yellow/pink pattern, and enemies are recognizable (like the wind-up Zen-Chan).

## Follow-up — 2026-06-08T17:12:02Z

Additional confirmation from the user: The high-fidelity retro 3D styling must apply to all game elements including all enemies (Zen-Chan, etc.), bubbles, fruits/items, and levels. Ensure none of these are left as simple boxes or basic placeholders in the final build.

## Follow-up — 2026-06-08T17:12:07Z

Final clarification: The target is to make the game "as close to the original arcade version as possible, but in 3D". This includes matching the character movement speeds, jumping gravity, bubble shooting range/speed, enemy behavior (patrolling, wall bounces, trapping), score item drops, levels layout, background music, sound effects, and general arcade feel, but beautifully rendered in 3D. Keep this top of mind during the implementation of Milestones 3, 4, and 5!

## Follow-up — 2026-06-08T17:25:38Z

CRITICAL DIRECTIVE: The user has emphasized that the final game must feel like a COMPLETE, fully polished game—in terms of gameplay, mechanics, and visuals. It cannot feel like a rough prototype or bare-minimum draft.

To meet this standard, the team must prioritize:
1. Visual Polish: Use smooth animations, lighting, shadows, and glowing effects for bubbles. Add particle effects (e.g. sparkling stars or popping fragments) when bubbles pop or enemies are defeated. The stages, menus, and HUD must look cohesive and arcade-accurate (classic yellow/pink checker pattern, clean typography).
2. Gameplay feel: Ensure tight, responsive controls, smooth collision resolution, natural jump arcs, and clear audio feedback (proper retro music loops, distinct popping, jumping, and defeat sound effects).
3. Menus & UI: The intro screen, host/join multiplayer screens, and game over screens must be fully styled, clean, and professional.

Do not leave any feature half-baked or visually basic. Please ensure this standard of polish is carried out through all subsequent milestones!

## Follow-up — 2026-06-08T17:43:40Z

Hello, we noticed a network timeout error occurred in your execution environment. Are you still running and proceeding with Milestone 3 (Bubbles & Enemy AI)? Please provide a status update.

## Follow-up — 2026-06-08T20:19:51Z

CRITICAL BUG REPORT & GRAPHICS DIRECTIVE from the user:

1. Bubble-Enemy Trapping Bug: Players cannot trap enemies because the bubble flies above the collision threshold. Specifically, in `src/game/Engine.js` (around line 975), you check `const dy = b.y - enemy.y;` and require `Math.abs(dy) < 0.8`. However, the bubble is spawned at `player.y + 0.8` (the player's vertical center), while `enemy.y` represents the bottom of the enemy grounded on the platform. Therefore, `b.y - enemy.y` is naturally around 0.8, meaning the `< 0.8` check fails and the bubble passes over the enemy without trapping them.
   - FIX: Change the collision detection to compare vertical centers: `Math.abs(b.y - (enemy.y + enemy.height / 2)) < 0.9` (or simply increase the `dy` threshold to `< 1.2` or `< 1.4`) so that horizontal bubble shots reliably trap enemies.

2. Graphics Overhaul (Milestone 6): The user reiterates that the characters look too much like "random boxes" and not enough like the original game. As you move into Milestone 6 (Polish), redesign the 3D models for Bub, Bob, and Zen-Chan to be rounded, cute, and high-fidelity (using rounded shapes like spheres, capsules, and cylinders with smooth shading, or custom textured canvas maps) to look like the authentic arcade sprites.

Implement the trapping collision fix immediately and propagate the graphics overhaul instructions to the polish track.



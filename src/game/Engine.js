import * as THREE from 'three';
import { Renderer } from './Renderer.js';
import { Player } from './Player.js';
import { StageManager } from './StageManager.js';
import { Physics } from './Physics.js';
import { Bubble } from './Bubble.js';
import { Enemy } from './Enemy.js';
import { Collectible } from './Collectible.js';
import { AudioManager } from './AudioManager.js';
import { UIController } from '../ui/UIController.js';
import { Storage } from '../ui/Storage.js';
import { PeerConnectionManager } from '../network/PeerConnection.js';
import { SyncManager } from '../network/SyncManager.js';
import { ParticleManager } from './ParticleManager.js';

export class Engine {
    constructor() {
        this.rendererInstance = null;
        this.player = null;
        this.stageManager = null;
        this.audioManager = null;
        this.uiController = null;
        this.clock = new THREE.Clock();
        this.animationFrameId = null;
        this.keysPressed = {};
        this.lastShootTime = -1000;
        this.syncChannel = new BroadcastChannel('bubble_bobble_sync_channel');

        // State variables to be exposed via __GAME__
        this._score = 0;
        this._scoreMultiplier = 1;
        this._levelTimer = 60;
        this._mode = 'single_player';
        this._enemies = [];
        this._bubbles = [];
        this._fruits = [];
        
        this.player2 = null;
        this.remotePlayer = { x: 0, y: 0, z: 0, targetX: 0, targetY: 0, height: 1.6, mesh: null };
        this.highScoresTempMemory = [];
        this.maxBubbles = 6;
        this._projectiles = [];
        this._playerBuffs = { speed: 0, range: 0, rapid: 0, jump: 0, invincible: 0 };

        this.pcm = new PeerConnectionManager();
        this.syncManager = new SyncManager();
        this.syncManager.setPeerConnectionManager(this.pcm);

        this.initialized = false;
        
        this._frameBudget = 16;
        this._frameStartTime = 0;
        this._frameOverBudget = 0;
        this._skipExpensiveOps = false;
    }

    init() {
        try {
            this.rendererInstance = new Renderer();
            this.audioManager = new AudioManager();
            this.uiController = new UIController();
            this.particleManager = new ParticleManager(this.rendererInstance.scene);

            // Set up main player & stage
            this.player = new Player(16, 6, 0, this.rendererInstance.scene);
            this.stageManager = new StageManager(this.rendererInstance.scene);

            this._enemies = [];
            this.spawnEnemiesForStage(1);

            // UI Listeners
            this.uiController.setupUINav(this.player, this.stageManager);

            // Global Game API
            this.setupGlobalGameState();

            // Load Stage 1 layout immediately
            this.stageManager.loadLayout(this.stageManager.stageLayouts[1], this.player);

            // Event listeners
            window.addEventListener('keydown', this.handleKeyDown.bind(this));
            window.addEventListener('keyup', this.handleKeyUp.bind(this));
            
            const disconnectHandler = () => {
                if (this._mode === 'multiplayer_host' || this._mode === 'multiplayer_client') {
                    if (this.pcm) {
                        this.pcm.handleDisconnect();
                    }
                    this.syncChannel.postMessage({ type: 'disconnect' });
                }
            };
            window.addEventListener('beforeunload', disconnectHandler);
            window.addEventListener('unload', disconnectHandler);

            this.syncChannel.onmessage = this.handleSyncMessage.bind(this);

            this.initialized = true;

            // Setup __THREE_APP__ for tests
            window.__THREE_APP__ = {
                scene: this.rendererInstance.scene,
                camera: this.rendererInstance.camera,
                renderer: this.rendererInstance.renderer,
                testMesh: this.rendererInstance.testMesh,
                clock: this.clock,
                animationFrameId: null,
                initialized: true
            };

            // Start loop
            this.animate('init');

            if (this.audioManager) {
                this.audioManager.playIntroMusic();
            }

            console.log("Three.js Engine successfully initialized via Engine class.");
        } catch (error) {
            this.handleInitError(error);
        }
    }

    handleInitError(error) {
        console.error("Game Initialization Failed:", error);
        const errorOverlay = document.createElement('div');
        errorOverlay.id = 'init-error-overlay';
        errorOverlay.style.position = 'fixed';
        errorOverlay.style.top = '0';
        errorOverlay.style.left = '0';
        errorOverlay.style.width = '100vw';
        errorOverlay.style.height = '100vh';
        errorOverlay.style.backgroundColor = 'rgba(15, 23, 42, 0.9)';
        errorOverlay.style.color = '#ef4444';
        errorOverlay.style.fontFamily = 'monospace';
        errorOverlay.style.display = 'flex';
        errorOverlay.style.flexDirection = 'column';
        errorOverlay.style.justifyContent = 'center';
        errorOverlay.style.alignItems = 'center';
        errorOverlay.style.textAlign = 'center';
        errorOverlay.style.padding = '20px';
        errorOverlay.style.zIndex = '9999';

        errorOverlay.innerHTML = `
            <h1 style="margin-bottom: 15px; font-size: 24px;">Initialization Error</h1>
            <p style="margin-bottom: 20px; font-size: 16px; color: #cbd5e1;">
                Failed to set up 3D graphics rendering context.
            </p>
            <pre style="background: #1e293b; padding: 15px; border-radius: 5px; color: #f87171; overflow-x: auto; max-width: 80%;">
    ${error.message || error}
            </pre>
        `;
        document.body.appendChild(errorOverlay);
    }

    setupGlobalGameState() {
        const self = this;
        const gameAPI = {
            player: self.player,
            player1: self.player,
            get player2() { return self.player2; },
            set player2(val) { self.player2 = val; },
            get remotePlayer() { return self.remotePlayer; },
            set remotePlayer(val) { self.remotePlayer = val; },
            world: {
                width: 32,
                height: 18,
                get platforms() { return self.stageManager.platforms; }
            },
            stageManager: self.stageManager,
            uiController: self.uiController,

            get score() { return self._score; },
            set score(val) { self._score = val; },

            get scoreMultiplier() { return self._scoreMultiplier; },
            set scoreMultiplier(val) { self._scoreMultiplier = val; },

            get levelTimer() { return self._levelTimer; },
            set levelTimer(val) { self._levelTimer = val; },

            get mode() { return self._mode; },
            set mode(val) { self._mode = val; },

            get enemies() { return self._enemies; },
            set enemies(val) { self._enemies = val; },

            get bubbles() { return self._bubbles; },
            set bubbles(val) { self._bubbles = val; },

            get fruits() { return self._fruits; },
            set fruits(val) { self._fruits = val; },

            maxBubbles: self.maxBubbles,

            get stageState() { return self.stageManager.state; },
            set stageState(val) { self.stageManager.state = val; },

            get fps() { return 60; },

            checkStageClear: () => {
                const allDead = self._enemies.length > 0 && self._enemies.every(e => e.isDead);
                if (allDead) {
                    self.stageManager.state = 'level cleared';
                    if (self.audioManager) {
                        self.audioManager.bgMusicPlaying = false;
                        self.audioManager.fanfarePlaying = true;
                        self.audioManager.playSound('stageclear');
                    }
                    if (self.rendererInstance && self.rendererInstance.triggerStageClear) {
                        self.rendererInstance.triggerStageClear();
                    }
                    self._bubbles.forEach(b => { if (b.mesh) self.rendererInstance.scene.remove(b.mesh); });
                    self._bubbles.length = 0;

                    if (self._mode === 'multiplayer_host') {
                        gameAPI.multiplayer.waitingForClientReady = true;
                        if (self.pcm && self.pcm.dataChannel) {
                            self.pcm.send(JSON.stringify({ type: 'stage_clear', stage: self.stageManager.currentStage }));
                        }
                        return;
                    }

                    setTimeout(() => {
                        if (self.stageManager.state === 'level cleared') {
                            gameAPI.transitionToNextStage();
                        }
                    }, 1800);
                }
            },

            handleStageClear: (stageIndex) => {
                const targetStage = stageIndex !== undefined ? stageIndex : 1;
                if (targetStage < self.stageManager.currentStage || self.stageManager.state === 'level cleared') {
                    return;
                }
                self.stageManager.state = 'level cleared';
                if (self.audioManager) {
                    self.audioManager.bgMusicPlaying = false;
                    self.audioManager.fanfarePlaying = true;
                }
                self._bubbles.forEach(b => { if (b.mesh) self.rendererInstance.scene.remove(b.mesh); });
                self._bubbles.length = 0;

                setTimeout(() => {
                    if (self.stageManager.state === 'level cleared') {
                        gameAPI.transitionToNextStage();
                    }
                }, 1800);
            },

            transitionToNextStage: () => {
                self.stageManager.currentStage++;
                self._lastHostTransitionedStage = self.stageManager.currentStage;
                if (self.audioManager) {
                    self.audioManager.bgMusicPlaying = true;
                    self.audioManager.fanfarePlaying = false;
                }
                if (self.rendererInstance && self.rendererInstance.triggerStageStart) {
                    self.rendererInstance.triggerStageStart();
                }
                const layoutIndex = ((self.stageManager.currentStage - 1) % 10) + 1;
                const layout = self.stageManager.stageLayouts[layoutIndex];
                if (layout) {
                    self.stageManager.loadLayout(layout, self.player);
                    self._enemies.forEach(e => {
                        e.isDead = false;
                        e.isAngry = false;
                        e.isTrapped = false;
                        e.trappedByBubble = null;
                        e.destroy();
                    });
                    self.spawnEnemiesForStage(self.stageManager.currentStage);
                }
                self._bubbles.forEach(b => { if (b.mesh) self.rendererInstance.scene.remove(b.mesh); });
                self._bubbles.length = 0;
                self._fruits.forEach(f => { if (f.mesh) self.rendererInstance.scene.remove(f.mesh); });
                self._fruits.length = 0;
                if (self.particleManager) {
                    self.particleManager.clear();
                }
                self._levelTimer = 60;
                self.uiController.updateHUD();
                if (self._mode === 'multiplayer_client' && self.pcm && self.pcm.dataChannel) {
                    self.pcm.send(JSON.stringify({ type: 'client_ready' }));
                }
            },

            handleClientReady: () => {
                if (gameAPI.multiplayer.waitingForClientReady) {
                    gameAPI.multiplayer.waitingForClientReady = false;
                    gameAPI.transitionToNextStage();
                }
            },

            updateGameState: () => {
                if (self.player && self.player.lives <= 0) {
                    if (self.audioManager) {
                        self.audioManager.stopAllMusic();
                    }
                    const goOverlay = document.getElementById('game-over-overlay');
                    if (goOverlay && goOverlay.style.display !== 'flex') {
                        goOverlay.style.display = 'flex';
                        goOverlay.style.pointerEvents = 'auto';
                        const scoreInput = document.getElementById('score-name-input');
                        const scoreSubmit = document.getElementById('btn-score-submit');
                        const btnRestart = document.getElementById('btn-gameover-restart');
                        if (scoreInput) {
                            scoreInput.value = '';
                            scoreInput.style.pointerEvents = 'auto';
                        }
                        if (scoreSubmit) {
                            scoreSubmit.style.pointerEvents = 'auto';
                        }
                        if (btnRestart) {
                            btnRestart.style.pointerEvents = 'auto';
                        }
                    }
                }
            },

            startGame: () => {
                self.player.lives = 3;
                self.player.isInvincible = false;
                self.player.invincibilityTimer = 0;

                self.stageManager.currentStage = 1;
                self.stageManager.loadLayout(self.stageManager.stageLayouts[1], self.player);

                self._score = 0;
                self._scoreMultiplier = 1;
                self._levelTimer = 60;
                self._playerBuffs = { speed: 0, range: 0, rapid: 0, jump: 0, invincible: 0 };
                
                if (self.audioManager) {
                    self.audioManager.bgMusicPlaying = true;
                    self.audioManager.fanfarePlaying = false;
                }
                if (self.rendererInstance && self.rendererInstance.triggerStageStart) {
                    self.rendererInstance.triggerStageStart();
                }

                self._enemies.forEach(e => e.destroy());
                self.spawnEnemiesForStage(self.stageManager.currentStage);

                self._bubbles.forEach(b => { if (b.mesh) self.rendererInstance.scene.remove(b.mesh); });
                self._bubbles.length = 0;
                self._fruits.forEach(f => { if (f.mesh) self.rendererInstance.scene.remove(f.mesh); });
                self._fruits.length = 0;
                self._projectiles.forEach(p => { if (p.mesh) self.rendererInstance.scene.remove(p.mesh); });
                self._projectiles.length = 0;

                if (self.particleManager) {
                    self.particleManager.clear();
                }

                if (self.player2) {
                    self.player2.destroy();
                    self.player2 = null;
                }

                const overlays = document.querySelectorAll('.overlay');
                overlays.forEach(o => o.style.display = 'none');
                const hud = document.getElementById('hud-container');
                if (hud) hud.style.display = 'flex';
                self.uiController.updateHUD();
            },

            exitToMainMenu: () => {
                if (self._score > 0) {
                    gameAPI.saveHighScore('AAA', self._score);
                }
                const hud = document.getElementById('hud-container');
                if (hud) hud.style.display = 'none';
                const mainOverlay = document.getElementById('main-menu-overlay');
                if (mainOverlay) mainOverlay.style.display = 'flex';
                
                self.stageManager.clearStage();
                self._enemies.forEach(e => e.destroy());
                self._enemies = [];
                self._bubbles.forEach(b => { if (b.mesh) self.rendererInstance.scene.remove(b.mesh); });
                self._bubbles.length = 0;
                self._fruits.forEach(f => { if (f.mesh) self.rendererInstance.scene.remove(f.mesh); });
                self._fruits.length = 0;
                self._projectiles.forEach(p => { if (p.mesh) self.rendererInstance.scene.remove(p.mesh); });
                self._projectiles.length = 0;
                if (self.particleManager) {
                    self.particleManager.clear();
                }
                if (self.audioManager) {
                    self.audioManager.stopAllMusic();
                    self.audioManager.playIntroMusic();
                }
            },

            triggerGameOver: () => {
                const goOverlay = document.getElementById('game-over-overlay');
                if (goOverlay) {
                    goOverlay.style.display = 'flex';
                    const scoreInput = document.getElementById('score-name-input');
                    const scoreSubmit = document.getElementById('btn-score-submit');
                    const btnRestart = document.getElementById('btn-gameover-restart');
                    if (scoreInput && scoreSubmit && btnRestart) {
                        goOverlay.insertBefore(scoreInput, btnRestart);
                        goOverlay.insertBefore(scoreSubmit, btnRestart);
                    }
                }
            },

            saveHighScore: (name, scoreVal) => {
                const s = scoreVal !== undefined ? scoreVal : self._score;
                return Storage.saveHighScore(name, s);
            },

            highScoresTempMemory: self.highScoresTempMemory,

            trapEnemy: (enemy) => {
                enemy.isTrapped = true;
                const b = gameAPI.spawnBubbleAt(enemy.x, enemy.y);
                b.isTrapped = true;
                enemy.trappedByBubble = b;
                enemy.trappedBy = 'player1';
            },

            spawnBubble: () => {
                const dir = self.player.facing === 'right' ? 1 : -1;
                const x = self.player.x + dir * 0.8;
                const y = self.player.y + self.player.height / 2;
                const b = gameAPI.spawnBubbleAt(x, y, self.player.facing);
                if (!b) return null;
                
                if (self._mode === 'multiplayer_client' && self.pcm && self.pcm.dataChannel) {
                    self.pcm.send(JSON.stringify({ type: 'shoot_bubble', x }));
                } else if (self._mode === 'multiplayer_host' && self.pcm && self.pcm.dataChannel) {
                    self.pcm.send(JSON.stringify({ type: 'shoot_bubble', x }));
                }
                return b;
            },

            spawnBubbleAt: (x, y, facing = 'right') => {
                if (self._skipExpensiveOps && self._bubbles.length >= 4) {
                    return null;
                }
                
                if (self._bubbles.length >= gameAPI.maxBubbles) {
                    const old = self._bubbles.shift();
                    if (old && old.mesh) self.rendererInstance.scene.remove(old.mesh);
                }

                const b = new Bubble(x, y, facing, self.rendererInstance.scene);
                if (self._mode === 'multiplayer_host') {
                    b.owner = 'player1';
                } else if (self._mode === 'multiplayer_client') {
                    b.owner = 'player2';
                } else {
                    b.owner = 'player1';
                }
                self._bubbles.push(b);
                return b;
            },

            hostShootBubble: (x) => {
                const b = gameAPI.spawnBubbleAt(x, self.player.y + self.player.height / 2, 'right');
                b.owner = 'player1';
                return b;
            },

            clientShootBubble: (x) => {
                const b = gameAPI.spawnBubbleAt(x, self.player.y + self.player.height / 2, 'left');
                b.owner = 'player2';
                return b;
            },

            popBubble: (b, remoteTriggered = false) => {
                if (!b) return;
                if (remoteTriggered) {
                    const idx = self._bubbles.indexOf(b);
                    if (idx !== -1) {
                        self._bubbles.splice(idx, 1);
                        b.destroy();
                    }
                    if (self.particleManager) {
                        self.particleManager.spawnBubblePop(b.x, b.y);
                    }
                    const trappedList = self._enemies.filter(e => e.trappedByBubble === b);
                    trappedList.forEach(trapped => {
                        trapped.isDead = true;
                        trapped.isTrapped = false;
                        trapped.trappedByBubble = null;
                        if (self.particleManager) {
                            self.particleManager.spawnEnemyDefeat(trapped.x, trapped.y);
                        }
                    });
                    gameAPI.spawnFruitAt(b.x, b.y, 100);
                    gameAPI.checkStageClear();
                    return;
                }

                const popped = [];
                const queue = [b];
                
                while (queue.length > 0) {
                    const current = queue.shift();
                    if (!current) continue;
                    if (popped.includes(current)) continue;
                    popped.push(current);
                    
                    self._bubbles.forEach(other => {
                        if (other && other !== current && !popped.includes(other) && !queue.includes(other)) {
                            let dx = Math.abs(current.x - other.x);
                            if (dx > 16) dx = 32 - dx;
                            let dy = Math.abs(current.y - other.y);
                            if (dy > 9) dy = 18 - dy;
                            const dist = Math.sqrt(dx * dx + dy * dy);
                            if (dist < 1.5) {
                                queue.push(other);
                            }
                        }
                    });
                }

                popped.forEach(bubble => {
                    if (bubble && self.pcm) {
                        self.pcm.send(JSON.stringify({ type: 'pop_bubble', x: bubble.x, y: bubble.y }));
                    }
                });

                const count = popped.length;
                self._scoreMultiplier = count > 1 ? count : 1;

                popped.forEach(bubble => {
                    if (!bubble) return;
                    const idx = self._bubbles.indexOf(bubble);
                    if (idx !== -1) {
                        self._bubbles.splice(idx, 1);
                        bubble.destroy();
                    }
                    if (self.particleManager) {
                        self.particleManager.spawnBubblePop(bubble.x, bubble.y);
                    }
                    if (self.audioManager) {
                        self.audioManager.playSound('pop');
                    }

                    const trappedList = self._enemies.filter(e => e.trappedByBubble === bubble);
                    trappedList.forEach(trapped => {
                        trapped.isDead = true;
                        trapped.isTrapped = false;
                        trapped.trappedByBubble = null;
                        if (self.particleManager) {
                            self.particleManager.spawnEnemyDefeat(trapped.x, trapped.y);
                        }
                    });

                    const val = count > 1 ? 1000 : 100;
                    const finalValue = val * self._scoreMultiplier;
                    gameAPI.spawnFruitAt(bubble.x, bubble.y, finalValue);
                });

                gameAPI.checkStageClear();
            },

            handleRemotePopBubble: (x, y) => {
                let closestBubble = null;
                let minDistance = 12.0;
                self._bubbles.forEach(b => {
                    let dx = Math.abs(b.x - x);
                    if (dx > 16) dx = 32 - dx;
                    let dy = Math.abs(b.y - y);
                    if (dy > 9) dy = 18 - dy;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < minDistance) {
                        minDistance = dist;
                        closestBubble = b;
                    }
                });
                if (closestBubble) {
                    gameAPI.popBubble(closestBubble, true);
                } else {
                    gameAPI.spawnFruitAt(x, y, 100);
                }
            },

            spawnFruitAt: (x, y, val = 100) => {
                let wrappedX = x;
                if (wrappedX < 0) wrappedX += 32;
                if (wrappedX >= 32) wrappedX -= 32;

                const f = new Collectible(wrappedX, y, val, self.rendererInstance.scene);
                self._fruits.push(f);
                return f;
            },

            checkFruitCollisions: () => {
                self._fruits = self._fruits.filter(f => {
                    let insideLocal = false;
                    const p1 = self.player;
                    const p2 = self.player2;
                    const rp = self.remotePlayer;
                    
                    if (p1) {
                        let dx = Math.abs(p1.x - f.x);
                        if (dx > 16) dx = 32 - dx;
                        if (dx < 1.0 && f.y >= p1.y - 0.5 && f.y <= p1.y + p1.height) {
                            insideLocal = true;
                        }
                    }
                    if (!insideLocal && p2) {
                        let dx = Math.abs(p2.x - f.x);
                        if (dx > 16) dx = 32 - dx;
                        if (dx < 1.0 && f.y >= p2.y - 0.5 && f.y <= p2.y + p2.height) {
                            insideLocal = true;
                        }
                    }
                    let insideRemote = false;
                    if (window.__GAME__.multiplayer && window.__GAME__.multiplayer.connectionState === 'connected' && rp) {
                        let dx = Math.abs(rp.x - f.x);
                        if (dx > 16) dx = 32 - dx;
                        if (dx < 1.0 && f.y >= rp.y - 0.5 && f.y <= rp.y + (rp.height || 1.6)) {
                            insideRemote = true;
                        }
                    }

                    if (insideLocal || insideRemote) {
                        if (insideLocal || (self._mode === 'multiplayer_host' && insideRemote)) {
                            if (self._mode !== 'multiplayer_client') {
                                self._score += f.value;
                            }
                            if (self.audioManager) {
                                if (f.powerUp) {
                                    self.audioManager.playSound('powerup');
                                    self._applyPowerUp(f.powerUp);
                                } else {
                                    self.audioManager.playSound('collect');
                                }
                            }
                        }
                        if (f.mesh) self.rendererInstance.scene.remove(f.mesh);
                        return false;
                    }
                    return true;
                });
            },

            enableMultiplayer: (role) => {
                self._mode = role === 'host' ? 'multiplayer_host' : 'multiplayer_client';
                if (self.pcm) {
                    self.pcm.initialize(role);
                    self.pcm.connectionState = 'connected';
                }
            },

            enableCoop: () => {
                self.player2 = new Player(12, 6, 0, self.rendererInstance.scene, true);
            },

            pcm: self.pcm,
            syncManager: self.syncManager,
            applyReceivedState: (data) => {
                if (!data) return;
                self.applyReceivedState(data);
            },

            multiplayer: {
                get connectionState() {
                    return self.pcm ? self.pcm.connectionState : 'disconnected';
                },
                set connectionState(val) {
                    if (self.pcm) self.pcm.connectionState = val;
                },
                localOffer: '',
                localAnswer: '',
                waitingForClientReady: false,
                get latency() {
                    return self.syncManager ? self.syncManager._latency : 0;
                },
                set latency(val) {
                    if (self.syncManager && self.syncManager._latency !== val) {
                        self.syncManager.setNetworkCondition({ latency: val });
                    }
                },
                receivedUpdatesCount: 0,
                lastReceiveTime: 0,
                setNetworkCondition: (cond) => {
                    if (self.syncManager) {
                        self.syncManager.setNetworkCondition(cond);
                    }
                },
                sendStateUpdate: (data) => {
                    if (self.syncManager) {
                        self.syncManager.sendStateUpdate(data);
                    }
                },
                simulateTimeout: () => {
                    if (self.pcm) {
                        self.pcm.handleDisconnect();
                    }
                }
            },

            audioManager: self.audioManager,
            updateHUD: () => self.uiController.updateHUD(),
            syncChannel: self.syncChannel,
            _syncChannel: self.syncChannel,
            _setupRemotePlayer: () => self.setupRemotePlayer(),
            animate: () => self.animate()
        };

        window.__GAME__ = gameAPI;
    }

    spawnEnemiesForStage(stageNum) {
        const layoutIndex = ((stageNum - 1) % 10) + 1;
        const layout = this.stageManager.stageLayouts[layoutIndex];
        if (!layout || !layout.enemies) {
            this._enemies = [
                new Enemy(10, 5, 1.5, 0, this.rendererInstance.scene, 'zenchan'),
                new Enemy(20, 5, -1.5, 0, this.rendererInstance.scene, 'zenchan'),
                new Enemy(16, 9, 1.5, 0, this.rendererInstance.scene, 'zenchan')
            ];
            return;
        }
        const speedBonus = Math.min(Math.floor((stageNum - 1) / 10) * 0.3, 1.5);
        this._enemies = layout.enemies.map(e => {
            const speed = (e.vx || 1.5) + speedBonus;
            const type = e.type || 'zenchan';
            return new Enemy(e.x, e.y, speed, 0, this.rendererInstance.scene, type);
        });
    }

    _applyPowerUp(type) {
        const player = this.player;
        switch (type) {
            case 'speed':
                this._playerBuffs.speed = 10;
                break;
            case 'range':
                this._playerBuffs.range = 10;
                break;
            case 'rapid':
                this._playerBuffs.rapid = 10;
                break;
            case 'jump':
                this._playerBuffs.jump = 15;
                break;
            case 'time':
                this._levelTimer = Math.min(this._levelTimer + 20, 60);
                break;
            case 'lightning':
                this._enemies.forEach(e => {
                    if (!e.isDead && !e.isTrapped) {
                        e.isDead = true;
                        if (this.particleManager) {
                            this.particleManager.spawnEnemyDefeat(e.x, e.y);
                        }
                    }
                });
                window.__GAME__.checkStageClear();
                break;
            case 'invincible':
                player.isInvincible = true;
                player.invincibilityTimer = 8;
                this._playerBuffs.invincible = 8;
                break;
        }
    }

    _updateBuffs(deltaTime) {
        for (const key in this._playerBuffs) {
            if (this._playerBuffs[key] > 0) {
                this._playerBuffs[key] -= deltaTime;
                if (this._playerBuffs[key] <= 0) {
                    this._playerBuffs[key] = 0;
                }
            }
        }
    }

    handleKeyDown(e) {
        this.keysPressed[e.code] = true;
        
        if (e.code === 'Space') {
            if (this.initialized) {
                e.preventDefault();
            }
            if (this.player) {
                this.player.jumpRequested = true;
            }
        }

        if (e.code === 'KeyX') {
            if (this.stageManager && this.stageManager.state === 'playing') {
                const now = performance.now();
                const cooldown = this._playerBuffs.rapid > 0 ? 300 : 600;
                if (now - this.lastShootTime >= cooldown && this._bubbles.length < 8) {
                    this.lastShootTime = now;
                    window.__GAME__.spawnBubble();
                    if (this.audioManager && now - (this._lastShootSoundTime || 0) > 100) {
                        this._lastShootSoundTime = now;
                        this.audioManager.playSound('shoot');
                    }
                }
            }
        }
    }

    handleKeyUp(e) {
        this.keysPressed[e.code] = false;
    }

    handleSyncMessage(event) {
        const msg = event.data;
        if (!window.__GAME__) return;
        
        if (msg.type === 'connect_accepted') {
            window.__GAME__.multiplayer.connectionState = 'connected';
            this.setupRemotePlayer();
            this.uiController.hideAllOverlays();
            const hud = document.getElementById('hud-container');
            if (hud) hud.style.display = 'flex';
            window.__GAME__.startGame();
        } else if (msg.type === 'connect_completed') {
            window.__GAME__.multiplayer.connectionState = 'connected';
            this.setupRemotePlayer();
            this.uiController.hideAllOverlays();
            const hud = document.getElementById('hud-container');
            if (hud) hud.style.display = 'flex';
            window.__GAME__.startGame();
        } else if (msg.type === 'state_update') {
            const now = performance.now();
            const mp = window.__GAME__.multiplayer;
            if (now - mp.lastReceiveTime >= 10) {
                mp.lastReceiveTime = now;
                mp.receivedUpdatesCount++;
                
                if (mp.latency > 0) {
                    setTimeout(() => {
                        this.applyStateUpdate(msg.data);
                    }, mp.latency);
                } else {
                    this.applyStateUpdate(msg.data);
                }
            }
        } else if (msg.type === 'shoot_bubble') {
            window.__GAME__.spawnBubbleAt(msg.x, msg.y);
        } else if (msg.type === 'disconnect') {
            if (this._mode === 'multiplayer_host' || this._mode === 'multiplayer_client') {
                window.__GAME__.multiplayer.connectionState = 'disconnected';
                const connOverlay = document.getElementById('connection-lost-overlay');
                if (connOverlay) connOverlay.style.display = 'flex';
            }
        }
    }

    setupRemotePlayer() {
        this.remotePlayer.hasInitializedPos = false;
        const rp = this.remotePlayer;
        if (rp && rp.mesh) {
            this.rendererInstance.scene.remove(rp.mesh);
        }
        
        const group = new THREE.Group();
        const bodyGeo = new THREE.BoxGeometry(1.0, 1.6, 1.0);
        const bodyMat = new THREE.MeshStandardMaterial({
            color: 0x3b82f6,
            roughness: 0.5
        });
        const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
        bodyMesh.position.y = 0.8;
        group.add(bodyMesh);
        
        this.rendererInstance.scene.add(group);
        this.remotePlayer.mesh = group;
    }

    applyStateUpdate(data) {
        this.applyReceivedState(data);
    }

    applyReceivedState(data) {
        if (!data) return;
        if (data.x !== undefined) {
            if (!this.remotePlayer.hasInitializedPos) {
                this.remotePlayer.x = data.x;
                this.remotePlayer.y = data.y;
                this.remotePlayer.hasInitializedPos = true;
            }
            this.remotePlayer.targetX = data.x;
            this.remotePlayer.targetY = data.y;
        }
        if (this._mode === 'multiplayer_client') {
            if (data.score !== undefined) {
                this._score = data.score;
            }
            if (data.levelTimer !== undefined) {
                this._levelTimer = data.levelTimer;
            }
            if (data.fruits) {
                const matchedClientFruits = new Set();
                const newFruits = [];
                for (const hFruit of data.fruits) {
                    let bestMatch = null;
                    let bestDist = 1.0;
                    for (const cFruit of this._fruits) {
                        if (matchedClientFruits.has(cFruit)) continue;
                        const dist = Math.abs(cFruit.x - hFruit.x) + Math.abs(cFruit.y - hFruit.y);
                        if (dist < bestDist) {
                            bestDist = dist;
                            bestMatch = cFruit;
                        }
                    }
                    if (bestMatch) {
                        bestMatch.x = hFruit.x;
                        bestMatch.y = hFruit.y;
                        if (bestMatch.mesh) {
                            bestMatch.mesh.position.x = bestMatch.x;
                            bestMatch.mesh.position.y = bestMatch.y;
                        }
                        matchedClientFruits.add(bestMatch);
                        newFruits.push(bestMatch);
                    } else {
                        let wrappedX = hFruit.x;
                        if (wrappedX < 0) wrappedX += 32;
                        if (wrappedX >= 32) wrappedX -= 32;
                        const spawned = new Collectible(wrappedX, hFruit.y, hFruit.value, this.rendererInstance.scene);
                        matchedClientFruits.add(spawned);
                        newFruits.push(spawned);
                    }
                }
                for (const cFruit of this._fruits) {
                    if (!matchedClientFruits.has(cFruit)) {
                        if (cFruit.mesh) {
                            this.rendererInstance.scene.remove(cFruit.mesh);
                        }
                    }
                }
                this._fruits = newFruits;
            }
            if (data.enemies) {
                data.enemies.forEach((enemyData, idx) => {
                    const enemy = this._enemies[idx];
                    if (enemy) {
                        if (!enemy.hasInitializedPos) {
                            enemy.x = enemyData.x;
                            enemy.y = enemyData.y;
                            enemy.hasInitializedPos = true;
                        }
                        enemy.targetX = enemyData.x;
                        enemy.targetY = enemyData.y;
                        if (enemyData.isDead && !enemy.isDead) {
                            if (this.particleManager) {
                                this.particleManager.spawnEnemyDefeat(enemyData.x, enemyData.y);
                            }
                        }
                        enemy.isDead = enemyData.isDead;
                        enemy.isTrapped = enemyData.isTrapped;
                        if (enemyData.trappedBy !== undefined) {
                            enemy.trappedBy = enemyData.trappedBy;
                        }
                        if (enemyData.isTrapped) {
                            let closestBubble = null;
                            let minDistance = 3.0;
                            this._bubbles.forEach(b => {
                                let dx = Math.abs(b.x - enemyData.x);
                                if (dx > 16) dx = 32 - dx;
                                let dy = Math.abs(b.y - enemyData.y);
                                if (dy > 9) dy = 18 - dy;
                                const dist = Math.sqrt(dx * dx + dy * dy);
                                if (dist < minDistance) {
                                    minDistance = dist;
                                    closestBubble = b;
                                }
                            });
                            if (closestBubble) {
                                enemy.trappedByBubble = closestBubble;
                                closestBubble.isTrapped = true;
                            } else {
                                if (window.__GAME__) {
                                    const b = window.__GAME__.spawnBubbleAt(enemyData.x, enemyData.y);
                                    b.isTrapped = true;
                                    enemy.trappedByBubble = b;
                                } else {
                                    enemy.trappedByBubble = null;
                                }
                            }
                        } else {
                            if (enemy.trappedByBubble) {
                                enemy.trappedByBubble.isTrapped = false;
                            }
                            enemy.trappedByBubble = null;
                        }
                    }
                });
            }
        }
    }

    updateEnemies(deltaTime) {
        if (this._mode === 'multiplayer_client') {
            const lerpFactor = 1 - Math.pow(1 - 0.2, deltaTime * 60);
            this._enemies.forEach(enemy => {
                if (enemy.isDead) return;
                enemy.update(deltaTime);
                if (enemy.targetX !== undefined) {
                    enemy.x = this.syncManager.interpolateWrap(enemy.x, enemy.targetX, 32, lerpFactor);
                    enemy.y = this.syncManager.interpolateWrap(enemy.y, enemy.targetY, 18, lerpFactor);
                }
                const dx = enemy.x - this.player.x;
                const dy = enemy.y - this.player.y;
                if (Math.abs(dx) < 0.8 && Math.abs(dy) < 1.0 && !this.player.isInvincible) {
                    this.player.takeDamage(enemy.x);
                }
            });
            return;
        }

        this._enemies.forEach(enemy => {
            if (enemy.isDead) return;

            enemy.update(deltaTime);

            if (this._levelTimer <= 0) {
                if (!enemy.isAngry && this.audioManager) {
                    this.audioManager.playSound('angry');
                }
                enemy.isAngry = true;
            }

            if (enemy.isTrapped) {
                if (enemy.trappedByBubble) {
                    enemy.x = enemy.trappedByBubble.x;
                    enemy.y = enemy.trappedByBubble.y;
                }
                return;
            }

            const aiResult = enemy.updateAI(deltaTime, this.player.x, this.player.y, this.stageManager.platforms);

            if (aiResult && aiResult.throwProjectile) {
                const proj = aiResult.throwProjectile;
                this._spawnProjectile(proj.x, proj.y, proj.vx, proj.vy, proj.type);
            }

            if (enemy.isFlying) {
                enemy.x += enemy.vx * deltaTime;
                enemy.y += (enemy.vy || 0) * deltaTime;
            } else {
                const gravity = -24;
                enemy.vy = (enemy.vy || 0) + gravity * deltaTime;
                if (enemy.vy < -25) enemy.vy = -25;
                enemy.y += enemy.vy * deltaTime;

                const speedMult = enemy.isAngry ? 2.5 : 1.0;
                const baseSpeed = enemy.baseSpeed * speedMult;
                enemy.vx = enemy.vx > 0 ? baseSpeed : -baseSpeed;
                enemy.x += enemy.vx * deltaTime;
            }

            if (enemy.x < 0) enemy.x += 32;
            if (enemy.x >= 32) enemy.x -= 32;
            if (enemy.y < 0) enemy.y += 18;
            if (enemy.y >= 18) enemy.y -= 18;

            if (!enemy.isFlying) {
                if (enemy.x <= 1 && enemy.vx < 0) {
                    enemy.x = 1; enemy.vx = enemy.baseSpeed * (enemy.isAngry ? 2.5 : 1.0);
                } else if (enemy.x >= 31 && enemy.vx > 0) {
                    enemy.x = 31; enemy.vx = -enemy.baseSpeed * (enemy.isAngry ? 2.5 : 1.0);
                }

                enemy.isGrounded = false;
                const eWidth = enemy.width || 0.8;
                const eHeight = enemy.height || 0.8;

                this.stageManager.platforms.forEach(plat => {
                    const platLeft = plat.x - plat.width / 2;
                    const platRight = plat.x + plat.width / 2;
                    const platTop = plat.y + plat.height / 2;
                    const platBottom = plat.y - plat.height / 2;
                    const eLeft = enemy.x - eWidth / 2;
                    const eRight = enemy.x + eWidth / 2;
                    const eBottom = enemy.y;
                    const eTop = enemy.y + eHeight;
                    const overlapX = eRight > platLeft && eLeft < platRight;
                    const overlapY = eTop > platBottom && eBottom < platTop;

                    if (overlapX && overlapY) {
                        if (plat.isPassThrough) {
                            const prevBottom = enemy.y - enemy.vy * deltaTime;
                            if (prevBottom >= platTop - 0.05 && eBottom <= platTop) {
                                enemy.y = platTop;
                                enemy.vy = 0;
                                enemy.isGrounded = true;
                            }
                        } else {
                            const overlapWidth = Math.min(eRight - platLeft, platRight - eLeft);
                            const overlapHeight = Math.min(eTop - platBottom, platTop - eBottom);
                            if (overlapWidth < overlapHeight) {
                                if (enemy.x < plat.x) enemy.x -= overlapWidth;
                                else enemy.x += overlapWidth;
                                enemy.vx = -enemy.vx;
                            } else {
                                if (enemy.vy <= 0) {
                                    enemy.y = platTop;
                                    enemy.vy = 0;
                                    enemy.isGrounded = true;
                                } else {
                                    enemy.y = platBottom - eHeight;
                                    enemy.vy = 0;
                                }
                            }
                        }
                    }
                });

                const standingPlat = this.stageManager.platforms.find(plat => {
                    const platLeft = plat.x - plat.width / 2;
                    const platRight = plat.x + plat.width / 2;
                    const platTop = plat.y + plat.height / 2;
                    const eLeft = enemy.x - eWidth / 2;
                    const eRight = enemy.x + eWidth / 2;
                    return eRight >= platLeft && eLeft <= platRight && Math.abs(enemy.y - platTop) < 0.05;
                });

                if (standingPlat && !enemy.turnCooldown) {
                    const platLeft = standingPlat.x - standingPlat.width / 2;
                    const platRight = standingPlat.x + standingPlat.width / 2;
                    const baseSpd = enemy.baseSpeed * (enemy.isAngry ? 2.5 : 1.0);
                    if (enemy.vx < 0 && (enemy.x - platLeft) < 0.35) {
                        enemy.vx = baseSpd;
                        enemy.turnCooldown = 0.1;
                    } else if (enemy.vx > 0 && (platRight - enemy.x) < 0.35) {
                        enemy.vx = -baseSpd;
                        enemy.turnCooldown = 0.1;
                    }
                }
            }

            const checkPlayerHit = (p) => {
                if (p && !p.isInvincible) {
                    const dx = enemy.x - p.x;
                    const dy = enemy.y - p.y;
                    if (Math.abs(dx) < 0.8 && Math.abs(dy) < 1.0) {
                        p.takeDamage(enemy.x);
                        this._scoreMultiplier = 1;
                    }
                }
            };

            checkPlayerHit(this.player);
            checkPlayerHit(this.player2);
        });

        this._updateProjectiles(deltaTime);
    }

    _spawnProjectile(x, y, vx, vy, type) {
        const scene = this.rendererInstance.scene;
        const group = new THREE.Group();
        const bottleMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.7 });
        const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.2, 8), bottleMat);
        group.add(bottle);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.08, 6), bottleMat);
        neck.position.y = 0.14;
        group.add(neck);
        group.position.set(x, y, 0);
        scene.add(group);
        this._projectiles.push({ mesh: group, x, y, vx, vy, type, life: 5 });
    }

    _updateProjectiles(deltaTime) {
        this._projectiles = this._projectiles.filter(p => {
            p.life -= deltaTime;
            if (p.life <= 0) {
                if (p.mesh) this.rendererInstance.scene.remove(p.mesh);
                return false;
            }
            p.vy -= 15 * deltaTime;
            p.x += p.vx * deltaTime;
            p.y += p.vy * deltaTime;
            if (p.x < 0) p.x += 32;
            if (p.x >= 32) p.x -= 32;
            if (p.y < 0 || p.y >= 18) {
                if (p.mesh) this.rendererInstance.scene.remove(p.mesh);
                return false;
            }
            if (p.mesh) {
                p.mesh.position.set(p.x, p.y, 0);
                p.mesh.rotation.z += deltaTime * 8;
            }
            const checkHit = (pl) => {
                if (!pl || pl.isInvincible) return false;
                const dx = Math.abs(p.x - pl.x);
                const dy = Math.abs(p.y - (pl.y + pl.height / 2));
                return dx < 0.6 && dy < 0.8;
            };
            if (checkHit(this.player)) {
                this.player.takeDamage(p.x);
                if (p.mesh) this.rendererInstance.scene.remove(p.mesh);
                return false;
            }
            if (this.player2 && checkHit(this.player2)) {
                this.player2.takeDamage(p.x);
                if (p.mesh) this.rendererInstance.scene.remove(p.mesh);
                return false;
            }
            return true;
        });
    }

    scheduleNextFrame() {
        this.animationFrameId = requestAnimationFrame(() => this.animate('raf'));
        if (window.__THREE_APP__) {
            window.__THREE_APP__.animationFrameId = this.animationFrameId;
        }
    }

    animate(source) {
        const isAuto = (source === 'raf' || source === 'init');
        const now = performance.now();
        
        this._frameStartTime = now;
        
        if (!this._lastFrameTime) this._lastFrameTime = now;
        const rawDelta = (now - this._lastFrameTime) / 1000;
        this._lastFrameTime = now;
        
        const deltaTime = Math.min(rawDelta, 0.05);
        
        if (this._deltaTimeHistory) {
            this._deltaTimeHistory.push(deltaTime);
            if (this._deltaTimeHistory.length > 10) {
                this._deltaTimeHistory.shift();
            }
        } else {
            this._deltaTimeHistory = [deltaTime];
        }
        
        const avgDelta = this._deltaTimeHistory.reduce((a, b) => a + b, 0) / this._deltaTimeHistory.length;
        const smoothDelta = Math.min(avgDelta, 0.033);
        
        if (avgDelta > 0.025) {
            this._frameOverBudget++;
            if (this._frameOverBudget > 5) {
                this._skipExpensiveOps = true;
            }
        } else {
            this._frameOverBudget = Math.max(0, this._frameOverBudget - 1);
            if (this._frameOverBudget === 0) {
                this._skipExpensiveOps = false;
            }
        }

        if (this.initialized && window.__GAME__) {
            if (this.syncManager) {
                this.syncManager.update();
            }

            const deltaTime = smoothDelta;

            if (this.stageManager.state === 'playing') {
                const player = this.player;
                
                this._updateBuffs(deltaTime);

                player.updateControls(this.keysPressed);
                player.update(deltaTime);
                Physics.applyGravity(player, deltaTime);
                player.x += player.vx * deltaTime;
                player.y += player.vy * deltaTime;
                Physics.resolveCollisions(player, this.stageManager.platforms, this.keysPressed, deltaTime);
                Physics.wrapBoundaries(player, 32, 18);
                if (player.mesh) {
                    player.mesh.position.set(player.x, player.y, player.z);
                }

                // Update second local coop player
                if (this.player2) {
                    const p2 = this.player2;
                    p2.updateControls(this.keysPressed);
                    p2.update(deltaTime);
                    Physics.applyGravity(p2, deltaTime);
                    p2.x += p2.vx * deltaTime;
                    p2.y += p2.vy * deltaTime;
                    Physics.resolveCollisions(p2, this.stageManager.platforms, this.keysPressed, deltaTime);
                    Physics.wrapBoundaries(p2, 32, 18);
                    if (p2.mesh) p2.mesh.position.set(p2.x, p2.y, p2.z);
                }

                // Update enemies
                this.updateEnemies(deltaTime);
                this._enemies.forEach(enemy => {
                    if (enemy.mesh) {
                        enemy.mesh.visible = !enemy.isDead;
                        if (enemy.isTrapped && enemy.trappedByBubble) {
                            enemy.mesh.position.set(
                                enemy.trappedByBubble.x,
                                enemy.trappedByBubble.y,
                                enemy.z || 0
                            );
                            enemy.mesh.scale.set(0.6, 0.6, 0.6);
                        } else {
                            enemy.mesh.scale.set(1, 1, 1);
                            enemy.mesh.position.set(enemy.x, enemy.y, enemy.z || 0);
                            if (enemy.vx > 0) {
                                enemy.mesh.rotation.y = 0;
                            } else if (enemy.vx < 0) {
                                enemy.mesh.rotation.y = Math.PI;
                            }
                        }
                    }
                });

                this._levelTimer -= deltaTime;
                if (this._levelTimer < 0) this._levelTimer = 0;
                if (this._levelTimer <= 10 && this._levelTimer > 9.9 && this.audioManager) {
                    this.audioManager.playSound('hurry');
                }

                // Update bubbles
                this._bubbles = this._bubbles.filter(b => {
                    b.update(deltaTime);
                    
                    if (b.age >= 5.0) {
                        const trapped = this._enemies.find(e => e.trappedByBubble === b);
                        if (trapped) {
                            trapped.isTrapped = false;
                            trapped.trappedByBubble = null;
                            trapped.isAngry = true;
                        }
                        b.destroy();
                        return false;
                    }

                    if (this._mode !== 'multiplayer_client' && !b.isTrapped) {
                        this._enemies.forEach(enemy => {
                            if (!enemy.isDead && !enemy.isTrapped) {
                                let dx = Math.abs(b.x - enemy.x);
                                if (dx > 16) dx = 32 - dx;
                                let dy = Math.abs(b.y - (enemy.y + (enemy.height || 0.8) / 2));
                                if (dx < 0.8 && dy < 0.9) {
                                    b.isTrapped = true;
                                    enemy.isTrapped = true;
                                    enemy.trappedByBubble = b;
                                    enemy.trappedBy = b.owner || 'player1';
                                }
                            }
                        });
                    }

                    if (b.isTrapped) {
                        const checkPop = (p) => {
                            let dx = Math.abs(p.x - b.x);
                            if (dx > 16) dx = 32 - dx;
                            const inside = dx < 0.8 && b.y >= p.y && b.y <= p.y + p.height;
                            if (inside) {
                                window.__GAME__.popBubble(b);
                                return true;
                            }
                            return false;
                        };
                        if (checkPop(player)) return false;
                        if (this.player2 && checkPop(this.player2)) return false;
                        if (this._mode === 'multiplayer_host' && this.remotePlayer && checkPop(this.remotePlayer)) return false;
                    }

                    return true;
                });

                // Player-to-player collision checks when multiplayer is connected
                if (window.__GAME__.multiplayer && window.__GAME__.multiplayer.connectionState === 'connected') {
                    const rp = this.remotePlayer;
                    if (player && rp) {
                        let dx = Math.abs(player.x - rp.x);
                        if (dx > 16) dx = 32 - dx;
                        let dy = Math.abs(player.y - rp.y);
                        player.isCollidingWithRemote = (dx < 1.0 && dy < 1.6);
                    } else {
                        player.isCollidingWithRemote = false;
                    }
                } else {
                    player.isCollidingWithRemote = false;
                }

                // Cross-page sync broadcasts
                if (this._mode === 'multiplayer_host' && window.__GAME__.multiplayer.connectionState === 'connected') {
                    window.__GAME__.multiplayer.sendStateUpdate({
                        x: player.x,
                        y: player.y,
                        score: this._score,
                        levelTimer: this._levelTimer,
                        enemies: this._enemies.map(e => ({ x: e.x, y: e.y, isDead: e.isDead, isTrapped: e.isTrapped, trappedBy: e.trappedBy })),
                        fruits: this._fruits.map(f => ({ x: f.x, y: f.y, value: f.value }))
                    });
                } else if (this._mode === 'multiplayer_client' && window.__GAME__.multiplayer.connectionState === 'connected') {
                    window.__GAME__.multiplayer.sendStateUpdate({
                        x: player.x,
                        y: player.y
                    });
                }

                // Remote player interpolation
                if (this.remotePlayer && this.remotePlayer.mesh) {
                    const rp = this.remotePlayer;
                    if (rp.targetX !== undefined) {
                        const lerpFactor = 1 - Math.pow(1 - 0.2, deltaTime * 60);
                        rp.x = this.syncManager.interpolateWrap(rp.x, rp.targetX, 32, lerpFactor);
                        rp.y = this.syncManager.interpolateWrap(rp.y, rp.targetY, 18, lerpFactor);
                        rp.mesh.position.set(rp.x, rp.y, rp.z);
                    }
                }

                this.uiController.updateHUD();
                window.__GAME__.updateGameState();
            }

            // Fruits update & collection checks
            const isGameOver = this.player && this.player.lives <= 0;
            if (!isGameOver) {
                this._fruits.forEach(f => {
                    let onSolid = false;
                    this.stageManager.platforms.forEach(plat => {
                        if (plat.isPassThrough) return;
                        const platLeft = plat.x - plat.width / 2;
                        const platRight = plat.x + plat.width / 2;
                        const platTop = plat.y + plat.height / 2;
                        const tolerance = plat.width < 0.7 ? 1.2 : 0.4;
                        if (f.x >= platLeft - tolerance && f.x <= platRight + tolerance) {
                            if (f.y >= platTop - 0.2 && f.y <= platTop + 0.5) {
                                onSolid = true;
                                f.y = platTop;
                            }
                        }
                    });
                    
                    if (!onSolid) {
                        f.y -= 10 * deltaTime;
                        if (f.y < 0.5) f.y = 0.5;
                    }

                    if (f.bobCycle !== undefined) {
                        f.bobCycle += deltaTime * 3;
                    }
                    
                    if (f.mesh) {
                        const bob = f.bobCycle ? Math.sin(f.bobCycle) * 0.08 : 0;
                        f.mesh.position.set(f.x, f.y + bob, 0);
                        f.mesh.rotation.y += deltaTime * 1.5;
                    }
                });

                window.__GAME__.checkFruitCollisions();
            }

            if (this.particleManager && !this._skipExpensiveOps) {
                this.particleManager.update(deltaTime);
            }
            if (this.rendererInstance && this.rendererInstance.updateCamera) {
                this.rendererInstance.updateCamera(deltaTime);
            }
            this.rendererInstance.render();
        }
        if (isAuto) {
            this.scheduleNextFrame();
        }
    }
}

export default Engine;

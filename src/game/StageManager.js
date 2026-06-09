import * as THREE from 'three';

export class StageManager {
    constructor(scene) {
        this.scene = scene;
        this.currentStage = 1;
        this.state = 'playing';
        this.platforms = [];
        this.decorations = [];

        this.stageLayouts = {
            1: {
                playerSpawn: { x: 16, y: 2.5, z: 0 },
                enemies: [
                    { x: 8, y: 6, vx: 1.5, type: 'zenchan' },
                    { x: 24, y: 6, vx: -1.5, type: 'zenchan' },
                    { x: 16, y: 10, vx: 1.5, type: 'zenchan' }
                ],
                platforms: [
                    { x: 16, y: 2, width: 30, height: 0.5, isPassThrough: false },
                    { x: 8, y: 5.5, width: 8, height: 0.4, isPassThrough: true },
                    { x: 24, y: 5.5, width: 8, height: 0.4, isPassThrough: true },
                    { x: 16, y: 9, width: 10, height: 0.4, isPassThrough: true },
                    { x: 6, y: 12.5, width: 8, height: 0.4, isPassThrough: true },
                    { x: 26, y: 12.5, width: 8, height: 0.4, isPassThrough: true },
                    { x: 16, y: 15.5, width: 10, height: 0.4, isPassThrough: true }
                ]
            },
            2: {
                playerSpawn: { x: 16, y: 2.5, z: 0 },
                enemies: [
                    { x: 6, y: 6, vx: 1.5, type: 'zenchan' },
                    { x: 16, y: 6, vx: -1.5, type: 'zenchan' },
                    { x: 26, y: 6, vx: 1.5, type: 'banabou' },
                    { x: 16, y: 13, vx: -1.5, type: 'zenchan' }
                ],
                platforms: [
                    { x: 16, y: 2, width: 30, height: 0.5, isPassThrough: false },
                    { x: 6, y: 5.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 16, y: 5.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 26, y: 5.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 11, y: 9, width: 8, height: 0.4, isPassThrough: true },
                    { x: 21, y: 9, width: 8, height: 0.4, isPassThrough: true },
                    { x: 16, y: 12.5, width: 14, height: 0.4, isPassThrough: true },
                    { x: 8, y: 15.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 24, y: 15.5, width: 6, height: 0.4, isPassThrough: true }
                ]
            },
            3: {
                playerSpawn: { x: 16, y: 2.5, z: 0 },
                enemies: [
                    { x: 4, y: 6, vx: 1.5, type: 'zenchan' },
                    { x: 12, y: 6, vx: -1.5, type: 'pulpul' },
                    { x: 20, y: 10, vx: 1.5, type: 'zenchan' },
                    { x: 28, y: 6, vx: -1.5, type: 'banabou' }
                ],
                platforms: [
                    { x: 16, y: 2, width: 30, height: 0.5, isPassThrough: false },
                    { x: 4, y: 5.5, width: 5, height: 0.4, isPassThrough: true },
                    { x: 12, y: 5.5, width: 5, height: 0.4, isPassThrough: true },
                    { x: 20, y: 5.5, width: 5, height: 0.4, isPassThrough: true },
                    { x: 28, y: 5.5, width: 5, height: 0.4, isPassThrough: true },
                    { x: 8, y: 9, width: 6, height: 0.4, isPassThrough: true },
                    { x: 20, y: 9, width: 10, height: 0.4, isPassThrough: true },
                    { x: 16, y: 12, width: 6, height: 0.4, isPassThrough: true },
                    { x: 6, y: 14.5, width: 8, height: 0.4, isPassThrough: true },
                    { x: 26, y: 14.5, width: 8, height: 0.4, isPassThrough: true }
                ]
            },
            4: {
                playerSpawn: { x: 16, y: 2.5, z: 0 },
                enemies: [
                    { x: 8, y: 5, vx: 1.5, type: 'drunk' },
                    { x: 24, y: 5, vx: -1.5, type: 'zenchan' },
                    { x: 10, y: 9, vx: 1.5, type: 'banabou' },
                    { x: 22, y: 9, vx: -1.5, type: 'pulpul' },
                    { x: 16, y: 13, vx: 1.5, type: 'zenchan' }
                ],
                platforms: [
                    { x: 16, y: 2, width: 30, height: 0.5, isPassThrough: false },
                    { x: 8, y: 4.5, width: 10, height: 0.4, isPassThrough: true },
                    { x: 24, y: 4.5, width: 10, height: 0.4, isPassThrough: true },
                    { x: 16, y: 7.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 6, y: 10.5, width: 8, height: 0.4, isPassThrough: true },
                    { x: 26, y: 10.5, width: 8, height: 0.4, isPassThrough: true },
                    { x: 16, y: 13, width: 12, height: 0.4, isPassThrough: true },
                    { x: 16, y: 16, width: 8, height: 0.4, isPassThrough: true }
                ]
            },
            5: {
                playerSpawn: { x: 16, y: 2.5, z: 0 },
                enemies: [
                    { x: 4, y: 5, vx: 2.0, type: 'hidegons' },
                    { x: 16, y: 5, vx: -2.0, type: 'drunk' },
                    { x: 28, y: 5, vx: 2.0, type: 'zenchan' },
                    { x: 10, y: 11, vx: -1.5, type: 'pulpul' },
                    { x: 22, y: 11, vx: 1.5, type: 'banabou' }
                ],
                platforms: [
                    { x: 16, y: 2, width: 30, height: 0.5, isPassThrough: false },
                    { x: 4, y: 4.5, width: 5, height: 0.4, isPassThrough: true },
                    { x: 16, y: 4.5, width: 5, height: 0.4, isPassThrough: true },
                    { x: 28, y: 4.5, width: 5, height: 0.4, isPassThrough: true },
                    { x: 10, y: 7.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 22, y: 7.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 16, y: 10, width: 16, height: 0.4, isPassThrough: true },
                    { x: 8, y: 13, width: 6, height: 0.4, isPassThrough: true },
                    { x: 24, y: 13, width: 6, height: 0.4, isPassThrough: true },
                    { x: 16, y: 16, width: 10, height: 0.4, isPassThrough: true }
                ]
            },
            6: {
                playerSpawn: { x: 16, y: 2.5, z: 0 },
                enemies: [
                    { x: 6, y: 5, vx: 1.5, type: 'hidegons' },
                    { x: 16, y: 8, vx: -2.0, type: 'drunk' },
                    { x: 26, y: 5, vx: 1.5, type: 'pulpul' },
                    { x: 10, y: 14, vx: -1.5, type: 'banabou' },
                    { x: 22, y: 14, vx: 1.5, type: 'hidegons' }
                ],
                platforms: [
                    { x: 16, y: 2, width: 30, height: 0.5, isPassThrough: false },
                    { x: 6, y: 4.5, width: 8, height: 0.4, isPassThrough: true },
                    { x: 26, y: 4.5, width: 8, height: 0.4, isPassThrough: true },
                    { x: 16, y: 7, width: 12, height: 0.4, isPassThrough: true },
                    { x: 6, y: 10, width: 6, height: 0.4, isPassThrough: true },
                    { x: 26, y: 10, width: 6, height: 0.4, isPassThrough: true },
                    { x: 16, y: 12.5, width: 8, height: 0.4, isPassThrough: true },
                    { x: 10, y: 15, width: 6, height: 0.4, isPassThrough: true },
                    { x: 22, y: 15, width: 6, height: 0.4, isPassThrough: true }
                ]
            },
            7: {
                playerSpawn: { x: 16, y: 2.5, z: 0 },
                enemies: [
                    { x: 4, y: 5, vx: 2.0, type: 'drunk' },
                    { x: 12, y: 5, vx: -2.0, type: 'hidegons' },
                    { x: 20, y: 5, vx: 2.0, type: 'pulpul' },
                    { x: 28, y: 5, vx: -2.0, type: 'banabou' },
                    { x: 16, y: 14, vx: 1.5, type: 'drunk' }
                ],
                platforms: [
                    { x: 16, y: 2, width: 30, height: 0.5, isPassThrough: false },
                    { x: 4, y: 4.5, width: 4, height: 0.4, isPassThrough: true },
                    { x: 12, y: 4.5, width: 4, height: 0.4, isPassThrough: true },
                    { x: 20, y: 4.5, width: 4, height: 0.4, isPassThrough: true },
                    { x: 28, y: 4.5, width: 4, height: 0.4, isPassThrough: true },
                    { x: 8, y: 7.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 16, y: 7.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 24, y: 7.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 16, y: 10.5, width: 20, height: 0.4, isPassThrough: true },
                    { x: 8, y: 13.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 24, y: 13.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 16, y: 16.5, width: 8, height: 0.4, isPassThrough: true }
                ]
            },
            8: {
                playerSpawn: { x: 16, y: 2.5, z: 0 },
                enemies: [
                    { x: 8, y: 5, vx: 2.0, type: 'hidegons' },
                    { x: 24, y: 5, vx: -2.0, type: 'drunk' },
                    { x: 6, y: 10, vx: 1.5, type: 'pulpul' },
                    { x: 26, y: 10, vx: -1.5, type: 'banabou' },
                    { x: 16, y: 15, vx: 2.0, type: 'hidegons' }
                ],
                platforms: [
                    { x: 16, y: 2, width: 30, height: 0.5, isPassThrough: false },
                    { x: 8, y: 4.5, width: 10, height: 0.4, isPassThrough: true },
                    { x: 24, y: 4.5, width: 10, height: 0.4, isPassThrough: true },
                    { x: 16, y: 7, width: 4, height: 0.4, isPassThrough: true },
                    { x: 6, y: 9.5, width: 8, height: 0.4, isPassThrough: true },
                    { x: 26, y: 9.5, width: 8, height: 0.4, isPassThrough: true },
                    { x: 16, y: 12, width: 10, height: 0.4, isPassThrough: true },
                    { x: 6, y: 14.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 26, y: 14.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 16, y: 17, width: 6, height: 0.4, isPassThrough: true }
                ]
            },
            9: {
                playerSpawn: { x: 16, y: 2.5, z: 0 },
                enemies: [
                    { x: 4, y: 5, vx: 2.5, type: 'hidegons' },
                    { x: 12, y: 5, vx: -2.5, type: 'drunk' },
                    { x: 20, y: 9, vx: 2.0, type: 'pulpul' },
                    { x: 28, y: 5, vx: -2.0, type: 'banabou' },
                    { x: 16, y: 13, vx: 1.5, type: 'hidegons' }
                ],
                platforms: [
                    { x: 16, y: 2, width: 30, height: 0.5, isPassThrough: false },
                    { x: 4, y: 4.5, width: 5, height: 0.4, isPassThrough: true },
                    { x: 12, y: 4.5, width: 5, height: 0.4, isPassThrough: true },
                    { x: 20, y: 4.5, width: 5, height: 0.4, isPassThrough: true },
                    { x: 28, y: 4.5, width: 5, height: 0.4, isPassThrough: true },
                    { x: 8, y: 7.5, width: 4, height: 0.4, isPassThrough: true },
                    { x: 16, y: 7.5, width: 4, height: 0.4, isPassThrough: true },
                    { x: 24, y: 7.5, width: 4, height: 0.4, isPassThrough: true },
                    { x: 12, y: 10.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 20, y: 10.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 16, y: 13.5, width: 14, height: 0.4, isPassThrough: true },
                    { x: 8, y: 16, width: 6, height: 0.4, isPassThrough: true },
                    { x: 24, y: 16, width: 6, height: 0.4, isPassThrough: true }
                ]
            },
            10: {
                playerSpawn: { x: 16, y: 2.5, z: 0 },
                enemies: [
                    { x: 4, y: 5, vx: 2.5, type: 'hidegons' },
                    { x: 10, y: 5, vx: -2.5, type: 'drunk' },
                    { x: 22, y: 5, vx: 2.5, type: 'pulpul' },
                    { x: 28, y: 5, vx: -2.5, type: 'banabou' },
                    { x: 16, y: 9, vx: 2.0, type: 'hidegons' },
                    { x: 16, y: 15, vx: -2.0, type: 'drunk' }
                ],
                platforms: [
                    { x: 16, y: 2, width: 30, height: 0.5, isPassThrough: false },
                    { x: 4, y: 4.5, width: 4, height: 0.4, isPassThrough: true },
                    { x: 10, y: 4.5, width: 4, height: 0.4, isPassThrough: true },
                    { x: 22, y: 4.5, width: 4, height: 0.4, isPassThrough: true },
                    { x: 28, y: 4.5, width: 4, height: 0.4, isPassThrough: true },
                    { x: 16, y: 7, width: 8, height: 0.4, isPassThrough: true },
                    { x: 6, y: 9.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 26, y: 9.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 16, y: 12, width: 12, height: 0.4, isPassThrough: true },
                    { x: 8, y: 14.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 24, y: 14.5, width: 6, height: 0.4, isPassThrough: true },
                    { x: 16, y: 17, width: 8, height: 0.4, isPassThrough: true }
                ]
            }
        };
    }

    createPlatformTexture(width, isPassThrough) {
        if (typeof document === 'undefined') {
            return new THREE.MeshStandardMaterial({
                color: isPassThrough ? 0x40c0a0 : 0x60a040,
                roughness: 0.7
            });
        }

        const canvas = document.createElement('canvas');
        const tileSize = 32;
        const tilesX = Math.max(2, Math.ceil(width * 2));
        canvas.width = tilesX * tileSize;
        canvas.height = tileSize;
        const ctx = canvas.getContext('2d');

        if (isPassThrough) {
            const baseColor = '#40c0a0';
            const lightColor = '#60e0c0';
            const darkColor = '#30a080';
            
            for (let tx = 0; tx < tilesX; tx++) {
                ctx.fillStyle = baseColor;
                ctx.fillRect(tx * tileSize, 0, tileSize, tileSize);
                
                ctx.fillStyle = lightColor;
                ctx.fillRect(tx * tileSize + 2, 2, tileSize - 4, 4);
                ctx.fillRect(tx * tileSize + 2, 2, 4, tileSize - 4);
                
                ctx.fillStyle = darkColor;
                ctx.fillRect(tx * tileSize + tileSize - 4, 2, 2, tileSize - 2);
                ctx.fillRect(tx * tileSize + 2, tileSize - 4, tileSize - 2, 2);
                
                ctx.fillStyle = lightColor;
                ctx.fillRect(tx * tileSize + 8, 8, 4, 4);
                ctx.fillRect(tx * tileSize + 20, 20, 4, 4);
            }
        } else {
            const baseColor = '#60a040';
            const lightColor = '#80c060';
            const darkColor = '#408020';
            
            for (let tx = 0; tx < tilesX; tx++) {
                ctx.fillStyle = baseColor;
                ctx.fillRect(tx * tileSize, 0, tileSize, tileSize);
                
                ctx.fillStyle = lightColor;
                ctx.fillRect(tx * tileSize + 2, 2, tileSize - 4, 4);
                ctx.fillRect(tx * tileSize + 2, 2, 4, tileSize - 4);
                
                ctx.fillStyle = darkColor;
                ctx.fillRect(tx * tileSize + tileSize - 4, 2, 2, tileSize - 2);
                ctx.fillRect(tx * tileSize + 2, tileSize - 4, tileSize - 2, 2);
                
                ctx.fillStyle = lightColor;
                ctx.fillRect(tx * tileSize + 10, 10, 6, 6);
                ctx.fillRect(tx * tileSize + 22, 22, 6, 6);
            }
        }

        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.magFilter = THREE.NearestFilter;
        texture.minFilter = THREE.NearestFilter;

        return new THREE.MeshStandardMaterial({
            map: texture,
            roughness: isPassThrough ? 0.6 : 0.8,
            metalness: 0.05,
            transparent: isPassThrough,
            opacity: isPassThrough ? 0.9 : 1.0
        });
    }

    loadLayout(layout, player) {
        this.clearStage();
        this.state = 'playing';

        if (this.scene.background) {
            this.scene.background.setHex(0x87ceeb);
        }
        if (this.scene.fog) {
            this.scene.fog.color.setHex(0x87ceeb);
        }

        let spawn = { x: 0, y: 0, z: 0 };

        if (!layout || !layout.playerSpawn) {
            console.warn('Warning: Missing player spawn coordinates in layout configuration. Defaulting to (0, 0, 0).');
        } else {
            spawn = {
                x: layout.playerSpawn.x !== undefined ? layout.playerSpawn.x : 0,
                y: layout.playerSpawn.y !== undefined ? layout.playerSpawn.y : 0,
                z: layout.playerSpawn.z !== undefined ? layout.playerSpawn.z : 0
            };
        }

        const platformsData = (layout && layout.platforms) ? layout.platforms : [];

        if (platformsData.length === 0) {
            this.state = 'error';
            console.warn("Warning: Malformed layout configuration or missing platforms.");
        }

        platformsData.forEach(plat => {
            const width = plat.width || 4;
            const height = plat.height || 0.5;
            const depth = plat.depth || 2.5;
            const isPassThrough = !!plat.isPassThrough;

            const geometry = new THREE.BoxGeometry(width, height, depth);
            const material = this.createPlatformTexture(width, isPassThrough);

            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(plat.x, plat.y, plat.z || 0);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            this.scene.add(mesh);

            this.platforms.push({
                x: plat.x,
                y: plat.y,
                z: plat.z || 0,
                width: width,
                height: height,
                depth: depth,
                isPassThrough: isPassThrough,
                mesh: mesh
            });
        });

        const p = player || (window.__GAME__ && window.__GAME__.player);
        if (p) {
            p.x = spawn.x;
            p.y = spawn.y;
            p.z = spawn.z;
            p.vx = 0;
            p.vy = 0;
            p.vz = 0;
            p.isGrounded = false;
            if (p.mesh) {
                p.mesh.position.set(p.x, p.y, p.z);
            }
        }

        return spawn;
    }

    clearStage() {
        this.platforms.forEach(plat => {
            if (plat.mesh) {
                this.scene.remove(plat.mesh);
                if (plat.mesh.geometry) plat.mesh.geometry.dispose();
                if (plat.mesh.material) {
                    if (plat.mesh.material.map) plat.mesh.material.map.dispose();
                    plat.mesh.material.dispose();
                }
            }
        });
        this.platforms = [];
        
        this.decorations.forEach(deco => {
            this.scene.remove(deco);
            if (deco.traverse) {
                deco.traverse(child => {
                    if (child.geometry) child.geometry.dispose();
                    if (child.material) child.material.dispose();
                });
            }
        });
        this.decorations = [];
    }

    nextStage() {
        this.currentStage++;
        const layoutIndex = ((this.currentStage - 1) % 10) + 1;
        const layout = this.stageLayouts[layoutIndex];
        if (layout) {
            const player = window.__GAME__ && window.__GAME__.player;
            this.loadLayout(layout, player);
            if (window.__GAME__ && typeof window.__GAME__.updateHUD === 'function') {
                window.__GAME__.updateHUD();
            }
        } else {
            if (window.__GAME__ && window.__GAME__.uiController) {
                window.__GAME__.uiController.showOverlay('game-completed-overlay');
            }
        }
    }
}

export default StageManager;

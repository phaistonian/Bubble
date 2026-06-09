import * as THREE from 'three';

export class ParticleManager {
    constructor(scene) {
        this.scene = scene;
        this.particles = [];
        this.tempLights = [];
        this.maxParticles = 100;
    }

    spawnBubblePop(x, y) {
        if (this.particles.length > this.maxParticles) return;
        
        const count = 3;
        const colors = [0x22c55e, 0xa3e635, 0x4ade80];

        for (let i = 0; i < count; i++) {
            const color = colors[i % colors.length];
            const mat = new THREE.MeshBasicMaterial({
                color: color,
                transparent: true,
                opacity: 0.9
            });
            const size = 0.08;
            const geo = new THREE.SphereGeometry(size, 4, 4);
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(x, y, (Math.random() - 0.5) * 0.3);
            this.scene.add(mesh);

            const angle = (i / count) * Math.PI * 2;
            const speed = 3;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;

            this.particles.push({
                mesh: mesh,
                vx: vx,
                vy: vy,
                vz: 0,
                gravity: -3,
                life: 0.5,
                maxLife: 0.5,
                type: 'bubble'
            });
        }
    }

    spawnEnemyDefeat(x, y) {
        if (this.particles.length > this.maxParticles) return;
        
        const count = 5;
        const colors = [0x8b5cf6, 0xf472b6, 0xfbbf24];

        for (let i = 0; i < count; i++) {
            const color = colors[i % colors.length];
            const mat = new THREE.MeshBasicMaterial({
                color: color,
                transparent: true,
                opacity: 0.95
            });
            const size = 0.12;
            const geo = new THREE.BoxGeometry(size, size, size);
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(x, y, (Math.random() - 0.5) * 0.4);
            this.scene.add(mesh);

            const vx = (Math.random() - 0.5) * 6;
            const vy = Math.random() * 6 + 3;
            const vz = (Math.random() - 0.5) * 3;

            this.particles.push({
                mesh: mesh,
                vx: vx,
                vy: vy,
                vz: vz,
                gravity: -15,
                life: 1.0,
                maxLife: 1.0,
                type: 'enemy',
                spinX: (Math.random() - 0.5) * 8,
                spinY: (Math.random() - 0.5) * 8,
                spinZ: (Math.random() - 0.5) * 8
            });
        }
    }

    update(deltaTime) {
        this.particles = this.particles.filter(p => {
            p.life -= deltaTime;
            if (p.life <= 0) {
                this.scene.remove(p.mesh);
                if (p.mesh.geometry) p.mesh.geometry.dispose();
                if (p.mesh.material) p.mesh.material.dispose();
                return false;
            }

            p.vy += (p.gravity || 0) * deltaTime;

            p.mesh.position.x += p.vx * deltaTime;
            p.mesh.position.y += p.vy * deltaTime;
            p.mesh.position.z += p.vz * deltaTime;

            if (p.spinX) p.mesh.rotation.x += p.spinX * deltaTime;
            if (p.spinY) p.mesh.rotation.y += p.spinY * deltaTime;
            if (p.spinZ) p.mesh.rotation.z += p.spinZ * deltaTime;

            const ratio = p.life / p.maxLife;
            p.mesh.scale.set(ratio, ratio, ratio);
            if (p.mesh.material) {
                p.mesh.material.opacity = ratio;
            }

            return true;
        });

        this.tempLights = this.tempLights.filter(tl => {
            tl.life -= deltaTime;
            if (tl.life <= 0) {
                this.scene.remove(tl.light);
                if (tl.light.dispose) tl.light.dispose();
                return false;
            }

            const ratio = tl.life / tl.maxLife;
            tl.light.intensity = tl.initialIntensity * ratio;
            return true;
        });
    }

    clear() {
        this.particles.forEach(p => {
            this.scene.remove(p.mesh);
            if (p.mesh.geometry) p.mesh.geometry.dispose();
            if (p.mesh.material) p.mesh.material.dispose();
        });
        this.particles = [];

        this.tempLights.forEach(tl => {
            this.scene.remove(tl.light);
        });
        this.tempLights = [];
    }
}

export default ParticleManager;

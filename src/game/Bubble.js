import * as THREE from 'three';

export class Bubble {
    constructor(x, y, facing = 'right', scene = null) {
        this.x = x;
        this.y = y;
        this.vx = facing === 'right' ? 12 : -12;
        this.vy = 0;
        this.facing = facing;
        this.isTrapped = false;
        this.age = 0;
        this.horizontalTime = 0.5;
        this.mesh = null;
        this.scene = scene;
        this.baseScale = 0.4;

        if (scene) {
            const geo = new THREE.SphereGeometry(this.baseScale, 12, 12);
            const mat = new THREE.MeshStandardMaterial({
                color: 0xbbf7d0,
                roughness: 0.1,
                metalness: 0.0,
                transparent: true,
                opacity: 0.6,
                emissive: 0x4ade80,
                emissiveIntensity: 0.3
            });
            this.mesh = new THREE.Mesh(geo, mat);
            this.mesh.position.set(x, y, 0);

            const highlightGeo = new THREE.SphereGeometry(0.08, 6, 6);
            const highlightMat = new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.8
            });
            const highlight = new THREE.Mesh(highlightGeo, highlightMat);
            highlight.position.set(0.12, 0.15, 0.15);
            this.mesh.add(highlight);

            scene.add(this.mesh);
        }
    }

    update(deltaTime) {
        if (this.age > 100) {
            this.age /= 1000;
        }
        
        this.age += deltaTime;

        if (this.isTrapped) {
            this.vx = 0;
            this.vy = 0.5;
            this.baseScale = 0.7 + Math.sin(this.age * 3) * 0.03;
        } else {
            const initVx = this.facing === 'right' ? 12 : -12;
            if (this.age < 0.25) {
                this.vx = initVx;
                this.vy = 0;
            } else if (this.age < 0.45) {
                const t = (this.age - 0.25) / 0.2;
                this.vx = initVx * (1 - t);
                this.vy = 2.5 * t;
            } else {
                this.vx = 0;
                this.vy = 2.5;
            }
        }

        this.x += this.vx * deltaTime;
        this.y += this.vy * deltaTime;

        if (this.x < 0) this.x += 32;
        if (this.x >= 32) this.x -= 32;
        if (this.y < 0) this.y += 18;
        if (this.y >= 18) this.y -= 18;

        if (this.mesh) {
            const pulse = Math.sin(this.age * 8) * 0.04;
            const scale = this.baseScale / 0.4;
            this.mesh.scale.set(scale + pulse, scale + pulse, scale + pulse);
            
            if (this.mesh.material) {
                this.mesh.material.opacity = 0.6 + Math.sin(this.age * 8) * 0.08;
            }

            this.mesh.rotation.y += deltaTime * 1.0;

            const wobble = Math.sin(this.age * 10) * 0.08;
            this.mesh.position.set(this.x + wobble, this.y, 0);
        }
    }

    destroy() {
        if (this.mesh && this.scene) {
            this.scene.remove(this.mesh);
            this.mesh.traverse(child => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) child.material.dispose();
                if (child.dispose) child.dispose();
            });
        }
    }
}

export default Bubble;

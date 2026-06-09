import * as THREE from 'three';

export class Player {
    constructor(x, y, z, scene, isPlayer2 = false) {
        this.x = x !== undefined ? x : 0;
        this.y = y !== undefined ? y : 0;
        this.z = z !== undefined ? z : 0;
        this.vx = 0;
        this.vy = 0;
        this.vz = 0;

        this.width = 1.0;
        this.height = 1.6;
        this.depth = 1.0;

        this.facing = 'right';
        this.isGrounded = false;
        this.isInvincible = false;
        this.invincibilityTimer = 0;
        this.lives = 3;

        this.isCollidingWithRemote = false;
        this.wantsDropDown = false;
        this.jumpRequested = false;
        this.jumpBufferTimer = 0;
        this.coyoteTimer = 0;
        this.wasGrounded = false;

        this.isPlayer2 = isPlayer2;
        this.scene = scene;
        this.knockbackTimer = 0;
        this.walkCycle = 0;
        this.breatheCycle = 0;
        this.mesh = this.createVisualMesh();
        this.mesh.position.set(this.x, this.y, this.z);
        if (this.scene) {
            this.scene.add(this.mesh);
        }
    }

    createVisualMesh() {
        const group = new THREE.Group();
        const bodyColor = this.isPlayer2 ? 0x3b82f6 : 0x22c55e;
        const bellyColor = this.isPlayer2 ? 0x93c5fd : 0x86efac;

        const bodyMat = new THREE.MeshStandardMaterial({
            color: bodyColor, roughness: 0.5, metalness: 0.0
        });
        const bellyMat = new THREE.MeshStandardMaterial({
            color: bellyColor, roughness: 0.6, metalness: 0.0
        });

        const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 16), bodyMat);
        body.position.y = 0.5;
        body.scale.set(1.0, 1.1, 0.9);
        group.add(body);
        this.torso = body;

        const belly = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 12), bellyMat);
        belly.position.set(0.15, 0.45, 0);
        belly.scale.set(0.7, 0.8, 0.8);
        group.add(belly);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 16), bodyMat);
        head.position.set(0.1, 1.1, 0);
        group.add(head);
        this.head = head;

        const snout = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), bodyMat);
        snout.position.set(0.35, 1.0, 0);
        snout.scale.set(1.0, 0.7, 0.8);
        group.add(snout);

        const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const eyeBlackMat = new THREE.MeshBasicMaterial({ color: 0x000000 });

        const lew = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), eyeWhiteMat);
        lew.position.set(0.28, 1.2, 0.22);
        group.add(lew);
        this.leftEyeWhite = lew;
        
        const leb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), eyeBlackMat);
        leb.position.set(0.35, 1.2, 0.25);
        group.add(leb);
        this.leftEyeBlack = leb;

        const rew = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), eyeWhiteMat);
        rew.position.set(0.28, 1.2, -0.22);
        group.add(rew);
        this.rightEyeWhite = rew;
        
        const reb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), eyeBlackMat);
        reb.position.set(0.35, 1.2, -0.25);
        group.add(reb);
        this.rightEyeBlack = reb;

        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 8), bodyMat);
        tail.position.set(-0.45, 0.4, 0);
        tail.rotation.z = Math.PI / 2;
        group.add(tail);
        this.tail = tail;

        const legMat = bodyMat;
        const legGeo = new THREE.CapsuleGeometry(0.1, 0.15, 6, 8);

        const leftLeg = new THREE.Mesh(legGeo, legMat);
        leftLeg.position.set(0.1, 0.15, 0.25);
        group.add(leftLeg);
        this.leftLeg = leftLeg;

        const rightLeg = new THREE.Mesh(legGeo, legMat);
        rightLeg.position.set(0.1, 0.15, -0.25);
        group.add(rightLeg);
        this.rightLeg = rightLeg;

        const armGeo = new THREE.CapsuleGeometry(0.07, 0.12, 6, 8);
        const leftArm = new THREE.Mesh(armGeo, bodyMat);
        leftArm.position.set(0.3, 0.65, 0.35);
        leftArm.rotation.z = -0.4;
        group.add(leftArm);
        this.leftArm = leftArm;

        const rightArm = new THREE.Mesh(armGeo, bodyMat);
        rightArm.position.set(0.3, 0.65, -0.35);
        rightArm.rotation.z = -0.4;
        group.add(rightArm);
        this.rightArm = rightArm;

        group.traverse(child => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });

        return group;
    }

    updateControls(keys) {
        if (this.knockbackTimer > 0) return;
        const speed = 6.0;
        const left = keys ? !!(keys['ArrowLeft'] || keys['KeyA']) : false;
        const right = keys ? !!(keys['ArrowRight'] || keys['KeyD']) : false;
        const down = keys ? !!(keys['ArrowDown'] || keys['KeyS']) : false;
        const jump = keys ? !!keys['Space'] : false;

        if (left && !right) {
            this.vx = -speed;
            this.facing = 'left';
        } else if (right && !left) {
            this.vx = speed;
            this.facing = 'right';
        } else {
            this.vx = 0;
        }

        const actualJump = jump || this.jumpRequested;
        this.jumpRequested = false;

        if (actualJump) {
            this.jumpBufferTimer = 0.12;
        }

        if (down && actualJump) {
            this.wantsDropDown = true;
        } else {
            this.wantsDropDown = false;
        }

        if (this.mesh) {
            if (this.facing === 'left') {
                this.mesh.rotation.y = Math.PI;
            } else {
                this.mesh.rotation.y = 0;
            }
        }
    }

    update(deltaTime) {
        if (this.knockbackTimer > 0) {
            this.knockbackTimer -= deltaTime;
            if (this.knockbackTimer <= 0) {
                this.knockbackTimer = 0;
                this.vx = 0;
            }
        }
        if (this.isInvincible) {
            this.invincibilityTimer -= deltaTime;
            if (this.invincibilityTimer <= 0) {
                this.isInvincible = false;
                this.mesh.visible = true;
            } else {
                this.mesh.visible = Math.floor(this.invincibilityTimer * 10) % 2 === 0;
            }
        }

        if (this.jumpBufferTimer > 0) {
            this.jumpBufferTimer -= deltaTime;
        }

        if (this.wasGrounded && !this.isGrounded && this.vy <= 0) {
            this.coyoteTimer = 0.1;
        }
        if (this.coyoteTimer > 0) {
            this.coyoteTimer -= deltaTime;
        }

        const canJump = this.isGrounded || this.coyoteTimer > 0;
        if (this.jumpBufferTimer > 0 && canJump && !this.wantsDropDown) {
            const jumpPower = 15.5;
            this.vy = jumpPower;
            this.isGrounded = false;
            this.coyoteTimer = 0;
            this.jumpBufferTimer = 0;
            if (window.__GAME__ && window.__GAME__.audioManager) {
                window.__GAME__.audioManager.playSound('jump');
            }
        }

        this.wasGrounded = this.isGrounded;

        this.breatheCycle += deltaTime * 2;
        if (this.torso) {
            const breathe = Math.sin(this.breatheCycle) * 0.02;
            this.torso.scale.set(1 + breathe, 1, 1 + breathe);
        }

        const isMoving = Math.abs(this.vx) > 0.5;
        if (isMoving && this.isGrounded) {
            this.walkCycle += deltaTime * 14;
            const legSwing = Math.sin(this.walkCycle) * 0.3;
            if (this.leftLeg) {
                this.leftLeg.rotation.x = legSwing;
                this.leftFoot.position.y = 0.05 + Math.max(0, Math.sin(this.walkCycle)) * 0.08;
            }
            if (this.rightLeg) {
                this.rightLeg.rotation.x = -legSwing;
                this.rightFoot.position.y = 0.05 + Math.max(0, -Math.sin(this.walkCycle)) * 0.08;
            }
            if (this.leftArm) this.leftArm.rotation.x = -legSwing * 0.5;
            if (this.rightArm) this.rightArm.rotation.x = legSwing * 0.5;
            if (this.tail) this.tail.rotation.y = Math.sin(this.walkCycle * 0.5) * 0.15;
        } else {
            this.walkCycle = 0;
            if (this.leftLeg) this.leftLeg.rotation.x = 0;
            if (this.rightLeg) this.rightLeg.rotation.x = 0;
            if (this.leftFoot) this.leftFoot.position.y = 0.05;
            if (this.rightFoot) this.rightFoot.position.y = 0.05;
            if (this.leftArm) this.leftArm.rotation.x = 0;
            if (this.rightArm) this.rightArm.rotation.x = 0;
            if (this.tail) this.tail.rotation.y = Math.sin(this.breatheCycle * 0.5) * 0.05;
        }

        if (!this.isGrounded) {
            if (this.vy > 2) {
                if (this.leftArm) this.leftArm.rotation.x = -0.5;
                if (this.rightArm) this.rightArm.rotation.x = -0.5;
            } else if (this.vy < -2) {
                if (this.leftLeg) this.leftLeg.rotation.x = 0.2;
                if (this.rightLeg) this.rightLeg.rotation.x = -0.2;
            }
        }
    }

    takeDamage(enemyX) {
        if (this.isInvincible) return;
        this.lives--;
        this.isInvincible = true;
        this.invincibilityTimer = 2.0;

        if (window.__GAME__ && window.__GAME__.audioManager) {
            window.__GAME__.audioManager.playSound('death');
        }

        const knockbackDir = (enemyX !== undefined) ? ((this.x < enemyX) ? -1 : 1) : -1;
        this.vx = knockbackDir * 8;
        this.vy = 6;
        this.knockbackTimer = 0.2;
    }

    destroy() {
        if (this.scene && this.mesh) {
            this.scene.remove(this.mesh);
        }
    }
}

export default Player;

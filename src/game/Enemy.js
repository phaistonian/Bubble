import * as THREE from 'three';

export class Enemy {
    constructor(x = 10, y = 5, vx = 1.5, vy = 0, scene = null, type = 'zenchan') {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.type = type;
        this.isDead = false;
        this.isAngry = false;
        this.isTrapped = false;
        this.trappedBy = null;
        this.jitterCount = 0;
        this.turnCooldown = 0;
        this.trappedByBubble = null;
        this.walkCycle = 0;
        this.aiTimer = 0;
        this.aiState = 'patrol';
        this.projectiles = [];

        switch (type) {
            case 'banabou':
                this.width = 0.7;
                this.height = 0.9;
                this.baseSpeed = Math.abs(vx) || 1.8;
                this.isFlying = true;
                this.floatPhase = Math.random() * Math.PI * 2;
                break;
            case 'pulpul':
                this.width = 0.8;
                this.height = 0.6;
                this.baseSpeed = Math.abs(vx) || 2.5;
                this.isFlying = true;
                this.floatPhase = Math.random() * Math.PI * 2;
                this.swoopTimer = 0;
                break;
            case 'drunk':
                this.width = 0.9;
                this.height = 1.0;
                this.baseSpeed = Math.abs(vx) || 1.2;
                this.isFlying = false;
                this.throwTimer = 2 + Math.random() * 2;
                break;
            case 'hidegons':
                this.width = 0.85;
                this.height = 0.7;
                this.baseSpeed = Math.abs(vx) || 3.0;
                this.isFlying = false;
                this.jumpTimer = 1.5 + Math.random() * 2;
                break;
            default:
                this.width = 0.8;
                this.height = 0.8;
                this.baseSpeed = Math.abs(vx) || 1.5;
                this.isFlying = false;
                break;
        }

        this.scene = scene;
        this.mesh = null;

        if (this.scene) {
            this.mesh = this._createMesh();
            this.mesh.position.set(this.x, this.y, 0);
            this.scene.add(this.mesh);
        }
    }

    _createMesh() {
        switch (this.type) {
            case 'banabou': return this._createBanabou();
            case 'pulpul': return this._createPulpul();
            case 'drunk': return this._createDrunk();
            case 'hidegons': return this._createHidegons();
            default: return this._createZenChan();
        }
    }

    _createZenChan() {
        const group = new THREE.Group();
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.4, metalness: 0.1 });
        this.bodyMat = bodyMat;

        const bodyGeo = new THREE.SphereGeometry(0.32, 16, 16);
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.35;
        body.scale.set(1.0, 0.9, 0.9);
        group.add(body);
        this.body = body;

        const headGeo = new THREE.SphereGeometry(0.25, 14, 14);
        const head = new THREE.Mesh(headGeo, bodyMat);
        head.position.set(0.05, 0.6, 0);
        group.add(head);

        const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
        const eyePupilMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1 });
        const eyeWhiteGeo = new THREE.SphereGeometry(0.09, 10, 10);
        const eyePupilGeo = new THREE.SphereGeometry(0.05, 8, 8);

        const lEye = new THREE.Mesh(eyeWhiteGeo, eyeWhiteMat);
        lEye.position.set(0.22, 0.68, 0.15);
        group.add(lEye);
        const lPupil = new THREE.Mesh(eyePupilGeo, eyePupilMat);
        lPupil.position.set(0.28, 0.68, 0.17);
        group.add(lPupil);
        const rEye = new THREE.Mesh(eyeWhiteGeo, eyeWhiteMat);
        rEye.position.set(0.22, 0.68, -0.15);
        group.add(rEye);
        const rPupil = new THREE.Mesh(eyePupilGeo, eyePupilMat);
        rPupil.position.set(0.28, 0.68, -0.17);
        group.add(rPupil);

        const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 });
        this.shoeMat = shoeMat;
        const shoeGeo = new THREE.CapsuleGeometry(0.08, 0.1, 6, 8);
        const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
        lShoe.position.set(0.12, 0.08, 0.15);
        lShoe.rotation.z = Math.PI / 2;
        group.add(lShoe);
        this.leftShoe = lShoe;
        const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
        rShoe.position.set(0.12, 0.08, -0.15);
        rShoe.rotation.z = Math.PI / 2;
        group.add(rShoe);
        this.rightShoe = rShoe;

        const legMat = new THREE.MeshStandardMaterial({ color: 0x6d28d9 });
        const legGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.12, 6);
        const lLeg = new THREE.Mesh(legGeo, legMat);
        lLeg.position.set(0.1, 0.18, 0.15);
        group.add(lLeg);
        this.leftLeg = lLeg;
        const rLeg = new THREE.Mesh(legGeo, legMat);
        rLeg.position.set(0.1, 0.18, -0.15);
        group.add(rLeg);
        this.rightLeg = rLeg;

        const bowMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.3 });
        this.bowMat = bowMat;
        const bowGeo = new THREE.ConeGeometry(0.06, 0.15, 6);
        const lBow = new THREE.Mesh(bowGeo, bowMat);
        lBow.position.set(-0.15, 0.82, 0.1);
        lBow.rotation.z = Math.PI / 2;
        group.add(lBow);
        const rBow = new THREE.Mesh(bowGeo, bowMat);
        rBow.position.set(-0.15, 0.82, -0.1);
        rBow.rotation.z = -Math.PI / 2;
        group.add(rBow);
        const knot = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), bowMat);
        knot.position.set(-0.15, 0.82, 0);
        group.add(knot);

        const keyMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.5 });
        this.keyMat = keyMat;
        const keyStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8), keyMat);
        keyStem.position.set(-0.42, 0.35, 0);
        keyStem.rotation.z = Math.PI / 2;
        group.add(keyStem);
        this.keyStem = keyStem;
        const keyHandle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 8, 16), keyMat);
        keyHandle.position.set(-0.55, 0.35, 0);
        keyHandle.rotation.y = Math.PI / 2;
        group.add(keyHandle);
        this.keyHandle = keyHandle;

        const light = new THREE.PointLight(0x8b5cf6, 0.5, 3);
        light.position.set(0, 0.5, 0);
        group.add(light);
        this.enemyLight = light;

        group.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
        return group;
    }

    _createBanabou() {
        const group = new THREE.Group();
        const ghostMat = new THREE.MeshStandardMaterial({
            color: 0xf9a8d4, roughness: 0.3, metalness: 0.0,
            transparent: true, opacity: 0.85,
            emissive: 0xf472b6, emissiveIntensity: 0.2
        });
        this.bodyMat = ghostMat;

        const bodyGeo = new THREE.SphereGeometry(0.35, 16, 16);
        const body = new THREE.Mesh(bodyGeo, ghostMat);
        body.position.y = 0.45;
        body.scale.set(1.0, 1.2, 0.9);
        group.add(body);
        this.body = body;

        const tailGeo = new THREE.ConeGeometry(0.3, 0.4, 8);
        const tail = new THREE.Mesh(tailGeo, ghostMat);
        tail.position.set(0, 0.05, 0);
        group.add(tail);

        for (let i = 0; i < 4; i++) {
            const wispGeo = new THREE.SphereGeometry(0.08, 6, 6);
            const wisp = new THREE.Mesh(wispGeo, ghostMat);
            const angle = (i / 4) * Math.PI * 2;
            wisp.position.set(Math.cos(angle) * 0.25, -0.05, Math.sin(angle) * 0.25);
            group.add(wisp);
        }

        const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.3 });
        const pupilMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b });
        const eyeGeo = new THREE.SphereGeometry(0.08, 8, 8);
        const pupilGeo = new THREE.SphereGeometry(0.045, 6, 6);

        const lEye = new THREE.Mesh(eyeGeo, eyeMat);
        lEye.position.set(0.25, 0.55, 0.15);
        group.add(lEye);
        const lPupil = new THREE.Mesh(pupilGeo, pupilMat);
        lPupil.position.set(0.3, 0.55, 0.17);
        group.add(lPupil);
        const rEye = new THREE.Mesh(eyeGeo, eyeMat);
        rEye.position.set(0.25, 0.55, -0.15);
        group.add(rEye);
        const rPupil = new THREE.Mesh(pupilGeo, pupilMat);
        rPupil.position.set(0.3, 0.55, -0.17);
        group.add(rPupil);

        const mouthGeo = new THREE.SphereGeometry(0.06, 8, 4);
        const mouthMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b });
        const mouth = new THREE.Mesh(mouthGeo, mouthMat);
        mouth.position.set(0.3, 0.38, 0);
        mouth.scale.set(1.0, 0.5, 0.8);
        group.add(mouth);

        const light = new THREE.PointLight(0xf472b6, 0.8, 4);
        light.position.set(0, 0.5, 0);
        group.add(light);
        this.enemyLight = light;

        group.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
        return group;
    }

    _createPulpul() {
        const group = new THREE.Group();
        const batMat = new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.4 });
        this.bodyMat = batMat;

        const bodyGeo = new THREE.SphereGeometry(0.22, 12, 12);
        const body = new THREE.Mesh(bodyGeo, batMat);
        body.position.y = 0.3;
        body.scale.set(1.2, 0.9, 1.0);
        group.add(body);
        this.body = body;

        const wingMat = new THREE.MeshStandardMaterial({
            color: 0x6d28d9, roughness: 0.5, side: THREE.DoubleSide
        });
        this.wingMat = wingMat;

        const wingShape = new THREE.Shape();
        wingShape.moveTo(0, 0);
        wingShape.quadraticCurveTo(0.3, 0.15, 0.5, 0.05);
        wingShape.quadraticCurveTo(0.4, -0.05, 0.3, -0.1);
        wingShape.quadraticCurveTo(0.15, -0.05, 0, 0);
        const wingGeo = new THREE.ShapeGeometry(wingShape);

        const lWing = new THREE.Mesh(wingGeo, wingMat);
        lWing.position.set(0, 0.35, 0.15);
        lWing.rotation.y = -0.3;
        group.add(lWing);
        this.leftWing = lWing;

        const rWing = new THREE.Mesh(wingGeo, wingMat);
        rWing.position.set(0, 0.35, -0.15);
        rWing.rotation.y = 0.3;
        rWing.scale.z = -1;
        group.add(rWing);
        this.rightWing = rWing;

        const earMat = new THREE.MeshStandardMaterial({ color: 0x5b21b6 });
        const earGeo = new THREE.ConeGeometry(0.06, 0.18, 6);
        const lEar = new THREE.Mesh(earGeo, earMat);
        lEar.position.set(0.05, 0.55, 0.1);
        group.add(lEar);
        const rEar = new THREE.Mesh(earGeo, earMat);
        rEar.position.set(0.05, 0.55, -0.1);
        group.add(rEar);

        const eyeMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xfbbf24, emissiveIntensity: 0.5 });
        const eyeGeo = new THREE.SphereGeometry(0.05, 8, 8);
        const lEye = new THREE.Mesh(eyeGeo, eyeMat);
        lEye.position.set(0.2, 0.35, 0.1);
        group.add(lEye);
        const rEye = new THREE.Mesh(eyeGeo, eyeMat);
        rEye.position.set(0.2, 0.35, -0.1);
        group.add(rEye);

        const fangGeo = new THREE.ConeGeometry(0.02, 0.08, 4);
        const fangMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
        const lFang = new THREE.Mesh(fangGeo, fangMat);
        lFang.position.set(0.2, 0.2, 0.05);
        lFang.rotation.z = Math.PI;
        group.add(lFang);
        const rFang = new THREE.Mesh(fangGeo, fangMat);
        rFang.position.set(0.2, 0.2, -0.05);
        rFang.rotation.z = Math.PI;
        group.add(rFang);

        const light = new THREE.PointLight(0x7c3aed, 0.5, 3);
        light.position.set(0, 0.3, 0);
        group.add(light);
        this.enemyLight = light;

        group.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
        return group;
    }

    _createDrunk() {
        const group = new THREE.Group();
        const robeMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.5 });
        this.bodyMat = robeMat;

        const bodyGeo = new THREE.CapsuleGeometry(0.3, 0.4, 8, 12);
        const body = new THREE.Mesh(bodyGeo, robeMat);
        body.position.y = 0.45;
        group.add(body);
        this.body = body;

        const hatMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4 });
        const hatBrimGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.04, 12);
        const hatBrim = new THREE.Mesh(hatBrimGeo, hatMat);
        hatBrim.position.set(0, 0.85, 0);
        group.add(hatBrim);
        const hatTopGeo = new THREE.ConeGeometry(0.2, 0.4, 8);
        const hatTop = new THREE.Mesh(hatTopGeo, hatMat);
        hatTop.position.set(0, 1.1, 0);
        group.add(hatTop);

        const starMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xfbbf24, emissiveIntensity: 0.5 });
        const starGeo = new THREE.OctahedronGeometry(0.05, 0);
        const star = new THREE.Mesh(starGeo, starMat);
        star.position.set(0.12, 1.05, 0.12);
        group.add(star);

        const faceMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 });
        const faceGeo = new THREE.SphereGeometry(0.2, 12, 12);
        const face = new THREE.Mesh(faceGeo, faceMat);
        face.position.set(0.1, 0.72, 0);
        group.add(face);

        const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
        const eyeGeo = new THREE.SphereGeometry(0.035, 6, 6);
        const lEye = new THREE.Mesh(eyeGeo, eyeMat);
        lEye.position.set(0.27, 0.75, 0.08);
        group.add(lEye);
        const rEye = new THREE.Mesh(eyeGeo, eyeMat);
        rEye.position.set(0.27, 0.75, -0.08);
        group.add(rEye);

        const noseMat = new THREE.MeshStandardMaterial({ color: 0xef4444 });
        const noseGeo = new THREE.SphereGeometry(0.04, 6, 6);
        const nose = new THREE.Mesh(noseGeo, noseMat);
        nose.position.set(0.3, 0.7, 0);
        group.add(nose);

        const shoeMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12 });
        this.shoeMat = shoeMat;
        const shoeGeo = new THREE.CapsuleGeometry(0.08, 0.1, 6, 8);
        const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
        lShoe.position.set(0.1, 0.08, 0.15);
        lShoe.rotation.z = Math.PI / 2;
        group.add(lShoe);
        this.leftShoe = lShoe;
        const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
        rShoe.position.set(0.1, 0.08, -0.15);
        rShoe.rotation.z = Math.PI / 2;
        group.add(rShoe);
        this.rightShoe = rShoe;

        const legGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.15, 6);
        const legMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a });
        const lLeg = new THREE.Mesh(legGeo, legMat);
        lLeg.position.set(0.08, 0.18, 0.15);
        group.add(lLeg);
        this.leftLeg = lLeg;
        const rLeg = new THREE.Mesh(legGeo, legMat);
        rLeg.position.set(0.08, 0.18, -0.15);
        group.add(rLeg);
        this.rightLeg = rLeg;

        const wandMat = new THREE.MeshStandardMaterial({ color: 0x78350f });
        const wandGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6);
        const wand = new THREE.Mesh(wandGeo, wandMat);
        wand.position.set(0.35, 0.55, 0);
        wand.rotation.z = -0.5;
        group.add(wand);
        this.wand = wand;

        const light = new THREE.PointLight(0x3b82f6, 0.6, 3);
        light.position.set(0, 0.6, 0);
        group.add(light);
        this.enemyLight = light;

        group.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
        return group;
    }

    _createHidegons() {
        const group = new THREE.Group();
        const scaleMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4, metalness: 0.1 });
        this.bodyMat = scaleMat;

        const bodyGeo = new THREE.CapsuleGeometry(0.28, 0.3, 8, 12);
        const body = new THREE.Mesh(bodyGeo, scaleMat);
        body.position.y = 0.35;
        body.scale.set(1.1, 0.85, 0.9);
        group.add(body);
        this.body = body;

        const bellyMat = new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.5 });
        const bellyGeo = new THREE.SphereGeometry(0.22, 10, 10);
        const belly = new THREE.Mesh(bellyGeo, bellyMat);
        belly.position.set(0.08, 0.3, 0);
        belly.scale.set(0.8, 0.7, 0.7);
        group.add(belly);

        const headGeo = new THREE.SphereGeometry(0.22, 12, 12);
        const head = new THREE.Mesh(headGeo, scaleMat);
        head.position.set(0.15, 0.55, 0);
        group.add(head);

        const snoutGeo = new THREE.SphereGeometry(0.12, 8, 8);
        const snout = new THREE.Mesh(snoutGeo, scaleMat);
        snout.position.set(0.35, 0.5, 0);
        snout.scale.set(1.2, 0.7, 0.8);
        group.add(snout);

        const eyeMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xfbbf24, emissiveIntensity: 0.3 });
        const eyeGeo = new THREE.SphereGeometry(0.05, 8, 8);
        const lEye = new THREE.Mesh(eyeGeo, eyeMat);
        lEye.position.set(0.25, 0.62, 0.15);
        group.add(lEye);
        const rEye = new THREE.Mesh(eyeGeo, eyeMat);
        rEye.position.set(0.25, 0.62, -0.15);
        group.add(rEye);

        const pupilMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
        const pupilGeo = new THREE.SphereGeometry(0.025, 6, 6);
        const lPupil = new THREE.Mesh(pupilGeo, pupilMat);
        lPupil.position.set(0.29, 0.63, 0.16);
        group.add(lPupil);
        const rPupil = new THREE.Mesh(pupilGeo, pupilMat);
        rPupil.position.set(0.29, 0.63, -0.16);
        group.add(rPupil);

        const spikeMat = new THREE.MeshStandardMaterial({ color: 0x15803d });
        const spikeGeo = new THREE.ConeGeometry(0.04, 0.12, 4);
        for (let i = 0; i < 5; i++) {
            const spike = new THREE.Mesh(spikeGeo, spikeMat);
            spike.position.set(-0.1 + i * -0.08, 0.55 - i * 0.04, 0);
            spike.rotation.z = 0.3 + i * 0.1;
            group.add(spike);
        }

        const tailGeo = new THREE.ConeGeometry(0.12, 0.45, 6);
        const tail = new THREE.Mesh(tailGeo, scaleMat);
        tail.position.set(-0.4, 0.3, 0);
        tail.rotation.z = Math.PI / 2;
        group.add(tail);
        this.tail = tail;

        const clawMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7 });
        const clawGeo = new THREE.ConeGeometry(0.03, 0.08, 4);
        const shoeMat = new THREE.MeshStandardMaterial({ color: 0x16a34a });
        this.shoeMat = shoeMat;
        const footGeo = new THREE.SphereGeometry(0.09, 8, 8);
        const lFoot = new THREE.Mesh(footGeo, shoeMat);
        lFoot.position.set(0.1, 0.06, 0.15);
        lFoot.scale.set(1.2, 0.5, 0.8);
        group.add(lFoot);
        this.leftShoe = lFoot;
        const rFoot = new THREE.Mesh(footGeo, shoeMat);
        rFoot.position.set(0.1, 0.06, -0.15);
        rFoot.scale.set(1.2, 0.5, 0.8);
        group.add(rFoot);
        this.rightShoe = rFoot;

        for (let side of [0.15, -0.15]) {
            for (let i = 0; i < 3; i++) {
                const claw = new THREE.Mesh(clawGeo, clawMat);
                claw.position.set(0.15 + i * 0.03, 0.02, side);
                claw.rotation.z = Math.PI;
                group.add(claw);
            }
        }

        const legGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.12, 6);
        const legMat = new THREE.MeshStandardMaterial({ color: 0x15803d });
        const lLeg = new THREE.Mesh(legGeo, legMat);
        lLeg.position.set(0.08, 0.15, 0.15);
        group.add(lLeg);
        this.leftLeg = lLeg;
        const rLeg = new THREE.Mesh(legGeo, legMat);
        rLeg.position.set(0.08, 0.15, -0.15);
        group.add(rLeg);
        this.rightLeg = rLeg;

        const light = new THREE.PointLight(0x22c55e, 0.5, 3);
        light.position.set(0, 0.4, 0);
        group.add(light);
        this.enemyLight = light;

        group.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
        return group;
    }

    update(deltaTime) {
        this.walkCycle += deltaTime * (this.isAngry ? 16 : 10);
        this.aiTimer += deltaTime;

        if (this.keyStem) this.keyStem.rotation.x += deltaTime * 6;
        if (this.keyHandle) this.keyHandle.rotation.x += deltaTime * 6;
        if (this.turnCooldown > 0) this.turnCooldown -= deltaTime;

        if (this.type === 'pulpul') {
            this.floatPhase += deltaTime * 3;
            const flapAngle = Math.sin(this.floatPhase * 3) * 0.6;
            if (this.leftWing) this.leftWing.rotation.z = flapAngle;
            if (this.rightWing) this.rightWing.rotation.z = -flapAngle;
        }

        if (this.type === 'banabou') {
            this.floatPhase += deltaTime * 2;
            if (this.body) {
                this.body.scale.y = 1.2 + Math.sin(this.floatPhase) * 0.1;
                this.body.scale.x = 1.0 - Math.sin(this.floatPhase) * 0.05;
            }
            if (this.mesh) {
                this.mesh.children.forEach((c, i) => {
                    if (i > 2 && i < 7) {
                        c.position.y = -0.05 + Math.sin(this.floatPhase + i) * 0.05;
                    }
                });
            }
        }

        if (this.type === 'drunk') {
            if (this.wand) {
                this.wand.rotation.z = -0.5 + Math.sin(this.walkCycle * 0.5) * 0.2;
            }
        }

        if (this.type === 'hidegons') {
            if (this.tail) {
                this.tail.rotation.y = Math.sin(this.walkCycle * 0.7) * 0.3;
            }
        }

        const isMoving = Math.abs(this.vx) > 0.1 && !this.isTrapped;
        if (isMoving && !this.isFlying) {
            const bounce = Math.abs(Math.sin(this.walkCycle)) * 0.05;
            if (this.body) this.body.position.y = (this.type === 'drunk' ? 0.45 : 0.35) + bounce;
            const legSwing = Math.sin(this.walkCycle) * 0.25;
            if (this.leftLeg) this.leftLeg.rotation.x = legSwing;
            if (this.rightLeg) this.rightLeg.rotation.x = -legSwing;
            if (this.leftShoe) this.leftShoe.position.x = 0.12 + Math.sin(this.walkCycle) * 0.04;
            if (this.rightShoe) this.rightShoe.position.x = 0.12 - Math.sin(this.walkCycle) * 0.04;
        }

        if (this.isAngry && this.mesh) {
            if (this.bodyMat) {
                if (this.type === 'banabou') this.bodyMat.color.setHex(0xff6666);
                else if (this.type === 'pulpul') this.bodyMat.color.setHex(0xff2222);
                else if (this.type === 'drunk') this.bodyMat.color.setHex(0x7f1d1d);
                else if (this.type === 'hidegons') this.bodyMat.color.setHex(0xff4444);
                else this.bodyMat.color.setHex(0xff2222);
            }
            if (this.enemyLight) this.enemyLight.color.setHex(0xff2222);
        } else if (!this.isAngry && this.mesh) {
            if (this.bodyMat) {
                if (this.type === 'banabou') this.bodyMat.color.setHex(0xf9a8d4);
                else if (this.type === 'pulpul') this.bodyMat.color.setHex(0x7c3aed);
                else if (this.type === 'drunk') this.bodyMat.color.setHex(0x1e40af);
                else if (this.type === 'hidegons') this.bodyMat.color.setHex(0x16a34a);
                else this.bodyMat.color.setHex(0x8b5cf6);
            }
            if (this.shoeMat) {
                if (this.type === 'zenchan') this.shoeMat.color.setHex(0xf472b6);
                else if (this.type === 'drunk') this.shoeMat.color.setHex(0x7c2d12);
                else if (this.type === 'hidegons') this.shoeMat.color.setHex(0x16a34a);
            }
            if (this.bowMat) this.bowMat.color.setHex(0x3b82f6);
            if (this.keyMat) this.keyMat.color.setHex(0x94a3b8);
            if (this.enemyLight) {
                const colors = { zenchan: 0x8b5cf6, banabou: 0xf472b6, pulpul: 0x7c3aed, drunk: 0x3b82f6, hidegons: 0x22c55e };
                this.enemyLight.color.setHex(colors[this.type] || 0x8b5cf6);
            }
        }
    }

    updateAI(deltaTime, playerX, playerY, platforms) {
        if (this.isDead || this.isTrapped) return null;

        let result = { throwProjectile: null };
        const speedMult = this.isAngry ? 2.5 : 1.0;
        const speed = this.baseSpeed * speedMult;

        if (this.type === 'banabou') {
            this.floatPhase += deltaTime;
            const targetY = playerY + 1.5 + Math.sin(this.floatPhase * 1.5) * 2;
            this.vy = (targetY - this.y) * 2;
            const dx = playerX - this.x;
            let wrappedDx = dx;
            if (wrappedDx > 16) wrappedDx -= 32;
            if (wrappedDx < -16) wrappedDx += 32;
            this.vx = Math.sign(wrappedDx) * speed;
            if (this.aiTimer > 4 + Math.random() * 3) {
                this.aiTimer = 0;
                this.x = Math.random() * 30 + 1;
            }
        } else if (this.type === 'pulpul') {
            this.floatPhase += deltaTime;
            this.swoopTimer -= deltaTime;
            if (this.swoopTimer <= 0) {
                this.swoopTimer = 2 + Math.random() * 3;
                this.aiState = this.aiState === 'swoop' ? 'fly' : 'swoop';
            }
            const baseY = this.aiState === 'swoop' ? playerY + 0.5 : 10 + Math.sin(this.floatPhase) * 4;
            this.vy = (baseY - this.y) * 3;
            const dx = playerX - this.x;
            let wrappedDx = dx;
            if (wrappedDx > 16) wrappedDx -= 32;
            if (wrappedDx < -16) wrappedDx += 32;
            this.vx = Math.sign(wrappedDx) * speed;
        } else if (this.type === 'drunk') {
            this.throwTimer -= deltaTime;
            if (this.throwTimer <= 0) {
                this.throwTimer = 2.5 + Math.random() * 2;
                const dir = playerX > this.x ? 1 : -1;
                result.throwProjectile = {
                    x: this.x + dir * 0.5,
                    y: this.y + 0.6,
                    vx: dir * 6,
                    vy: 3,
                    type: 'bottle'
                };
            }
        } else if (this.type === 'hidegons') {
            this.jumpTimer -= deltaTime;
            if (this.jumpTimer <= 0 && this.isGrounded) {
                this.jumpTimer = 1.5 + Math.random() * 2;
                this.vy = 10;
                this.isGrounded = false;
            }
        }

        return result;
    }

    destroy() {
        if (this.scene && this.mesh) {
            this.scene.remove(this.mesh);
            this.mesh = null;
        }
        this.projectiles.forEach(p => {
            if (p.mesh && this.scene) this.scene.remove(p.mesh);
        });
        this.projectiles = [];
    }
}

export default Enemy;

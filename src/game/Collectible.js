import * as THREE from 'three';

const ITEM_DEFS = {
    apple:       { value: 100,   color: 0xef4444, category: 'fruit' },
    cherry:      { value: 200,   color: 0xf97316, category: 'fruit' },
    grape:       { value: 300,   color: 0x8b5cf6, category: 'fruit' },
    banana:      { value: 400,   color: 0xfbbf24, category: 'fruit' },
    orange:      { value: 500,   color: 0xf97316, category: 'fruit' },
    strawberry:  { value: 600,   color: 0xef4444, category: 'fruit' },
    watermelon:  { value: 800,   color: 0x22c55e, category: 'fruit' },
    donut:       { value: 800,   color: 0xf472b6, category: 'food' },
    cake:        { value: 1000,  color: 0xfbbf24, category: 'food' },
    icecream:    { value: 1000,  color: 0xfce7f3, category: 'food' },
    sushi:       { value: 1500,  color: 0xffffff, category: 'food' },
    hamburger:   { value: 2000,  color: 0xb45309, category: 'food' },
    treasure:    { value: 5000,  color: 0xfbbf24, category: 'special' },
    diamond:     { value: 10000, color: 0x22d3ee, category: 'special' },
    speed_candy: { value: 500,   color: 0x3b82f6, category: 'powerup', powerUp: 'speed' },
    range_candy: { value: 500,   color: 0x8b5cf6, category: 'powerup', powerUp: 'range' },
    rapid_candy: { value: 500,   color: 0xfbbf24, category: 'powerup', powerUp: 'rapid' },
    shoes:       { value: 700,   color: 0xef4444, category: 'powerup', powerUp: 'jump' },
    clock:       { value: 300,   color: 0x94a3b8, category: 'powerup', powerUp: 'time' },
    lightning:   { value: 1000,  color: 0xfbbf24, category: 'powerup', powerUp: 'lightning' },
    cross:       { value: 1000,  color: 0xffffff, category: 'powerup', powerUp: 'invincible' },
};

export class Collectible {
    constructor(x, y, value = 100, scene = null, itemType = null) {
        this.x = x;
        this.y = y;
        this.value = value;
        this.mesh = null;
        this.bobCycle = Math.random() * Math.PI * 2;
        this.itemType = itemType || this._typeFromValue(value);
        this.powerUp = ITEM_DEFS[this.itemType]?.powerUp || null;
        this.category = ITEM_DEFS[this.itemType]?.category || 'fruit';

        if (scene) {
            const group = new THREE.Group();
            const def = ITEM_DEFS[this.itemType] || ITEM_DEFS.apple;
            const lightColor = def.color;

            this._buildMesh(group, this.itemType);

            const colLight = new THREE.PointLight(lightColor, 1.0, 3.5);
            colLight.position.set(0, 0, 0.5);
            group.add(colLight);

            if (this.category === 'powerup' || this.category === 'special') {
                const glowGeo = new THREE.SphereGeometry(0.35, 12, 12);
                const glowMat = new THREE.MeshStandardMaterial({
                    color: lightColor,
                    transparent: true,
                    opacity: 0.15,
                    emissive: lightColor,
                    emissiveIntensity: 0.3
                });
                const glow = new THREE.Mesh(glowGeo, glowMat);
                group.add(glow);
                this.glowMesh = glow;
            }

            group.traverse(child => {
                if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; }
            });

            this.mesh = group;
            this.mesh.position.set(x, y, 0);
            scene.add(this.mesh);
        }
    }

    _typeFromValue(value) {
        if (value >= 10000) return 'diamond';
        if (value >= 5000) return 'treasure';
        if (value >= 2000) return 'hamburger';
        if (value >= 1500) return 'sushi';
        if (value >= 1000) return Math.random() > 0.5 ? 'cake' : 'icecream';
        if (value >= 800) return Math.random() > 0.5 ? 'watermelon' : 'donut';
        if (value >= 600) return 'strawberry';
        if (value >= 500) return 'orange';
        if (value >= 400) return 'banana';
        if (value >= 300) return 'grape';
        if (value >= 200) return 'cherry';
        return 'apple';
    }

    _buildMesh(group, type) {
        switch (type) {
            case 'apple': this._buildApple(group); break;
            case 'cherry': this._buildCherry(group); break;
            case 'grape': this._buildGrape(group); break;
            case 'banana': this._buildBanana(group); break;
            case 'orange': this._buildOrange(group); break;
            case 'strawberry': this._buildStrawberry(group); break;
            case 'watermelon': this._buildWatermelon(group); break;
            case 'donut': this._buildDonut(group); break;
            case 'cake': this._buildCake(group); break;
            case 'icecream': this._buildIceCream(group); break;
            case 'sushi': this._buildSushi(group); break;
            case 'hamburger': this._buildHamburger(group); break;
            case 'treasure': this._buildTreasure(group); break;
            case 'diamond': this._buildDiamond(group); break;
            case 'speed_candy': this._buildCandy(group, 0x3b82f6); break;
            case 'range_candy': this._buildCandy(group, 0x8b5cf6); break;
            case 'rapid_candy': this._buildCandy(group, 0xfbbf24); break;
            case 'shoes': this._buildShoes(group); break;
            case 'clock': this._buildClock(group); break;
            case 'lightning': this._buildLightning(group); break;
            case 'cross': this._buildCross(group); break;
            default: this._buildApple(group); break;
        }
    }

    _buildApple(g) {
        const mat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25 });
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), mat);
        body.scale.set(1.0, 0.95, 0.95);
        g.add(body);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.15, 6),
            new THREE.MeshStandardMaterial({ color: 0x78350f }));
        stem.position.set(0, 0.28, 0);
        g.add(stem);
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6),
            new THREE.MeshStandardMaterial({ color: 0x22c55e }));
        leaf.position.set(0.07, 0.3, 0);
        leaf.scale.set(1.8, 0.4, 0.8);
        g.add(leaf);
    }

    _buildCherry(g) {
        const mat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.2 });
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), mat);
        l.position.set(-0.14, -0.08, 0); g.add(l);
        const r = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), mat);
        r.position.set(0.14, -0.08, 0); g.add(r);
        const stemMat = new THREE.MeshStandardMaterial({ color: 0x22c55e });
        const ls = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), stemMat);
        ls.position.set(-0.06, 0.12, 0); ls.rotation.z = -0.25; g.add(ls);
        const rs = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), stemMat);
        rs.position.set(0.06, 0.12, 0); rs.rotation.z = 0.25; g.add(rs);
    }

    _buildGrape(g) {
        const mat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.2 });
        const positions = [
            [0, 0.1, 0], [-0.1, 0, 0.06], [0.1, 0, -0.06],
            [-0.06, -0.1, -0.04], [0.06, -0.1, 0.04], [0, -0.18, 0]
        ];
        positions.forEach(([px, py, pz]) => {
            const grape = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), mat);
            grape.position.set(px, py, pz);
            g.add(grape);
        });
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.15, 6),
            new THREE.MeshStandardMaterial({ color: 0x22c55e }));
        stem.position.set(0, 0.22, 0); g.add(stem);
    }

    _buildBanana(g) {
        const mat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3 });
        const curve = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(-0.2, -0.1, 0),
            new THREE.Vector3(0, 0.2, 0),
            new THREE.Vector3(0.2, -0.1, 0)
        );
        const tubeGeo = new THREE.TubeGeometry(curve, 12, 0.06, 8, false);
        const banana = new THREE.Mesh(tubeGeo, mat);
        g.add(banana);
        const tipMat = new THREE.MeshStandardMaterial({ color: 0x92400e });
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), tipMat);
        tip.position.set(0.2, -0.1, 0); g.add(tip);
    }

    _buildOrange(g) {
        const mat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), mat);
        g.add(body);
        const dimpleMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.5 });
        for (let i = 0; i < 6; i++) {
            const d = new THREE.Mesh(new THREE.SphereGeometry(0.02, 4, 4), dimpleMat);
            const a = Math.random() * Math.PI * 2;
            const b = Math.random() * Math.PI;
            d.position.set(Math.sin(b) * Math.cos(a) * 0.21, Math.cos(b) * 0.21, Math.sin(b) * Math.sin(a) * 0.21);
            g.add(d);
        }
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6),
            new THREE.MeshStandardMaterial({ color: 0x16a34a }));
        leaf.position.set(0, 0.22, 0); leaf.scale.set(1.5, 0.4, 0.8); g.add(leaf);
    }

    _buildStrawberry(g) {
        const mat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 });
        const body = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.35, 8), mat);
        body.rotation.z = Math.PI;
        body.position.y = -0.05;
        g.add(body);
        const seedMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24 });
        for (let i = 0; i < 8; i++) {
            const seed = new THREE.Mesh(new THREE.SphereGeometry(0.015, 4, 4), seedMat);
            const a = (i / 8) * Math.PI * 2;
            seed.position.set(Math.cos(a) * 0.12, -0.05 + (i % 3) * 0.06, Math.sin(a) * 0.12);
            g.add(seed);
        }
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e });
        for (let i = 0; i < 5; i++) {
            const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 4), leafMat);
            const a = (i / 5) * Math.PI * 2;
            leaf.position.set(Math.cos(a) * 0.1, 0.17, Math.sin(a) * 0.1);
            leaf.rotation.z = -0.3;
            g.add(leaf);
        }
    }

    _buildWatermelon(g) {
        const mat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.3 });
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 16), mat);
        body.scale.set(1.3, 1.0, 1.0);
        g.add(body);
        const stripeMat = new THREE.MeshStandardMaterial({ color: 0x15803d });
        for (let i = 0; i < 6; i++) {
            const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.58, 6), stripeMat);
            stripe.rotation.y = (i / 6) * Math.PI;
            g.add(stripe);
        }
    }

    _buildDonut(g) {
        const mat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.3 });
        const donut = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.08, 12, 16), mat);
        donut.rotation.x = Math.PI / 2;
        g.add(donut);
        const icingMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2 });
        const icing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 8, 16), icingMat);
        icing.rotation.x = Math.PI / 2;
        icing.position.y = 0.03;
        g.add(icing);
        const sprinkleMat = new THREE.MeshStandardMaterial({ color: 0xef4444 });
        for (let i = 0; i < 8; i++) {
            const s = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.01, 0.04), sprinkleMat);
            const a = (i / 8) * Math.PI * 2;
            s.position.set(Math.cos(a) * 0.18, 0.06, Math.sin(a) * 0.18);
            s.rotation.y = a;
            g.add(s);
        }
    }

    _buildCake(g) {
        const baseMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 });
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.2, 12), baseMat);
        base.position.y = 0; g.add(base);
        const topMat = new THREE.MeshStandardMaterial({ color: 0xfce7f3, roughness: 0.3 });
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.08, 12), topMat);
        top.position.y = 0.14; g.add(top);
        const creamMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
        for (let i = 0; i < 6; i++) {
            const c = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), creamMat);
            const a = (i / 6) * Math.PI * 2;
            c.position.set(Math.cos(a) * 0.18, 0.2, Math.sin(a) * 0.18);
            g.add(c);
        }
        const cherryMat = new THREE.MeshStandardMaterial({ color: 0xef4444 });
        const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), cherryMat);
        cherry.position.set(0, 0.25, 0); g.add(cherry);
    }

    _buildIceCream(g) {
        const coneMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 });
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 8), coneMat);
        cone.rotation.z = Math.PI;
        cone.position.y = -0.05;
        g.add(cone);
        const scoopMat = new THREE.MeshStandardMaterial({ color: 0xfce7f3, roughness: 0.2 });
        const scoop1 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), scoopMat);
        scoop1.position.y = 0.12; g.add(scoop1);
        const scoop2Mat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.2 });
        const scoop2 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), scoop2Mat);
        scoop2.position.y = 0.28; g.add(scoop2);
    }

    _buildSushi(g) {
        const riceMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.4 });
        const rice = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 12), riceMat);
        g.add(rice);
        const noriMat = new THREE.MeshStandardMaterial({ color: 0x1a2e05, roughness: 0.6 });
        const nori = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.13, 12, 1, true), noriMat);
        g.add(nori);
        const fishMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.2 });
        const fish = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.12), fishMat);
        fish.position.y = 0.08; g.add(fish);
    }

    _buildHamburger(g) {
        const bunMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4 });
        const topBun = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), bunMat);
        topBun.position.y = 0.1; g.add(topBun);
        const botBun = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 12), bunMat);
        botBun.position.y = -0.05; g.add(botBun);
        const pattyMat = new THREE.MeshStandardMaterial({ color: 0x78350f });
        const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 12), pattyMat);
        patty.position.y = 0.02; g.add(patty);
        const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x22c55e });
        const lettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 12), lettuceMat);
        lettuce.position.y = 0.06; g.add(lettuce);
        const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24 });
        const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.28), cheeseMat);
        cheese.position.y = 0.04; g.add(cheese);
        const seedMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7 });
        for (let i = 0; i < 5; i++) {
            const seed = new THREE.Mesh(new THREE.SphereGeometry(0.012, 4, 4), seedMat);
            const a = (i / 5) * Math.PI * 2;
            seed.position.set(Math.cos(a) * 0.12, 0.2, Math.sin(a) * 0.12);
            g.add(seed);
        }
    }

    _buildTreasure(g) {
        const chestMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.5 });
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.2, 0.25), chestMat);
        g.add(base);
        const lidMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.4 });
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.35, 8, 1, false, 0, Math.PI), lidMat);
        lid.rotation.z = Math.PI / 2;
        lid.rotation.y = Math.PI / 2;
        lid.position.y = 0.1;
        g.add(lid);
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xfbbf24, emissiveIntensity: 0.3, metalness: 0.8, roughness: 0.2 });
        const lock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.04), goldMat);
        lock.position.set(0, 0.02, 0.14); g.add(lock);
        for (let i = 0; i < 4; i++) {
            const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.015, 8), goldMat);
            coin.position.set((Math.random() - 0.5) * 0.2, 0.15 + Math.random() * 0.05, (Math.random() - 0.5) * 0.15);
            coin.rotation.x = Math.random() * 0.5;
            g.add(coin);
        }
    }

    _buildDiamond(g) {
        const mat = new THREE.MeshPhysicalMaterial({
            color: 0x22d3ee, roughness: 0.0, metalness: 0.1,
            transmission: 0.7, thickness: 1.0, ior: 2.4,
            transparent: true, opacity: 0.8,
            emissive: 0x22d3ee, emissiveIntensity: 0.4
        });
        const top = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.15, 8), mat);
        top.position.y = 0.08; top.rotation.z = Math.PI;
        g.add(top);
        const bottom = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.25, 8), mat);
        bottom.position.y = -0.05;
        g.add(bottom);
        const sparkleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.0 });
        for (let i = 0; i < 4; i++) {
            const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), sparkleMat);
            const a = (i / 4) * Math.PI * 2;
            s.position.set(Math.cos(a) * 0.25, Math.sin(a) * 0.15, 0);
            g.add(s);
        }
    }

    _buildCandy(g, color) {
        const wrapperMat = new THREE.MeshStandardMaterial({ color, roughness: 0.2, metalness: 0.3 });
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), wrapperMat);
        g.add(body);
        const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
        const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 6, 16), stripeMat);
        stripe.rotation.x = Math.PI / 2;
        g.add(stripe);
        const wrapMat = new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.6 });
        const lWrap = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.15, 6), wrapMat);
        lWrap.position.set(-0.2, 0, 0); lWrap.rotation.z = Math.PI / 2; g.add(lWrap);
        const rWrap = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.15, 6), wrapMat);
        rWrap.position.set(0.2, 0, 0); rWrap.rotation.z = -Math.PI / 2; g.add(rWrap);
    }

    _buildShoes(g) {
        const mat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 });
        const lShoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.12, 6, 8), mat);
        lShoe.position.set(-0.1, 0, 0.05); lShoe.rotation.z = Math.PI / 2; g.add(lShoe);
        const rShoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.12, 6, 8), mat);
        rShoe.position.set(0.1, 0, -0.05); rShoe.rotation.z = Math.PI / 2; g.add(rShoe);
        const wingMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xfbbf24, emissiveIntensity: 0.3 });
        const wingGeo = new THREE.ConeGeometry(0.05, 0.12, 4);
        const lWing = new THREE.Mesh(wingGeo, wingMat);
        lWing.position.set(-0.15, 0.1, 0.05); lWing.rotation.z = 0.5; g.add(lWing);
        const rWing = new THREE.Mesh(wingGeo, wingMat);
        rWing.position.set(0.15, 0.1, -0.05); rWing.rotation.z = -0.5; g.add(rWing);
    }

    _buildClock(g) {
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5, roughness: 0.3 });
        const frame = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 24), frameMat);
        frame.rotation.x = Math.PI / 2;
        g.add(frame);
        const faceMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.4 });
        const face = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 16), faceMat);
        face.rotation.x = Math.PI / 2;
        g.add(face);
        const handMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
        const hour = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.01), handMat);
        hour.position.set(0, 0.04, 0.02); hour.rotation.z = 0.5; g.add(hour);
        const minute = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.14, 0.01), handMat);
        minute.position.set(0, 0.05, 0.02); minute.rotation.z = -0.8; g.add(minute);
        const bellMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24 });
        const lBell = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), bellMat);
        lBell.position.set(-0.15, 0.2, 0); g.add(lBell);
        const rBell = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), bellMat);
        rBell.position.set(0.15, 0.2, 0); g.add(rBell);
    }

    _buildLightning(g) {
        const mat = new THREE.MeshStandardMaterial({
            color: 0xfbbf24, emissive: 0xfbbf24, emissiveIntensity: 0.8, roughness: 0.1
        });
        const bolt = new THREE.Group();
        const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.03), mat);
        seg1.position.set(0.04, 0.15, 0); seg1.rotation.z = 0.3; bolt.add(seg1);
        const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.03), mat);
        seg2.position.set(-0.02, 0.03, 0); seg2.rotation.z = -0.3; bolt.add(seg2);
        const seg3 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.03), mat);
        seg3.position.set(0.04, -0.1, 0); seg3.rotation.z = 0.3; bolt.add(seg3);
        g.add(bolt);
    }

    _buildCross(g) {
        const mat = new THREE.MeshStandardMaterial({
            color: 0xffffff, emissive: 0xfbbf24, emissiveIntensity: 0.4, roughness: 0.2
        });
        const vert = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.35, 0.04), mat);
        g.add(vert);
        const horiz = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.06, 0.04), mat);
        horiz.position.y = 0.06;
        g.add(horiz);
    }
}

export { ITEM_DEFS };
export default Collectible;

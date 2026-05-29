import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { AudioFX } from './audio.js';

// Wave definitions per car: [ { type, count, spawnZ } ]
const CAR_WAVES = {
    1: [{ type: 'shooter', count: 4, spawnZ: [-8, -12, -16, -20] }],
    2: [{ type: 'shooter', count: 2, spawnZ: [-7, -19] }, { type: 'shield', count: 2, spawnZ: [-11, -15] }],
    3: [{ type: 'charger', count: 3, spawnZ: [-6, -13, -20] }, { type: 'shooter', count: 2, spawnZ: [-9, -17] }],
    4: [{ type: 'charger', count: 4, spawnZ: [-5, -10, -16, -21] }, { type: 'shield', count: 2, spawnZ: [-8, -18] }],
    5: [{ type: 'boss', count: 1, spawnZ: [-14] }]
};

const CAR_Z_OFFSET = 28; // matches CAR_LENGTH in train.js

export class EnemyManager {
    constructor(scene) {
        this.scene = scene;
        this.enemies = [];
        this.boss = null;
        this.currentCar = 1;
        this.waveCleared = false;
        this.onWaveClear = null; // Callback → game.js
        this.onPlayerHit = null; // Callback → player.takeDamage
        this.onBarrelHit = null; // Callback → train.destroyBarrel
    }

    spawnWave(carNumber) {
        this.currentCar = carNumber;
        this.waveCleared = false;
        const waveDefs = CAR_WAVES[carNumber];
        if (!waveDefs) return;

        const carZBase = -((carNumber - 1) * CAR_Z_OFFSET);

        waveDefs.forEach(waveDef => {
            waveDef.spawnZ.forEach((localZ, idx) => {
                if (idx >= waveDef.count) return;
                const spawnX = (Math.random() - 0.5) * 4;
                const worldZ = carZBase + localZ;
                setTimeout(() => {
                    this.spawnEnemy(waveDef.type, new THREE.Vector3(spawnX, 0.5, worldZ));
                }, idx * 600);
            });
        });

        this.updateHUD();
    }

    spawnEnemy(type, position) {
        let enemy;
        if (type === 'boss') {
            enemy = new BossEnemy(this.scene, position);
            this.boss = enemy;
        } else if (type === 'charger') {
            enemy = new ChargerEnemy(this.scene, position);
        } else if (type === 'shield') {
            enemy = new ShieldEnemy(this.scene, position);
        } else {
            enemy = new ShooterEnemy(this.scene, position);
        }
        this.enemies.push(enemy);
    }

    update(deltaTime, playerPosition, playerTakeDamage) {
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (e.isDead) {
                e.dispose();
                this.enemies.splice(i, 1);
                this.updateHUD();
                continue;
            }
            e.update(deltaTime, playerPosition, playerTakeDamage);
        }

        // Check wave clear condition
        if (!this.waveCleared && this.enemies.length === 0) {
            this.waveCleared = true;
            setTimeout(() => {
                if (this.onWaveClear) this.onWaveClear(this.currentCar);
            }, 1200);
        }
    }

    damageEnemy(enemyId, amount) {
        const target = this.enemies.find(e => e.id === enemyId);
        if (target) target.takeDamage(amount);
    }

    damageBoss(amount) {
        if (this.boss && !this.boss.isDead) {
            this.boss.takeDamage(amount);
        }
    }

    getAllEnemyMeshes() {
        return this.enemies.flatMap(e => e.getHitMeshes());
    }

    updateHUD() {
        const counter = document.getElementById('enemy-counter-val');
        if (counter) {
            const alive = this.enemies.filter(e => !e.isDead).length;
            counter.innerText = `ENEMIES LEFT: ${alive}`;
        }
    }

    clearAll() {
        this.enemies.forEach(e => e.dispose());
        this.enemies = [];
        this.boss = null;
    }
}

// ──────────────────────────────────────────
// Base Enemy Class
// ──────────────────────────────────────────
let _enemyIdCounter = 0;

class BaseEnemy {
    constructor(scene, position, config) {
        this.scene = scene;
        this.id = `enemy_${_enemyIdCounter++}`;
        this.health = config.health;
        this.maxHealth = config.health;
        this.speed = config.speed;
        this.damage = config.damage;
        this.attackRange = config.attackRange;
        this.isDead = false;
        this.state = 'patrol'; // patrol | chase | attack | dead
        this.attackCooldown = 0;
        this.attackRate = config.attackRate || 1.5;
        this.position = position.clone();
        this.meshGroup = new THREE.Group();
        this.meshGroup.position.copy(position);
        this.scene.add(this.meshGroup);
    }

    takeDamage(amount) {
        if (this.isDead) return;
        this.health -= amount;
        // Flash red
        this.flashDamage();
        if (this.health <= 0) {
            this.health = 0;
            this.die();
        }
    }

    flashDamage() {
        this.meshGroup.traverse(child => {
            if (child.isMesh && child.material) {
                const origColor = child.material.color.clone();
                child.material.color.set(0xff0000);
                setTimeout(() => { if (child.material) child.material.color.copy(origColor); }, 80);
            }
        });
    }

    die() {
        this.isDead = true;
        this.state = 'dead';
        AudioFX.playExplosion();

        // Tilt/fall animation
        this.meshGroup.rotation.z = Math.PI / 2;
        this.meshGroup.position.y = 0.2;

        setTimeout(() => { this.isDead = true; }, 800);
    }

    dispose() {
        this.scene.remove(this.meshGroup);
        this.meshGroup.traverse(child => {
            if (child.isMesh) {
                child.geometry.dispose();
                if (child.material) child.material.dispose();
            }
        });
    }

    getHitMeshes() {
        const meshes = [];
        this.meshGroup.traverse(c => {
            if (c.isMesh) {
                c.userData.type = 'enemy';
                c.userData.enemyId = this.id;
                meshes.push(c);
            }
        });
        return meshes;
    }

    facePlayer(playerPos) {
        const dir = new THREE.Vector3().subVectors(playerPos, this.meshGroup.position);
        dir.y = 0;
        if (dir.length() > 0.01) {
            this.meshGroup.rotation.y = Math.atan2(dir.x, dir.z);
        }
    }

    distToPlayer(playerPos) {
        return this.meshGroup.position.distanceTo(playerPos);
    }

    moveToward(playerPos, deltaTime) {
        const dir = new THREE.Vector3().subVectors(playerPos, this.meshGroup.position).normalize();
        dir.y = 0;
        this.meshGroup.position.addScaledVector(dir, this.speed * deltaTime);
        // Stay on floor
        this.meshGroup.position.y = 0.5;
        // Clamp to train boundaries
        this.meshGroup.position.x = Math.max(-2.8, Math.min(2.8, this.meshGroup.position.x));
    }
}

// ──────────────────────────────────────────
// 1. Shooter Enemy — standard ranged guard
// ──────────────────────────────────────────
class ShooterEnemy extends BaseEnemy {
    constructor(scene, position) {
        super(scene, position, { health: 50, speed: 2.5, damage: 10, attackRange: 14, attackRate: 1.8 });
        this.buildMesh();
    }

    buildMesh() {
        const body = new THREE.MeshStandardMaterial({ color: 0x5a8a5a, roughness: 0.6, metalness: 0.4 });
        const helmet = new THREE.MeshStandardMaterial({ color: 0x4a7a4a, roughness: 0.4, metalness: 0.7 });
        const visor = new THREE.MeshBasicMaterial({ color: 0x00ff44 });

        // Torso
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.1, 0.38), body);
        torso.position.y = 1.0;
        this.meshGroup.add(torso);
        // Head
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), helmet);
        head.position.y = 0.8;
        torso.add(head);
        // Visor strip
        const vis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.12), visor);
        vis.position.set(0, 0.06, 0.2);
        head.add(vis);
        // Arms
        const armG = new THREE.BoxGeometry(0.28, 1.0, 0.28);
        const rArm = new THREE.Mesh(armG, body);
        rArm.position.set(0.52, 0.0, 0);
        torso.add(rArm);
        const lArm = new THREE.Mesh(armG, body);
        lArm.position.set(-0.52, 0.0, 0);
        torso.add(lArm);
        // Legs
        const legG = new THREE.BoxGeometry(0.32, 1.0, 0.32);
        const rLeg = new THREE.Mesh(legG, body);
        rLeg.position.set(0.2, -1.05, 0);
        torso.add(rLeg);
        const lLeg = new THREE.Mesh(legG, body);
        lLeg.position.set(-0.2, -1.05, 0);
        torso.add(lLeg);
        // Gun
        const gun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.8), new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.9 }));
        gun.position.set(0.45, 0.0, 0.5);
        rArm.add(gun);
    }

    update(deltaTime, playerPos, playerTakeDamage) {
        if (this.isDead) return;
        const dist = this.distToPlayer(playerPos);
        this.facePlayer(playerPos);
        this.attackCooldown -= deltaTime;

        if (dist > 18) {
            this.state = 'patrol';
        } else if (dist > this.attackRange) {
            this.state = 'chase';
            this.moveToward(playerPos, deltaTime);
        } else {
            this.state = 'attack';
            // Strafe sideways while attacking
            const strafe = new THREE.Vector3(Math.sin(Date.now() * 0.001) * 2.0, 0, 0);
            this.meshGroup.position.add(strafe.multiplyScalar(deltaTime));

            if (this.attackCooldown <= 0) {
                this.attackCooldown = this.attackRate;
                playerTakeDamage(this.damage);
            }
        }
    }
}

// ──────────────────────────────────────────
// 2. Charger Enemy — fast melee attacker
// ──────────────────────────────────────────
class ChargerEnemy extends BaseEnemy {
    constructor(scene, position) {
        super(scene, position, { health: 35, speed: 6.5, damage: 18, attackRange: 1.8, attackRate: 0.8 });
        this.buildMesh();
    }

    buildMesh() {
        const body = new THREE.MeshStandardMaterial({ color: 0x7a3a3a, roughness: 0.5, metalness: 0.3 });
        const accent = new THREE.MeshBasicMaterial({ color: 0xff0055 });

        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.36), body);
        torso.position.y = 1.0;
        this.meshGroup.add(torso);
        // Glowing red visor head
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), body);
        head.position.y = 0.75;
        torso.add(head);
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.1), accent);
        eye.position.set(0, 0.04, 0.2);
        head.add(eye);
        // Bulky arms with claws
        const armG = new THREE.BoxGeometry(0.32, 0.9, 0.32);
        [0.51, -0.51].forEach(x => {
            const arm = new THREE.Mesh(armG, body);
            arm.position.set(x, -0.05, 0.1);
            arm.rotation.x = -0.4;
            torso.add(arm);
            const claw = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.3), accent);
            claw.position.y = -0.55;
            arm.add(claw);
        });
        // Legs
        const legG = new THREE.BoxGeometry(0.3, 0.9, 0.3);
        [0.18, -0.18].forEach(x => {
            const leg = new THREE.Mesh(legG, body);
            leg.position.set(x, -1.0, 0);
            torso.add(leg);
        });
        // Accent stripe
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.38), accent);
        stripe.position.set(0, 0.25, 0);
        torso.add(stripe);
    }

    update(deltaTime, playerPos, playerTakeDamage) {
        if (this.isDead) return;
        const dist = this.distToPlayer(playerPos);
        this.facePlayer(playerPos);
        this.attackCooldown -= deltaTime;

        if (dist > 20) {
            this.state = 'patrol';
        } else if (dist > this.attackRange) {
            // Sprint charge!
            this.state = 'chase';
            this.moveToward(playerPos, deltaTime);
        } else {
            this.state = 'attack';
            if (this.attackCooldown <= 0) {
                this.attackCooldown = this.attackRate;
                playerTakeDamage(this.damage);
            }
        }
    }
}

// ──────────────────────────────────────────
// 3. Shield Enemy — blocks frontal shots
// ──────────────────────────────────────────
class ShieldEnemy extends BaseEnemy {
    constructor(scene, position) {
        super(scene, position, { health: 90, speed: 1.8, damage: 12, attackRange: 12, attackRate: 2.2 });
        this.shieldActive = true;
        this.buildMesh();
    }

    buildMesh() {
        const body = new THREE.MeshStandardMaterial({ color: 0x5a5a8a, roughness: 0.4, metalness: 0.8 });
        const shieldMat = new THREE.MeshStandardMaterial({ color: 0x4488cc, roughness: 0.1, metalness: 0.95, transparent: true, opacity: 0.75 });
        const shieldGlowMat = new THREE.MeshBasicMaterial({ color: 0x0066ff });

        // Standard body
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.15, 0.4), body);
        torso.position.y = 1.0;
        this.meshGroup.add(torso);

        const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), body);
        head.position.y = 0.82;
        torso.add(head);

        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.12), new THREE.MeshBasicMaterial({ color: 0x00aaff }));
        visor.position.set(0, 0.06, 0.2);
        head.add(visor);

        ['left', 'right'].forEach((side, i) => {
            const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.05, 0.3), body);
            arm.position.set(i === 0 ? -0.54 : 0.54, 0.0, 0);
            torso.add(arm);
        });
        ['left', 'right'].forEach((side, i) => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.33, 1.05, 0.33), body);
            leg.position.set(i === 0 ? -0.2 : 0.2, -1.08, 0);
            torso.add(leg);
        });

        // Shield Panel (big frontal blocker)
        this.shieldMesh = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.4, 0.12), shieldMat);
        this.shieldMesh.position.set(-0.5, 0.0, 0.5);
        this.shieldMesh.rotation.y = 0.2;
        torso.add(this.shieldMesh);

        // Shield edge glow
        const shieldEdge = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.45, 0.04), shieldGlowMat);
        this.shieldMesh.add(shieldEdge);
        shieldEdge.position.z = -0.06;
    }

    takeDamage(amount) {
        if (this.shieldActive) {
            // Shield absorbs 85% of damage
            super.takeDamage(amount * 0.15);
            // Flash shield blue
            if (this.shieldMesh && this.shieldMesh.material) {
                const m = this.shieldMesh.material;
                m.color.set(0xffffff);
                setTimeout(() => m.color.set(0x003380), 60);
            }
        } else {
            super.takeDamage(amount);
        }
    }

    update(deltaTime, playerPos, playerTakeDamage) {
        if (this.isDead) return;
        const dist = this.distToPlayer(playerPos);
        this.facePlayer(playerPos);
        this.attackCooldown -= deltaTime;

        // Toggle shield based on health threshold
        this.shieldActive = this.health > this.maxHealth * 0.35;
        if (this.shieldMesh) this.shieldMesh.visible = this.shieldActive;

        if (dist > this.attackRange) {
            this.state = 'chase';
            this.moveToward(playerPos, deltaTime);
        } else {
            this.state = 'attack';
            if (this.attackCooldown <= 0) {
                this.attackCooldown = this.attackRate;
                playerTakeDamage(this.damage);
            }
        }
    }
}

// ──────────────────────────────────────────
// 4. Boss Enemy — multi-phase locomotive commander
// ──────────────────────────────────────────
class BossEnemy extends BaseEnemy {
    constructor(scene, position) {
        super(scene, position, { health: 400, speed: 2.0, damage: 28, attackRange: 18, attackRate: 1.2 });
        this.phase = 1;
        this.phaseShield = false;
        this.plasmaRings = [];
        this.minionsSpawned = false;
        this.buildMesh();
    }

    buildMesh() {
        const body = new THREE.MeshStandardMaterial({ color: 0x5a4570, roughness: 0.2, metalness: 1.0 });
        const armorMat = new THREE.MeshStandardMaterial({ color: 0x4a3570, roughness: 0.1, metalness: 1.0 });
        const neonMat = new THREE.MeshBasicMaterial({ color: 0xb500ff });
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff0055 });

        // Massive 1.5× size body
        const scale = 1.55;
        const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1 * scale, 1.4 * scale, 0.5 * scale), body);
        torso.position.y = 1.6;
        this.meshGroup.add(torso);

        const head = new THREE.Mesh(new THREE.BoxGeometry(0.55 * scale, 0.55 * scale, 0.55 * scale), armorMat);
        head.position.y = 0.98 * scale;
        torso.add(head);

        // Glowing red eyes
        [[-0.1, 0.08], [0.1, 0.08]].forEach(([ex, ey]) => {
            const eye = new THREE.Mesh(new THREE.BoxGeometry(0.07 * scale, 0.07 * scale, 0.08), eyeMat);
            eye.position.set(ex * scale, ey * scale, 0.28 * scale);
            head.add(eye);
        });

        // Shoulder pauldrons
        const pauldronG = new THREE.BoxGeometry(0.5 * scale, 0.45 * scale, 0.45 * scale);
        [0.85, -0.85].forEach(x => {
            const p = new THREE.Mesh(pauldronG, armorMat);
            p.position.set(x * scale, 0.55 * scale, 0);
            torso.add(p);
            const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.4 * scale, 0.05, 0.46 * scale), neonMat);
            stripe.position.y = 0.18 * scale;
            p.add(stripe);
        });

        // Arms
        const armG = new THREE.BoxGeometry(0.4 * scale, 1.3 * scale, 0.4 * scale);
        this.rArmPivot = new THREE.Group();
        this.rArmPivot.position.set(0.75 * scale, 0.3 * scale, 0);
        const rArm = new THREE.Mesh(armG, body);
        rArm.position.y = -0.55 * scale;
        this.rArmPivot.add(rArm);
        torso.add(this.rArmPivot);

        this.lArmPivot = new THREE.Group();
        this.lArmPivot.position.set(-0.75 * scale, 0.3 * scale, 0);
        const lArm = new THREE.Mesh(armG, body);
        lArm.position.y = -0.55 * scale;
        this.lArmPivot.add(lArm);
        torso.add(this.lArmPivot);

        // Legs
        const legG = new THREE.BoxGeometry(0.44 * scale, 1.2 * scale, 0.44 * scale);
        [0.28 * scale, -0.28 * scale].forEach(x => {
            const leg = new THREE.Mesh(legG, body);
            leg.position.set(x, -1.35 * scale, 0);
            torso.add(leg);
        });

        // Neon chest cross
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.8 * scale, 0.06, 0.52 * scale), neonMat);
        hBar.position.set(0, 0.25 * scale, 0);
        torso.add(hBar);
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5 * scale, 0.52 * scale), neonMat);
        vBar.position.set(0, 0.1 * scale, 0);
        torso.add(vBar);

        // Phase 2 shield sphere (hidden initially)
        this.bossShieldMesh = new THREE.Mesh(
            new THREE.SphereGeometry(2.0, 16, 12),
            new THREE.MeshStandardMaterial({ color: 0x6600ff, transparent: true, opacity: 0.25, roughness: 0.0, metalness: 0.0 })
        );
        this.bossShieldMesh.visible = false;
        torso.add(this.bossShieldMesh);
    }

    takeDamage(amount) {
        if (this.phaseShield) {
            // Phase 2 immune to damage — shield flash
            if (this.bossShieldMesh && this.bossShieldMesh.material) {
                const m = this.bossShieldMesh.material;
                m.opacity = 0.7;
                setTimeout(() => { if (m) m.opacity = 0.25; }, 100);
            }
            return;
        }
        super.takeDamage(amount);
        this.checkPhaseChange();
    }

    checkPhaseChange() {
        const pct = this.health / this.maxHealth;
        if (pct <= 0.66 && this.phase === 1) {
            this.phase = 2;
            this.enterPhase2();
        } else if (pct <= 0.33 && this.phase === 2) {
            this.phase = 3;
            this.enterPhase3();
        }
    }

    enterPhase2() {
        // Activate temporary shield + spawn minions
        this.phaseShield = true;
        this.bossShieldMesh.visible = true;
        this.damage = 22;
        this.attackRate = 1.0;

        // Remove shield after 8 seconds
        setTimeout(() => {
            this.phaseShield = false;
            this.bossShieldMesh.visible = false;
        }, 8000);
    }

    enterPhase3() {
        // Desperate final phase: rapid shooting + plasma rings
        this.phaseShield = false;
        this.bossShieldMesh.visible = false;
        this.damage = 35;
        this.attackRate = 0.7;
        this.speed = 3.2;
        // Plasma ring attacks are launched in update()
    }

    spawnPlasmaRing(playerPos) {
        const ringMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.8 });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.08, 8, 40), ringMat);
        ring.position.copy(this.meshGroup.position);
        ring.position.y = 1.0;
        ring.rotation.x = Math.PI / 2;
        this.scene.add(ring);

        const dir = new THREE.Vector3().subVectors(playerPos, ring.position).normalize();
        dir.y = 0;

        this.plasmaRings.push({ mesh: ring, mat: ringMat, dir, speed: 10, life: 3.0 });
    }

    update(deltaTime, playerPos, playerTakeDamage) {
        if (this.isDead) return;

        const dist = this.distToPlayer(playerPos);
        this.facePlayer(playerPos);
        this.attackCooldown -= deltaTime;

        // Arm swing animation
        const swingAmp = this.phase === 3 ? 0.6 : 0.35;
        if (this.rArmPivot) this.rArmPivot.rotation.x = Math.sin(Date.now() * 0.003) * swingAmp;
        if (this.lArmPivot) this.lArmPivot.rotation.x = -Math.sin(Date.now() * 0.003) * swingAmp;

        // Movement — boss always advances
        if (dist > 5) this.moveToward(playerPos, deltaTime);

        // Phase-based attack behavior
        if (dist <= this.attackRange && this.attackCooldown <= 0) {
            this.attackCooldown = this.attackRate;
            if (this.phase === 3) {
                // Shoot a plasma ring
                this.spawnPlasmaRing(playerPos);
            } else {
                // Standard melee/ranged hit
                playerTakeDamage(this.damage);
            }
        }

        // Update plasma rings (phase 3)
        for (let i = this.plasmaRings.length - 1; i >= 0; i--) {
            const pr = this.plasmaRings[i];
            pr.life -= deltaTime;
            pr.mesh.scale.setScalar(pr.mesh.scale.x + 3.5 * deltaTime); // Expand outward
            pr.mesh.position.addScaledVector(pr.dir, pr.speed * deltaTime);

            // Check player hit by ring radius
            const distToPlayer = pr.mesh.position.distanceTo(playerPos);
            if (distToPlayer < pr.mesh.scale.x * 0.6 + 0.5 && distToPlayer > pr.mesh.scale.x * 0.6 - 1.5) {
                playerTakeDamage(20);
            }

            if (pr.life <= 0) {
                this.scene.remove(pr.mesh);
                pr.mesh.geometry.dispose();
                pr.mat.dispose();
                this.plasmaRings.splice(i, 1);
            }
        }
    }

    dispose() {
        this.plasmaRings.forEach(pr => {
            this.scene.remove(pr.mesh);
            pr.mesh.geometry.dispose();
            pr.mat.dispose();
        });
        this.plasmaRings = [];
        super.dispose();
    }

    getHitMeshes() {
        const meshes = [];
        this.meshGroup.traverse(c => {
            if (c.isMesh) {
                c.userData.type = 'boss';
                c.userData.enemyId = this.id;
                meshes.push(c);
            }
        });
        return meshes;
    }
}

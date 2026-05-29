import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { AudioFX } from './audio.js';

export const WEAPON_TYPES = {
    RIFLE: {
        name: 'ASSAULT RIFLE',
        maxAmmo: 30,
        fireRate: 120, // Milliseconds between shots
        damage: 15,
        range: 150,
        spread: 0.02,
        pellets: 1,
        reloadTime: 1200, // Milliseconds to reload
        trailColor: 0x00f0ff, // Glowing Neon Cyan
        sfx: 'rifle',
        barrelOffset: new THREE.Vector3(0.4, -0.2, 1.2) // Local offset from player torso
    },
    SHOTGUN: {
        name: 'TACTICAL SHOTGUN',
        maxAmmo: 6,
        fireRate: 850,
        damage: 25, // Per pellet
        range: 40,
        spread: 0.08,
        pellets: 6,
        reloadTime: 1800,
        trailColor: 0xffaa00, // Glowing Neon Amber
        sfx: 'shotgun',
        barrelOffset: new THREE.Vector3(0.4, -0.2, 1.0)
    }
};

class WeaponController {
    constructor() {
        this.weapons = {
            rifle: { ...WEAPON_TYPES.RIFLE, currentAmmo: WEAPON_TYPES.RIFLE.maxAmmo },
            shotgun: { ...WEAPON_TYPES.SHOTGUN, currentAmmo: WEAPON_TYPES.SHOTGUN.maxAmmo }
        };
        this.activeKey = 'rifle'; // Default weapon
        this.isReloading = false;
        this.reloadTimer = 0;
        this.lastFired = 0;
        
        // Active visual effects containers
        this.bulletTrails = [];
        this.particles = [];
    }

    get active() {
        return this.weapons[this.activeKey];
    }

    switchWeapon(key) {
        if (this.isReloading) return false;
        if (key !== 'rifle' && key !== 'shotgun') return false;
        if (this.activeKey === key) return false;
        
        this.activeKey = key;
        AudioFX.playReload();
        
        // Update UI elements if initialized
        this.updateHUD();
        return true;
    }

    shoot(scene, playerPos, playerRotation, targetPoint, onHitEnemy) {
        const time = Date.now();
        if (this.isReloading) return false;
        
        const wp = this.active;
        if (wp.currentAmmo <= 0) {
            this.startReload();
            return false;
        }

        if (time - this.lastFired < wp.fireRate) return false;
        
        // Fire successful!
        this.lastFired = time;
        wp.currentAmmo--;
        
        // Play SFX
        if (wp.sfx === 'rifle') {
            AudioFX.playRifle();
        } else {
            AudioFX.playShotgun();
        }

        this.updateHUD();
        
        // Calculate barrel start point in world space
        const barrelWorldPos = new THREE.Vector3()
            .copy(wp.barrelOffset)
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), playerRotation)
            .add(playerPos);
            
        // Shoot multiple pellets (1 for Rifle, multiple for Shotgun)
        for (let p = 0; p < wp.pellets; p++) {
            // Apply accuracy spread
            const spreadVec = new THREE.Vector3(
                (Math.random() - 0.5) * wp.spread * wp.range,
                (Math.random() - 0.5) * wp.spread * wp.range,
                (Math.random() - 0.5) * wp.spread * wp.range
            );
            
            const spreadTarget = new THREE.Vector3().copy(targetPoint).add(spreadVec);
            const shootDir = new THREE.Vector3().subVectors(spreadTarget, barrelWorldPos).normalize();
            
            // Perform raycast hit test
            const raycaster = new THREE.Raycaster();
            raycaster.set(barrelWorldPos, shootDir);
            
            // We get lists of potential colliders from the game manager
            // Filter out player and trigger bounds
            const colliders = this.getColliders();
            const intersects = raycaster.intersectObjects(colliders, true);
            
            let hitPoint = new THREE.Vector3().copy(barrelWorldPos).addScaledVector(shootDir, wp.range);
            let hitObject = null;
            
            if (intersects.length > 0 && intersects[0].distance <= wp.range) {
                const hit = intersects[0];
                hitPoint.copy(hit.point);
                hitObject = hit.object;
                
                // Trigger damage callback if hit enemy
                if (hitObject && hitObject.userData && hitObject.userData.type === 'enemy') {
                    onHitEnemy(hitObject.userData.enemyId, wp.damage);
                    this.createImpactSparks(scene, hitPoint, 0xff0055); // Red energy hit sparks
                } else if (hitObject && hitObject.userData && hitObject.userData.type === 'boss') {
                    onHitEnemy('boss', wp.damage);
                    this.createImpactSparks(scene, hitPoint, 0xff0055);
                } else if (hitObject && hitObject.userData && hitObject.userData.type === 'barrel') {
                    onHitEnemy('barrel', wp.damage, hitObject);
                    this.createImpactSparks(scene, hitPoint, 0xff5500); // Orange flame sparks
                } else {
                    this.createImpactSparks(scene, hitPoint, wp.trailColor); // Metal spark splash
                }
            }
            
            // Create bullet laser trail line
            this.createLaserTrail(scene, barrelWorldPos, hitPoint, wp.trailColor);
        }
        
        // Spawn muzzle flash particles
        this.createMuzzleFlash(scene, barrelWorldPos);
        
        return true;
    }

    startReload() {
        if (this.isReloading) return;
        
        const wp = this.active;
        if (wp.currentAmmo === wp.maxAmmo) return; // Already full
        
        this.isReloading = true;
        this.reloadTimer = Date.now();
        AudioFX.playReload();
        
        // Show Reload UI overlay
        const reloadAlert = document.getElementById('reload-alert');
        if (reloadAlert) {
            reloadAlert.classList.remove('hidden');
            reloadAlert.innerText = 'RELOADING AMMUNITION...';
        }
        
        setTimeout(() => {
            if (this.isReloading) {
                wp.currentAmmo = wp.maxAmmo;
                this.isReloading = false;
                this.updateHUD();
                
                if (reloadAlert) {
                    reloadAlert.classList.add('hidden');
                }
            }
        }, wp.reloadTime);
    }

    cancelReload() {
        this.isReloading = false;
        const reloadAlert = document.getElementById('reload-alert');
        if (reloadAlert) {
            reloadAlert.classList.add('hidden');
        }
    }

    createLaserTrail(scene, start, end, colorHex) {
        const material = new THREE.LineBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending
        });
        
        const geometry = new THREE.BufferGeometry().setFromPoints([start, end]);
        const line = new THREE.Line(geometry, material);
        scene.add(line);
        
        // Push trail meta for fading
        this.bulletTrails.push({
            mesh: line,
            material: material,
            createdAt: Date.now(),
            lifeTime: 120 // Duration in milliseconds
        });
    }

    createMuzzleFlash(scene, position) {
        const pCount = 8;
        const color = this.active.trailColor;
        
        for (let i = 0; i < pCount; i++) {
            const size = 0.05 + Math.random() * 0.1;
            const geom = new THREE.BoxGeometry(size, size, size);
            const mat = new THREE.MeshBasicMaterial({
                color: color,
                transparent: true,
                opacity: 1.0,
                blending: THREE.AdditiveBlending
            });
            
            const mesh = new THREE.Mesh(geom, mat);
            mesh.position.copy(position);
            scene.add(mesh);
            
            // Random blast velocity outwards
            const vel = new THREE.Vector3(
                (Math.random() - 0.5) * 4,
                (Math.random() - 0.5) * 4,
                (Math.random() - 0.5) * 4
            );
            
            this.particles.push({
                mesh: mesh,
                material: mat,
                velocity: vel,
                gravity: 0,
                scaleSpeed: 0.9,
                lifeTime: 100, // Short burst
                createdAt: Date.now()
            });
        }
    }

    createImpactSparks(scene, position, colorHex) {
        const pCount = wpCount();
        function wpCount() { return Math.random() > 0.5 ? 12 : 6; }
        
        for (let i = 0; i < pCount; i++) {
            const size = 0.03 + Math.random() * 0.06;
            const geom = new THREE.BoxGeometry(size, size, size);
            const mat = new THREE.MeshBasicMaterial({
                color: colorHex,
                transparent: true,
                opacity: 0.9,
                blending: THREE.AdditiveBlending
            });
            
            const mesh = new THREE.Mesh(geom, mat);
            mesh.position.copy(position);
            scene.add(mesh);
            
            // Spark velocity dome upwards
            const vel = new THREE.Vector3(
                (Math.random() - 0.5) * 6,
                Math.random() * 6 + 1.5,
                (Math.random() - 0.5) * 6
            );
            
            this.particles.push({
                mesh: mesh,
                material: mat,
                velocity: vel,
                gravity: -15, // Falls downwards
                scaleSpeed: 0.93,
                lifeTime: 400 + Math.random() * 300,
                createdAt: Date.now()
            });
        }
    }

    updateVisuals(scene, deltaTime) {
        const time = Date.now();
        
        // 1. Update Laser Line Trails (Fade them out)
        for (let i = this.bulletTrails.length - 1; i >= 0; i--) {
            const trail = this.bulletTrails[i];
            const age = time - trail.createdAt;
            
            if (age >= trail.lifeTime) {
                scene.remove(trail.mesh);
                trail.mesh.geometry.dispose();
                trail.mesh.material.dispose();
                this.bulletTrails.splice(i, 1);
            } else {
                // Dim down opacity
                trail.material.opacity = 1.0 - (age / trail.lifeTime);
            }
        }
        
        // 2. Update Spark / Muzzle Particles (Translate, apply gravity, fade scale)
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            const age = time - p.createdAt;
            
            if (age >= p.lifeTime) {
                scene.remove(p.mesh);
                p.mesh.geometry.dispose();
                p.mesh.material.dispose();
                this.particles.splice(i, 1);
            } else {
                // Apply velocities & gravity
                p.velocity.y += p.gravity * deltaTime;
                p.mesh.position.addScaledVector(p.velocity, deltaTime);
                
                // Decay scale and opacity
                p.mesh.scale.multiplyScalar(Math.pow(p.scaleSpeed, deltaTime * 60));
                p.material.opacity = 1.0 - (age / p.lifeTime);
            }
        }
    }

    clearVisuals(scene) {
        this.bulletTrails.forEach(t => {
            scene.remove(t.mesh);
            t.mesh.geometry.dispose();
            t.mesh.material.dispose();
        });
        this.bulletTrails = [];

        this.particles.forEach(p => {
            scene.remove(p.mesh);
            p.mesh.geometry.dispose();
            p.mesh.material.dispose();
        });
        this.particles = [];
    }

    // Set callback to receive list of targetable objects from game engine
    setCollidersCallback(callback) {
        this.getColliders = callback;
    }

    updateHUD() {
        const wp = this.active;
        
        // Text displays
        const nameEl = document.getElementById('weapon-active-name');
        const ammoEl = document.getElementById('ammo-val');
        const ammoMaxEl = document.getElementById('ammo-max');
        const ammoBar = document.getElementById('ammo-bar');
        
        if (nameEl) nameEl.innerText = wp.name;
        if (ammoEl) ammoEl.innerText = this.isReloading ? '...' : wp.currentAmmo;
        if (ammoMaxEl) ammoMaxEl.innerText = wp.maxAmmo;
        
        // Progress bar updates
        if (ammoBar) {
            const pct = this.isReloading ? 0 : (wp.currentAmmo / wp.maxAmmo) * 100;
            ammoBar.style.width = `${pct}%`;
            
            // Set dynamic glowing bar colors
            ammoBar.className = 'progress-bar';
            if (this.activeKey === 'rifle') {
                ammoBar.classList.add('bg-cyan');
            } else {
                ammoBar.classList.add('bg-warning');
            }
        }

        // Show/hide Reload prompt
        const reloadPrompt = document.getElementById('reload-alert');
        if (reloadPrompt && !this.isReloading) {
            if (wp.currentAmmo === 0) {
                reloadPrompt.classList.remove('hidden');
                reloadPrompt.innerText = 'OUT OF AMMUNITION! PRESS R TO RELOAD';
            } else if (wp.currentAmmo <= wp.maxAmmo * 0.3) {
                reloadPrompt.classList.remove('hidden');
                reloadPrompt.innerText = 'LOW AMMO - PRESS R TO RELOAD';
            } else {
                reloadPrompt.classList.add('hidden');
            }
        }
    }
}

export const WeaponFX = new WeaponController();

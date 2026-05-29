import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { AudioFX } from './audio.js';
import { WeaponFX } from './weapons.js';

export class Player {
    constructor(scene) {
        this.scene = scene;
        
        // 1. Transform / Physics Properties
        this.position = new THREE.Vector3(0, 0, 10); // Start in Car 1
        this.velocity = new THREE.Vector3();
        this.speed = 7.0; // Running speed
        this.jumpForce = 7.5;
        this.gravity = -20.0;
        this.isGrounded = false;
        
        // Player Bounding Box Dimensions
        this.width = 1.0;
        this.height = 2.0;
        this.depth = 0.6;
        
        // Health System
        this.maxHealth = 100;
        this.health = 100;
        this.isDead = false;
        
        // Camera Orbit Tracking
        this.yaw = 0.0; // Horizontal rotation
        this.pitch = 0.0; // Vertical rotation
        this.camDistance = 3.5;
        this.camHeight = 1.5;
        this.camShoulderOffset = 0.6; // Right-shoulder TPS offset
        
        // Target aim point in the distance
        this.aimTarget = new THREE.Vector3();

        // 2. Build blocky Roblox Avatar Group
        this.meshGroup = new THREE.Group();
        this.buildAvatar();
        this.scene.add(this.meshGroup);
        
        // Input tracking states
        this.keys = { w: false, a: false, s: false, d: false, space: false };
        this.mouseDeltaX = 0;
        this.mouseDeltaY = 0;
        
        // Animation track speeds
        this.animTime = 0;
        
        // Setup control listeners
        this.setupControls();
    }

    buildAvatar() {
        // Aesthetic: Dark carbon fiber plates with neon cyan glowing highlights
        const bodyMat = new THREE.MeshStandardMaterial({
            color: 0x7a7a8a,
            roughness: 0.3,
            metalness: 0.8
        });
        
        const plateMat = new THREE.MeshStandardMaterial({
            color: 0x6a6a7a,
            roughness: 0.1,
            metalness: 0.9
        });
        
        const neonMat = new THREE.MeshBasicMaterial({
            color: 0x00f0ff
        });
        
        // 1. Torso (0.8w x 1.2h x 0.4d)
        const torsoGeom = new THREE.BoxGeometry(0.8, 1.2, 0.4);
        this.torso = new THREE.Mesh(torsoGeom, bodyMat);
        this.torso.position.y = 1.0; // Center offset
        this.meshGroup.add(this.torso);

        // Add futuristic chest plate
        const chestPlateGeom = new THREE.BoxGeometry(0.7, 0.9, 0.08);
        const chestPlate = new THREE.Mesh(chestPlateGeom, plateMat);
        chestPlate.position.set(0, 0.05, 0.2);
        this.torso.add(chestPlate);

        // Add glowing neon stripes to torso
        const stripe1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.02), neonMat);
        stripe1.position.set(0, 0.25, 0.25);
        this.torso.add(stripe1);
        const stripe2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.02), neonMat);
        stripe2.position.set(0, -0.1, 0.25);
        this.torso.add(stripe2);

        // 2. Head (0.4w x 0.4h x 0.4d)
        const headGeom = new THREE.BoxGeometry(0.44, 0.44, 0.44);
        this.head = new THREE.Mesh(headGeom, plateMat);
        this.head.position.y = 0.82; // Position on top of torso
        this.torso.add(this.head);

        // Glowing visor (futuristic Roblox look)
        const visorGeom = new THREE.BoxGeometry(0.38, 0.08, 0.1);
        const visor = new THREE.Mesh(visorGeom, neonMat);
        visor.position.set(0, 0.05, 0.2);
        this.head.add(visor);

        // 3. Pivoting Limbs (Crucial for Roblox alternated leg swings)
        // Arms (0.35w x 1.1h x 0.35d)
        const armGeom = new THREE.BoxGeometry(0.32, 1.1, 0.32);
        
        // Right Arm Pivot (shoulder joint)
        this.rightArmPivot = new THREE.Group();
        this.rightArmPivot.position.set(0.56, 0.5, 0); // Shoulder socket pos
        this.rightArm = new THREE.Mesh(armGeom, bodyMat);
        this.rightArm.position.y = -0.45; // Pivot from top
        this.rightArmPivot.add(this.rightArm);
        this.torso.add(this.rightArmPivot);

        // Left Arm Pivot
        this.leftArmPivot = new THREE.Group();
        this.leftArmPivot.position.set(-0.56, 0.5, 0);
        this.leftArm = new THREE.Mesh(armGeom, bodyMat);
        this.leftArm.position.y = -0.45;
        this.leftArmPivot.add(this.leftArm);
        this.torso.add(this.leftArmPivot);

        // Legs (0.35w x 1.1h x 0.35d)
        const legGeom = new THREE.BoxGeometry(0.35, 1.1, 0.35);

        // Right Leg Pivot (hip joint)
        this.rightLegPivot = new THREE.Group();
        this.rightLegPivot.position.set(0.22, -0.6, 0); // Hip pos
        this.rightLeg = new THREE.Mesh(legGeom, bodyMat);
        this.rightLeg.position.y = -0.55;
        this.rightLegPivot.add(this.rightLeg);
        this.torso.add(this.rightLegPivot);

        // Left Leg Pivot
        this.leftLegPivot = new THREE.Group();
        this.leftLegPivot.position.set(-0.22, -0.6, 0);
        this.leftLeg = new THREE.Mesh(legGeom, bodyMat);
        this.leftLeg.position.y = -0.55;
        this.leftLegPivot.add(this.leftLeg);
        this.torso.add(this.leftLegPivot);

        // 4. Weapons Placeholder Block (Roblox Gun Model)
        const rifleGeom = new THREE.BoxGeometry(0.12, 0.15, 1.2);
        const barrelGeom = new THREE.CylinderGeometry(0.04, 0.04, 0.4, 8);
        barrelGeom.rotateX(Math.PI / 2);
        
        this.gunMesh = new THREE.Group();
        const mainReceiver = new THREE.Mesh(rifleGeom, plateMat);
        const barrel = new THREE.Mesh(barrelGeom, plateMat);
        barrel.position.z = 0.7;
        
        // Laser glow emitter on gun barrel
        const muzzleLight = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 8), neonMat);
        muzzleLight.rotateX(Math.PI / 2);
        muzzleLight.position.z = 0.9;
        
        this.gunMesh.add(mainReceiver, barrel, muzzleLight);
        
        // Hold gun in right hand
        this.gunMesh.position.set(0, -0.5, 0.4); // Local inside right arm
        this.gunMesh.rotation.x = -Math.PI / 2; // Point forward
        this.rightArm.add(this.gunMesh);

        // Shadow casting
        this.meshGroup.castShadow = true;
        this.meshGroup.receiveShadow = true;
        this.meshGroup.traverse(child => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });
    }

    setupControls() {
        // Keyboard mapping
        const onKeyDown = (e) => {
            if (this.isDead) return;
            switch(e.code) {
                case 'KeyW': this.keys.w = true; break;
                case 'KeyA': this.keys.a = true; break;
                case 'KeyS': this.keys.s = true; break;
                case 'KeyD': this.keys.d = true; break;
                case 'Space': this.keys.space = true; break;
                case 'KeyR': WeaponFX.startReload(); break;
                case 'Digit1': WeaponFX.switchWeapon('rifle'); break;
                case 'Digit2': WeaponFX.switchWeapon('shotgun'); break;
            }
        };

        const onKeyUp = (e) => {
            switch(e.code) {
                case 'KeyW': this.keys.w = false; break;
                case 'KeyA': this.keys.a = false; break;
                case 'KeyS': this.keys.s = false; break;
                case 'KeyD': this.keys.d = false; break;
                case 'Space': this.keys.space = false; break;
            }
        };

        // Mouse rotation captures
        const onMouseMove = (e) => {
            // Pointer lock captures mouse deltas when locked
            if (document.pointerLockElement === document.getElementById('game-canvas') || document.pointerLockElement) {
                this.mouseDeltaX += e.movementX;
                this.mouseDeltaY += e.movementY;
            }
        };

        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        window.addEventListener('mousemove', onMouseMove);
    }

    takeDamage(amount) {
        if (this.isDead) return;
        this.health = Math.max(0, this.health - amount);
        AudioFX.playHurt();
        
        // Damage Flash UI activation
        const df = document.getElementById('damage-flash');
        if (df) {
            df.classList.add('flash-damage-active');
            setTimeout(() => df.classList.remove('flash-damage-active'), 150);
        }
        
        this.updateHUD();

        if (this.health <= 0) {
            this.triggerDefeat("VITALS REDUCED TO 0% - ELIMINATED BY HOSTILE SECURITY FORCE.");
        }
    }

    heal(amount) {
        if (this.isDead) return;
        this.health = Math.min(this.maxHealth, this.health + amount);
        
        // Heal Flash UI
        const hf = document.getElementById('heal-flash');
        if (hf) {
            hf.classList.add('flash-heal-active');
            setTimeout(() => hf.classList.remove('flash-heal-active'), 400);
        }
        this.updateHUD();
    }

    updateHUD() {
        const hpText = document.getElementById('health-val');
        const hpBar = document.getElementById('health-bar');
        if (hpText) hpText.innerText = `${Math.ceil(this.health)}%`;
        if (hpBar) {
            hpBar.style.width = `${this.health}%`;
            hpBar.className = 'progress-bar';
            if (this.health <= 25) {
                hpBar.classList.add('bg-red');
                if (hpText) hpText.className = 'value-large text-red';
            } else if (this.health <= 50) {
                hpBar.classList.add('bg-warning');
                if (hpText) hpText.className = 'value-large text-warning';
            } else {
                hpBar.classList.add('bg-green');
                if (hpText) hpText.className = 'value-large text-green';
            }
        }
    }

    triggerDefeat(reason) {
        this.isDead = true;
        this.velocity.set(0, 0, 0);
        AudioFX.playDefeat();
        AudioFX.stopMusic();
        
        // Fall over animation (Roblox block style)
        this.meshGroup.rotation.z = Math.PI / 2;
        this.meshGroup.position.y = 0.2;
        
        const screen = document.getElementById('defeat-screen');
        const reasonText = document.getElementById('defeat-reason');
        if (reasonText) reasonText.innerText = reason;
        if (screen) screen.classList.remove('hidden');
        
        document.exitPointerLock();
    }

    reset() {
        this.health = this.maxHealth;
        this.isDead = false;
        this.position.set(0, 0.5, 10);
        this.velocity.set(0, 0, 0);
        this.meshGroup.rotation.set(0, 0, 0);
        this.meshGroup.position.copy(this.position);
        this.yaw = 0.0;
        this.pitch = 0.0;
        
        // Close overlay menus
        document.getElementById('defeat-screen').classList.add('hidden');
        document.getElementById('victory-screen').classList.add('hidden');
        document.getElementById('hud').classList.remove('hidden');
        
        this.updateHUD();
        WeaponFX.cancelReload();
        WeaponFX.weapons.rifle.currentAmmo = WeaponFX.weapons.rifle.maxAmmo;
        WeaponFX.weapons.shotgun.currentAmmo = WeaponFX.weapons.shotgun.maxAmmo;
        WeaponFX.updateHUD();
    }

    update(deltaTime, scene, getCollidersCallback) {
        if (this.isDead) return;

        // 1. Process mouse camera rotation deltas
        const lookSpeed = 0.0022;
        this.yaw -= this.mouseDeltaX * lookSpeed;
        this.pitch -= this.mouseDeltaY * lookSpeed;
        
        // Clamp pitch to avoid screen flipping
        this.pitch = Math.max(-1.2, Math.min(1.1, this.pitch));
        
        // Reset deltas
        this.mouseDeltaX = 0;
        this.mouseDeltaY = 0;

        // Orient Roblox avatar based on camera view
        this.meshGroup.rotation.y = this.yaw;

        // 2. Apply movement vector mapping keys
        const moveVec = new THREE.Vector3();
        if (this.keys.w) moveVec.z -= 1;
        if (this.keys.s) moveVec.z += 1;
        if (this.keys.a) moveVec.x -= 1;
        if (this.keys.d) moveVec.x += 1;
        
        moveVec.normalize();
        
        // Orient relative to player's heading
        const orientedMove = new THREE.Vector3()
            .copy(moveVec)
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
            
        this.velocity.x = orientedMove.x * this.speed;
        this.velocity.z = orientedMove.z * this.speed;
        
        // 3. Gravity and jump dynamics
        if (!this.isGrounded) {
            this.velocity.y += this.gravity * deltaTime;
        } else {
            this.velocity.y = 0;
            if (this.keys.space) {
                this.velocity.y = this.jumpForce;
                this.isGrounded = false;
            }
        }
        
        // 4. Collision Detection using AABB (Axis-Aligned Bounding Box)
        const nextPos = new THREE.Vector3().copy(this.position).addScaledVector(this.velocity, deltaTime);
        
        // Collision colliders query
        const obstacles = getCollidersCallback();
        
        // Resolve collisions independently per axis for sliding against obstacles
        // Floor Check first
        this.isGrounded = false;
        if (nextPos.y <= 0.5) {
            nextPos.y = 0.5;
            this.isGrounded = true;
        }
        
        // Ceiling Check
        if (nextPos.y >= 3.0) {
            nextPos.y = 3.0;
            this.velocity.y = 0;
        }
        
        // Left & Right walls boundary checks (Train width)
        const trainBoundX = 3.1;
        if (nextPos.x < -trainBoundX) nextPos.x = -trainBoundX;
        if (nextPos.x > trainBoundX) nextPos.x = trainBoundX;
        
        // Dynamic obstacle collision (sliding resolve)
        this.resolveObstacleCollisions(nextPos, obstacles);

        // Update player model position
        this.position.copy(nextPos);
        this.meshGroup.position.copy(this.position);

        // 5. procedural Roblox walking animation
        this.animateHumanoid(moveVec.length() > 0, deltaTime);
    }

    resolveObstacleCollisions(nextPos, obstacles) {
        const pBox = new THREE.Box3();
        
        // Check X axis collision
        pBox.setFromCenterAndSize(
            new THREE.Vector3(nextPos.x, this.position.y, this.position.z), 
            new THREE.Vector3(this.width, this.height, this.depth)
        );
        
        for (let i = 0; i < obstacles.length; i++) {
            const obs = obstacles[i];
            if (!obs.geometry.boundingBox) obs.geometry.computeBoundingBox();
            
            const obsBox = new THREE.Box3().copy(obs.geometry.boundingBox).applyMatrix4(obs.matrixWorld);
            
            if (pBox.intersectsBox(obsBox)) {
                // Collided along X! Keep original position on X
                nextPos.x = this.position.x;
                break;
            }
        }
        
        // Check Z axis collision
        pBox.setFromCenterAndSize(
            new THREE.Vector3(this.position.x, this.position.y, nextPos.z), 
            new THREE.Vector3(this.width, this.height, this.depth)
        );
        
        for (let i = 0; i < obstacles.length; i++) {
            const obs = obstacles[i];
            const obsBox = new THREE.Box3().copy(obs.geometry.boundingBox).applyMatrix4(obs.matrixWorld);
            
            if (pBox.intersectsBox(obsBox)) {
                // Collided along Z! Keep original position on Z
                nextPos.z = this.position.z;
                break;
            }
        }

        // Check Y axis (landing on crates)
        pBox.setFromCenterAndSize(
            new THREE.Vector3(this.position.x, nextPos.y, this.position.z), 
            new THREE.Vector3(this.width, this.height, this.depth)
        );
        
        for (let i = 0; i < obstacles.length; i++) {
            const obs = obstacles[i];
            const obsBox = new THREE.Box3().copy(obs.geometry.boundingBox).applyMatrix4(obs.matrixWorld);
            
            if (pBox.intersectsBox(obsBox)) {
                // Check if landing on top of the crate
                if (this.position.y - this.height/2 >= obsBox.max.y - 0.2) {
                    nextPos.y = obsBox.max.y + this.height/2;
                    this.isGrounded = true;
                    this.velocity.y = 0;
                } else {
                    // Head hit bottom of block
                    nextPos.y = obsBox.min.y - this.height/2;
                    this.velocity.y = -2;
                }
                break;
            }
        }
    }

    animateHumanoid(isMoving, deltaTime) {
        this.animTime += deltaTime * (isMoving ? 12 : 3); // Faster swing during walk
        
        // Idle breathing bobbing
        const breath = Math.sin(this.animTime) * 0.02;
        this.head.position.y = 0.82 + breath;
        
        if (isMoving && this.isGrounded) {
            // Classic alternating Roblox limb swings
            const swing = Math.sin(this.animTime) * 0.5; // swing angle bounds
            
            // Left arm swaps with right leg
            this.leftArmPivot.rotation.x = swing;
            this.rightLegPivot.rotation.x = -swing;
            
            // If aiming/holding rifle, keep right arm aimed forward, left arm support
            if (WeaponFX.activeKey === 'rifle') {
                this.rightArmPivot.rotation.x = -Math.PI / 2.2 + Math.sin(this.animTime * 0.2) * 0.02; // Small gun breathe
                this.rightArmPivot.rotation.y = -0.15;
                this.leftArmPivot.rotation.x = -Math.PI / 3;
                this.leftArmPivot.rotation.y = 0.25;
            } else {
                // Shotgun hold stance
                this.rightArmPivot.rotation.x = -Math.PI / 2.3;
                this.rightArmPivot.rotation.y = -0.2;
                this.leftArmPivot.rotation.x = -Math.PI / 2.5;
                this.leftArmPivot.rotation.y = 0.4;
            }

            this.leftLegPivot.rotation.x = swing;
        } else if (!this.isGrounded) {
            // Jump Stance: Spread arms and legs slightly
            this.rightArmPivot.rotation.x = -0.3;
            this.rightArmPivot.rotation.y = 0.1;
            this.leftArmPivot.rotation.x = -0.3;
            this.leftArmPivot.rotation.y = -0.1;
            
            this.rightLegPivot.rotation.x = 0.25;
            this.leftLegPivot.rotation.x = -0.25;
        } else {
            // Idle Stance: reset limbs smoothly
            const lerpSpeed = 10 * deltaTime;
            
            this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0, lerpSpeed);
            this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, 0, lerpSpeed);
            
            // Weapon Hold stance during idle
            if (WeaponFX.activeKey === 'rifle') {
                this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, -Math.PI / 2.2 + Math.sin(this.animTime) * 0.015, lerpSpeed);
                this.rightArmPivot.rotation.y = THREE.MathUtils.lerp(this.rightArmPivot.rotation.y, -0.15, lerpSpeed);
                this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, -Math.PI / 3, lerpSpeed);
                this.leftArmPivot.rotation.y = THREE.MathUtils.lerp(this.leftArmPivot.rotation.y, 0.25, lerpSpeed);
            } else {
                this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, -Math.PI / 2.3, lerpSpeed);
                this.rightArmPivot.rotation.y = THREE.MathUtils.lerp(this.rightArmPivot.rotation.y, -0.2, lerpSpeed);
                this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, -Math.PI / 2.5, lerpSpeed);
                this.leftArmPivot.rotation.y = THREE.MathUtils.lerp(this.leftArmPivot.rotation.y, 0.4, lerpSpeed);
            }
        }
    }

    updateCamera(camera, scene) {
        // Calculate over-the-shoulder third-person camera vector
        // Target offset relative to player pos
        const shoulderOffsetVec = new THREE.Vector3(this.camShoulderOffset, 0, 0)
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
            
        const targetCamPos = new THREE.Vector3()
            .copy(this.position)
            .add(shoulderOffsetVec);
            
        // Calculate backward vector from camera angle
        const backDir = new THREE.Vector3(0, 0, 1)
            .applyAxisAngle(new THREE.Vector3(1, 0, 0), this.pitch)
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
            
        targetCamPos.addScaledVector(backDir, this.camDistance);
        targetCamPos.y += this.camHeight;
        
        // Simple Raycast to check if camera is clipping into walls
        const wallCheckRay = new THREE.Raycaster();
        const playerEyePos = new THREE.Vector3().copy(this.position).add(new THREE.Vector3(0, this.camHeight, 0));
        const camDir = new THREE.Vector3().subVectors(targetCamPos, playerEyePos).normalize();
        const distToCam = playerEyePos.distanceTo(targetCamPos);
        
        wallCheckRay.set(playerEyePos, camDir);
        // Only collide with train structures, not players or triggers
        const intersects = wallCheckRay.intersectObjects(scene.children.filter(c => c.userData.type === 'structure'), true);
        
        if (intersects.length > 0 && intersects[0].distance < distToCam) {
            // Push camera in front of wall hit point
            targetCamPos.copy(intersects[0].point).addScaledVector(camDir, -0.15);
        }
        
        // Smooth camera slide
        camera.position.lerp(targetCamPos, 0.2);
        
        // Calculate camera aim lookAt point
        const lookDir = new THREE.Vector3(0, 0, -1)
            .applyAxisAngle(new THREE.Vector3(1, 0, 0), this.pitch)
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw)
            .normalize();
            
        const lookTarget = new THREE.Vector3()
            .copy(camera.position)
            .addScaledVector(lookDir, 20.0); // Focus crosshair point in the distance
            
        camera.lookAt(lookTarget);
        
        // Calculate target point in world coordinates for raycast bullet targeting
        const crosshairRay = new THREE.Raycaster();
        crosshairRay.set(camera.position, lookDir);
        
        const shootIntersects = crosshairRay.intersectObjects(scene.children, true);
        if (shootIntersects.length > 0) {
            this.aimTarget.copy(shootIntersects[0].point);
        } else {
            // Default aiming in infinity distance
            this.aimTarget.copy(camera.position).addScaledVector(lookDir, WeaponFX.active.range);
        }
    }
}

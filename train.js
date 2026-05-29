import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

const CAR_LENGTH = 28;

export class TrainLevel {
    constructor(scene) {
        this.scene = scene;
        this.currentCar = 1;
        this.totalCars = 5;

        // All collidable obstacle meshes (crates, barriers, walls)
        this.obstacles = [];
        // All destructible barrels
        this.barrels = [];
        // Pneumatic doors between cars
        this.doors = [];
        // Scrolling backdrop objects
        this.backdropObjects = [];
        // Neon lights for flickering effects
        this.flickerLights = [];
        // Hazard steam vents
        this.steamVents = [];

        this.carGroups = [];
        this.buildAllCars();
        this.buildMovingBackdrop();
        this.buildStaticTrainShell();
    }

    buildStaticTrainShell() {
        // Floor — long metallic panel spanning all cars
        const floorMat = new THREE.MeshStandardMaterial({ color: 0x8a8a95, roughness: 0.9, metalness: 0.3 });
        const floorGeom = new THREE.BoxGeometry(6.4, 0.2, CAR_LENGTH * this.totalCars + 10);
        const floor = new THREE.Mesh(floorGeom, floorMat);
        floor.position.set(0, -0.1, -CAR_LENGTH * this.totalCars / 2 + 14);
        floor.receiveShadow = true;
        floor.userData.type = 'structure';
        this.scene.add(floor);

        // Ceiling
        const ceilMat = new THREE.MeshStandardMaterial({ color: 0x9a9aa0, roughness: 0.8, metalness: 0.4 });
        const ceilGeom = new THREE.BoxGeometry(6.4, 0.2, CAR_LENGTH * this.totalCars + 10);
        const ceil = new THREE.Mesh(ceilGeom, ceilMat);
        ceil.position.set(0, 4.1, -CAR_LENGTH * this.totalCars / 2 + 14);
        ceil.userData.type = 'structure';
        this.scene.add(ceil);

        // Left Wall
        const wallMat = new THREE.MeshStandardMaterial({ color: 0x909098, roughness: 0.7, metalness: 0.5 });
        const wallGeom = new THREE.BoxGeometry(0.2, 4.2, CAR_LENGTH * this.totalCars + 10);
        const wallL = new THREE.Mesh(wallGeom, wallMat);
        wallL.position.set(-3.2, 2.0, -CAR_LENGTH * this.totalCars / 2 + 14);
        wallL.userData.type = 'structure';
        this.scene.add(wallL);

        // Right Wall
        const wallR = new THREE.Mesh(wallGeom, wallMat);
        wallR.position.set(3.2, 2.0, -CAR_LENGTH * this.totalCars / 2 + 14);
        wallR.userData.type = 'structure';
        this.scene.add(wallR);
    }

    buildAllCars() {
        for (let i = 0; i < this.totalCars; i++) {
            const carZ = -(i * CAR_LENGTH);
            const group = new THREE.Group();
            group.position.z = carZ;
            group.userData.carIndex = i + 1;

            switch (i + 1) {
                case 1: this.buildCargoCar(group); break;
                case 2: this.buildSecurityCar(group); break;
                case 3: this.buildFireZoneCar(group); break;
                case 4: this.buildDarkTunnelCar(group); break;
                case 5: this.buildBossCabinCar(group); break;
            }

            this.scene.add(group);
            this.carGroups.push(group);

            // Add a pneumatic door at the front of each car (except last)
            if (i < this.totalCars - 1) {
                this.buildDoor(-(i * CAR_LENGTH) - CAR_LENGTH + 2, i);
            }
        }
    }

    buildCargoCar(group) {
        const crateMat = new THREE.MeshStandardMaterial({ color: 0x9a8a72, roughness: 0.9, metalness: 0.1 });
        const crateMarkMat = new THREE.MeshStandardMaterial({ color: 0x8a7a62, roughness: 0.9 });
        const metalMat = new THREE.MeshStandardMaterial({ color: 0x8a8a95, roughness: 0.6, metalness: 0.7 });

        // Scattered cargo crates
        const cratePositions = [
            [-1.8, 0, -4], [1.5, 0, -4], [-1.8, 1.2, -4],
            [1.8, 0, -10], [-0.5, 0, -12], [2.0, 0, -18],
            [-1.5, 0, -18], [0, 0, -22]
        ];
        cratePositions.forEach(([x, y, z]) => {
            const sz = 0.9 + Math.random() * 0.5;
            const g = new THREE.BoxGeometry(sz, sz, sz);
            const m = new THREE.Mesh(g, Math.random() > 0.5 ? crateMat : crateMarkMat);
            m.position.set(x, y + sz / 2, z);
            m.castShadow = true;
            m.receiveShadow = true;
            m.userData.type = 'structure';
            group.add(m);
            this.obstacles.push(m);
        });

        // Metal shelf structures
        const shelfGeom = new THREE.BoxGeometry(1.5, 0.08, 5);
        const shelf1 = new THREE.Mesh(shelfGeom, metalMat);
        shelf1.position.set(-2.4, 1.8, -8);
        shelf1.userData.type = 'structure';
        group.add(shelf1);

        // Ambient lighting — warm industrial yellow
        const light = new THREE.PointLight(0xffaa44, 1.5, 20);
        light.position.set(0, 3.5, -8);
        group.add(light);

        const light2 = new THREE.PointLight(0xffaa44, 1.0, 18);
        light2.position.set(0, 3.5, -18);
        group.add(light2);

        // Car label neon sign
        this.addNeonSign(group, 'CARGO BAY 1', new THREE.Vector3(0, 3.7, -1), 0xffaa00);
    }

    buildSecurityCar(group) {
        const barrierMat = new THREE.MeshStandardMaterial({ color: 0x8a9aaa, roughness: 0.3, metalness: 0.9 });
        const glassMat = new THREE.MeshStandardMaterial({
            color: 0x00f0ff, transparent: true, opacity: 0.15,
            roughness: 0.1, metalness: 0.0
        });
        const neonGreenMat = new THREE.MeshBasicMaterial({ color: 0x00ff66 });

        // Metal barriers for cover
        const barrierPos = [[-1.5, 0, -5], [1.5, 0, -5], [0, 0, -12], [-2.0, 0, -17], [2.0, 0, -17]];
        barrierPos.forEach(([x, y, z]) => {
            const g = new THREE.BoxGeometry(1.8, 1.1, 0.25);
            const m = new THREE.Mesh(g, barrierMat);
            m.position.set(x, 0.55, z);
            m.castShadow = true;
            m.userData.type = 'structure';
            group.add(m);
            this.obstacles.push(m);
        });

        // Glass security panels
        const panelPos = [[-2.8, 0, -9], [2.8, 0, -9]];
        panelPos.forEach(([x, y, z]) => {
            const g = new THREE.BoxGeometry(0.08, 3.2, 5);
            const m = new THREE.Mesh(g, glassMat);
            m.position.set(x, 1.6, z);
            group.add(m);
        });

        // Security camera props
        for (let z = -4; z >= -20; z -= 6) {
            const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.35), barrierMat);
            camBody.position.set(2.8, 3.6, z);
            camBody.rotation.y = Math.PI / 4;
            group.add(camBody);
            const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.12, 8), neonGreenMat);
            camLens.rotation.x = Math.PI / 2;
            camLens.position.z = 0.15;
            camBody.add(camLens);
        }

        // Neon grid floor strips
        for (let z = -2; z >= -24; z -= 3) {
            const strip = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.02, 0.06), new THREE.MeshBasicMaterial({ color: 0x00f0ff }));
            strip.position.set(0, 0.01, z);
            group.add(strip);
        }

        // Cyan ambient lights
        const light = new THREE.PointLight(0x00aaff, 2.0, 22);
        light.position.set(0, 3.5, -12);
        group.add(light);

        this.addNeonSign(group, 'SECURITY ZONE 2', new THREE.Vector3(0, 3.7, -1), 0x00f0ff);
    }

    buildFireZoneCar(group) {
        const pipeMat = new THREE.MeshStandardMaterial({ color: 0x9a7a50, roughness: 0.4, metalness: 0.8 });
        const hazardMat = new THREE.MeshStandardMaterial({ color: 0xee2200, roughness: 0.7, metalness: 0.1 });
        const glowMat = new THREE.MeshBasicMaterial({ color: 0xff4400 });
        const barrelMat = new THREE.MeshStandardMaterial({ color: 0xcc2200, roughness: 0.5, metalness: 0.3 });

        // Heat pipes running along ceiling
        for (let z = -2; z >= -24; z -= 4) {
            const pipeGeom = new THREE.CylinderGeometry(0.12, 0.12, 6, 8);
            const pipe = new THREE.Mesh(pipeGeom, pipeMat);
            pipe.rotation.z = Math.PI / 2;
            pipe.position.set(0, 3.8, z);
            group.add(pipe);

            const glowStrip = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 6, 8), glowMat);
            glowStrip.rotation.z = Math.PI / 2;
            glowStrip.position.set(0, 3.8, z);
            group.add(glowStrip);
        }

        // Explodable Red Barrels
        const barrelPositions = [[-1.5, 0, -6], [1.5, 0, -6], [0, 0, -14], [-1.5, 0, -20], [1.5, 0, -20]];
        barrelPositions.forEach(([x, y, z]) => {
            const g = new THREE.CylinderGeometry(0.3, 0.3, 0.8, 10);
            const m = new THREE.Mesh(g, barrelMat);
            m.position.set(x, 0.4, z);
            m.castShadow = true;
            m.userData = { type: 'barrel', health: 25, id: `barrel_${x}_${z}` };
            group.add(m);
            this.barrels.push(m);
            this.obstacles.push(m);

            // Warning stripe ring
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.04, 6, 20), hazardMat);
            ring.rotation.x = Math.PI / 2;
            ring.position.y = 0.2;
            m.add(ring);
        });

        // Steam vent hazard zones — flat emitter pads
        const ventPositions = [[0, 0, -10], [-1.5, 0, -16], [1.5, 0, -22]];
        ventPositions.forEach(([x, y, z]) => {
            const ventPad = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 12), new THREE.MeshStandardMaterial({ color: 0x8a8a99, metalness: 0.9 }));
            ventPad.position.set(x, 0.01, z);
            group.add(ventPad);
            this.steamVents.push({ pos: new THREE.Vector3(x, 0, z) + group.position, active: false, timer: Math.random() * 3 });
        });

        const light = new THREE.PointLight(0xff3300, 2.5, 20);
        light.position.set(0, 3.5, -12);
        group.add(light);

        this.addNeonSign(group, 'FIRE ZONE 3 — DANGER', new THREE.Vector3(0, 3.7, -1), 0xff2200);
    }

    buildDarkTunnelCar(group) {
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x7a7a7e, roughness: 1.0, metalness: 0.1 });
        const brokenMat = new THREE.MeshStandardMaterial({ color: 0x8a8a92, roughness: 0.9 });

        // Broken crates and debris piles
        const debrisPositions = [[-1.8, 0, -4], [1.5, 0, -7], [-1, 0, -11], [2, 0, -15], [-2, 0, -19], [0.5, 0, -22]];
        debrisPositions.forEach(([x, y, z]) => {
            const sz = 0.5 + Math.random() * 0.7;
            const g = new THREE.BoxGeometry(sz, sz * 0.7, sz);
            const m = new THREE.Mesh(g, Math.random() > 0.4 ? darkMat : brokenMat);
            m.position.set(x, sz * 0.35, z);
            m.rotation.y = Math.random() * Math.PI;
            m.userData.type = 'structure';
            group.add(m);
            this.obstacles.push(m);
        });

        // Flickering emergency lights (amber)
        const flickerPos = [[-2.9, 3.2, -6], [2.9, 3.2, -12], [-2.9, 3.2, -18], [2.9, 3.2, -22]];
        flickerPos.forEach(([x, y, z]) => {
            const light = new THREE.PointLight(0xffaa00, 3.0, 12);
            light.position.set(x, y, z);
            group.add(light);
            this.flickerLights.push({ light, baseIntensity: 3.0, timer: Math.random() * 5 });

            const lampBody = new THREE.Mesh(
                new THREE.BoxGeometry(0.2, 0.2, 0.2),
                new THREE.MeshBasicMaterial({ color: 0xffaa00 })
            );
            lampBody.position.set(x, y + 0.15, z);
            group.add(lampBody);
        });

        // Dense fog — achieved in game.js via FogExp2
        this.addNeonSign(group, 'SECTOR 4 — BLACKOUT', new THREE.Vector3(0, 3.7, -1), 0xffaa00);
    }

    buildBossCabinCar(group) {
        const techMat = new THREE.MeshStandardMaterial({ color: 0x7a8590, roughness: 0.2, metalness: 0.95 });
        const coreMat = new THREE.MeshStandardMaterial({ color: 0x6a8aa3, roughness: 0.1, metalness: 1.0 });
        const reactorGlowMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });

        // Central reactor core column
        const reactorCoreGeom = new THREE.CylinderGeometry(0.8, 0.8, 4.0, 16);
        this.reactorCore = new THREE.Mesh(reactorCoreGeom, coreMat);
        this.reactorCore.position.set(0, 2.0, -14);
        group.add(this.reactorCore);

        // Glowing reactor ring layers
        for (let i = 0; i < 5; i++) {
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.05, 8, 32), reactorGlowMat);
            ring.rotation.x = Math.PI / 2;
            ring.position.set(0, 2.0 + (i - 2) * 0.55, -14);
            group.add(ring);
        }

        // Surrounding computer desks
        const deskPositions = [[-2.2, 0, -8], [2.2, 0, -8], [-2.2, 0, -14], [2.2, 0, -14], [-2.2, 0, -20], [2.2, 0, -20]];
        deskPositions.forEach(([x, y, z]) => {
            const desk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.6), techMat);
            desk.position.set(x, 0.4, z);
            desk.castShadow = true;
            desk.userData.type = 'structure';
            group.add(desk);
            this.obstacles.push(desk);

            // Screen glow on each desk
            const screenMat = new THREE.MeshBasicMaterial({ color: x < 0 ? 0x00f0ff : 0xb500ff });
            const screen = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.04), screenMat);
            screen.position.set(0, 0.7, 0.3);
            desk.add(screen);
        });

        // Boss arena power lights — strong cyan + violet
        const bossLight1 = new THREE.PointLight(0x00f0ff, 3.0, 25);
        bossLight1.position.set(0, 3.8, -14);
        group.add(bossLight1);

        const bossLight2 = new THREE.PointLight(0xb500ff, 2.0, 25);
        bossLight2.position.set(0, 1.0, -14);
        group.add(bossLight2);

        this.addNeonSign(group, 'LOCOMOTIVE CORE — FINAL STAND', new THREE.Vector3(0, 3.7, -1), 0xb500ff);

        // Store bossLight1 ref for pulsing animation
        this.reactorLight = bossLight1;
    }

    addNeonSign(group, text, position, color) {
        // Simplified neon plaque using emissive block
        const signGeom = new THREE.BoxGeometry(5.0, 0.35, 0.06);
        const signMat = new THREE.MeshBasicMaterial({ color: color });
        const sign = new THREE.Mesh(signGeom, signMat);
        sign.position.copy(position);
        group.add(sign);

        const glowLight = new THREE.PointLight(color, 1.0, 6);
        glowLight.position.copy(position);
        group.add(glowLight);
    }

    buildDoor(zPos, carIndex) {
        const doorMat = new THREE.MeshStandardMaterial({ color: 0x8a95a0, roughness: 0.2, metalness: 0.95 });
        const doorGlowMat = new THREE.MeshBasicMaterial({ color: 0xff2200 }); // Red = locked

        // Two-panel sliding door
        const panelGeom = new THREE.BoxGeometry(3.0, 3.8, 0.15);

        const leftPanel = new THREE.Mesh(panelGeom, doorMat);
        leftPanel.position.set(-1.55, 1.9, zPos);
        leftPanel.userData = { type: 'structure', isDoor: true, panel: 'left' };
        this.scene.add(leftPanel);
        this.obstacles.push(leftPanel);

        const rightPanel = new THREE.Mesh(panelGeom, doorMat);
        rightPanel.position.set(1.55, 1.9, zPos);
        rightPanel.userData = { type: 'structure', isDoor: true, panel: 'right' };
        this.scene.add(rightPanel);
        this.obstacles.push(rightPanel);

        // Glow seam on door center
        const seamGeom = new THREE.BoxGeometry(0.05, 3.8, 0.18);
        const seam = new THREE.Mesh(seamGeom, doorGlowMat);
        seam.position.set(0, 1.9, zPos);
        this.scene.add(seam);

        this.doors.push({ leftPanel, rightPanel, seam, carIndex, open: false, seamMat: doorGlowMat });
    }

    openDoor(carIndex) {
        const door = this.doors[carIndex];
        if (!door || door.open) return;
        door.open = true;

        // Animate panels sliding apart
        const duration = 1500;
        const start = Date.now();
        const startL = door.leftPanel.position.x;
        const startR = door.rightPanel.position.x;

        const animate = () => {
            const t = Math.min((Date.now() - start) / duration, 1.0);
            const eased = 1 - Math.pow(1 - t, 3); // Ease out cubic

            door.leftPanel.position.x = startL - 3.1 * eased;
            door.rightPanel.position.x = startR + 3.1 * eased;

            // Change seam color to green (unlocked)
            door.seamMat.color.setHex(0x00ff66);

            // Remove from obstacles once fully open
            if (t >= 1.0) {
                const iL = this.obstacles.indexOf(door.leftPanel);
                if (iL >= 0) this.obstacles.splice(iL, 1);
                const iR = this.obstacles.indexOf(door.rightPanel);
                if (iR >= 0) this.obstacles.splice(iR, 1);
                return;
            }
            requestAnimationFrame(animate);
        };
        animate();
    }

    buildMovingBackdrop() {
        const towerMat = new THREE.MeshBasicMaterial({ color: 0x4a4a55 });
        const glowPillarMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
        const starMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

        // Create background transmission towers that scroll
        for (let i = 0; i < 40; i++) {
            const tower = new THREE.Group();
            const tH = 6 + Math.random() * 8;
            const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, tH, 0.3), towerMat);
            body.position.y = tH / 2;
            tower.add(body);

            // Neon glow tops
            const top = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), glowPillarMat);
            top.position.y = tH + 0.1;
            tower.add(top);

            const side = Math.random() > 0.5 ? 1 : -1;
            tower.position.set(side * (4.5 + Math.random() * 8), -0.2, -Math.random() * 200);
            this.scene.add(tower);
            this.backdropObjects.push({ mesh: tower, speed: 8 + Math.random() * 4, resetZ: -200 });
        }

        // Moving streaking star lines (speed blur effect)
        for (let i = 0; i < 80; i++) {
            const starGeom = new THREE.BoxGeometry(0.02, 0.02, 1.2 + Math.random() * 2.5);
            const star = new THREE.Mesh(starGeom, starMat);
            star.material.transparent = true;
            star.material.opacity = 0.3 + Math.random() * 0.4;
            star.position.set(
                (Math.random() - 0.5) * 30,
                Math.random() * 8,
                -Math.random() * 200
            );
            this.scene.add(star);
            this.backdropObjects.push({ mesh: star, speed: 20 + Math.random() * 15, resetZ: -200 });
        }
    }

    update(deltaTime, playerZPos) {
        // Scroll backdrop objects forward (toward positive Z) to simulate train movement
        this.backdropObjects.forEach(obj => {
            obj.mesh.position.z += obj.speed * deltaTime;
            if (obj.mesh.position.z > 20) {
                obj.mesh.position.z = obj.resetZ;
            }
        });

        // Pulse reactor core in boss car
        const t = Date.now() * 0.002;
        if (this.reactorCore) {
            this.reactorCore.rotation.y = t * 0.5;
        }
        if (this.reactorLight) {
            this.reactorLight.intensity = 2.5 + Math.sin(t * 3) * 1.0;
        }

        // Flicker emergency lights in dark tunnel
        this.flickerLights.forEach(fl => {
            fl.timer -= deltaTime;
            if (fl.timer <= 0) {
                fl.light.intensity = Math.random() > 0.3 ? fl.baseIntensity : 0.1;
                fl.timer = 0.05 + Math.random() * 0.2;
            }
        });
    }

    getObstacles() {
        return this.obstacles;
    }

    getBarrels() {
        return this.barrels;
    }

    destroyBarrel(barrelMesh) {
        const idx = this.barrels.indexOf(barrelMesh);
        if (idx >= 0) this.barrels.splice(idx, 1);
        const oidx = this.obstacles.indexOf(barrelMesh);
        if (oidx >= 0) this.obstacles.splice(oidx, 1);
        barrelMesh.parent.remove(barrelMesh);
        barrelMesh.geometry.dispose();
    }
}

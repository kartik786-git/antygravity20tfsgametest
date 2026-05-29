/**
 * game.js — Master Game Engine for Neo-Express: Roblox Cyberpunk TPS
 * Initializes Three.js, coordinates all subsystems, and runs the game loop.
 */

import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { AudioFX } from './audio.js';
import { WeaponFX } from './weapons.js';
import { Player } from './player.js';
import { TrainLevel } from './train.js';
import { EnemyManager } from './enemies.js';

// ──────────────────────────────────────────
// Scene & Renderer Setup
// ──────────────────────────────────────────
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 2.5; // Extra bright daylight visibility
renderer.outputColorSpace = THREE.SRGBColorSpace;

// Scene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdddde8); // Bright interior off-white for daylight
scene.fog = new THREE.FogExp2(0xdddde8, 0.008); // Very light haze, not dark

// Camera — Perspective, positioned by player.updateCamera()
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(0, 3, 14);

// ──────────────────────────────────────────
// Lighting Setup
// ──────────────────────────────────────────
// Ambient light — very dark for cyberpunk look
const ambientLight = new THREE.AmbientLight(0xcce0ff, 2.5); // Very bright ambient light
scene.add(ambientLight);

// Main directional light from above + slightly front
const dirLight = new THREE.DirectionalLight(0xffffff, 4.0); // Very bright daylight directional
dirLight.position.set(5, 12, 8);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 80;
dirLight.shadow.camera.left = -15;
dirLight.shadow.camera.right = 15;
dirLight.shadow.camera.top = 15;
dirLight.shadow.camera.bottom = -15;
scene.add(dirLight);

// Cyan accent fill light for sci-fi tones
const fillLight = new THREE.PointLight(0xaaddff, 3.0, 80); // Very bright fill light
fillLight.position.set(0, 6, 0);
scene.add(fillLight);

// ──────────────────────────────────────────
// Game State
// ──────────────────────────────────────────
const GameState = {
    MENU: 'menu',
    PLAYING: 'playing',
    PAUSED: 'paused',
    VICTORY: 'victory',
    DEFEAT: 'defeat'
};

let state = GameState.MENU;
let currentCar = 1;
const TOTAL_CARS = 5;
const CAR_LENGTH = 28;
const GAME_DURATION = 180; // seconds
let timeRemaining = GAME_DURATION;
let lastTime = performance.now();
let player, trainLevel, enemyManager;

// ──────────────────────────────────────────
// HUD Timer Helper
// ──────────────────────────────────────────
function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateTimerHUD() {
    const el = document.getElementById('timer-val');
    if (!el) return;
    el.innerText = formatTime(timeRemaining);
    if (timeRemaining <= 30) {
        el.className = 'value text-red';
    } else if (timeRemaining <= 60) {
        el.className = 'value text-warning';
    } else {
        el.className = 'value text-warning';
    }
}

function updateCarHUD() {
    const carEl = document.getElementById('car-val');
    const trainBar = document.getElementById('train-progress');
    if (carEl) carEl.innerText = `CAR ${currentCar} / ${TOTAL_CARS}`;
    if (trainBar) trainBar.style.width = `${(currentCar / TOTAL_CARS) * 100}%`;
}

function showAlert(message, duration = 2500) {
    const banner = document.getElementById('alert-banner');
    if (!banner) return;
    banner.innerText = message;
    banner.classList.remove('hidden');
    setTimeout(() => banner.classList.add('hidden'), duration);
}

// ──────────────────────────────────────────
// Fog per Car
// ──────────────────────────────────────────
function setCarFog(carNumber) {
    if (carNumber === 4) {
        // Dark tunnel — heavy fog
        scene.fog = new THREE.FogExp2(0x808088, 0.025);
    } else if (carNumber === 3) {
        // Fire zone — reddish haze
        scene.fog = new THREE.Fog(0xddaa88, 10, 55);
    } else if (carNumber === 5) {
        // Boss cabin — deep violet
        scene.fog = new THREE.Fog(0xaaaacc, 12, 65);
    } else {
        scene.fog = new THREE.FogExp2(0xc0c0cc, 0.012);
    }
}

// ──────────────────────────────────────────
// Pointer Lock
// ──────────────────────────────────────────
function requestPointerLock() {
    canvas.requestPointerLock = canvas.requestPointerLock || canvas.mozRequestPointerLock;
    canvas.requestPointerLock();
}

canvas.addEventListener('click', () => {
    if (state === GameState.PLAYING) {
        requestPointerLock();

        // Fire weapon on click
        if (player && !player.isDead) {
            const collidersWithEnemies = [
                ...trainLevel.getObstacles(),
                ...enemyManager.getAllEnemyMeshes()
            ];

            WeaponFX.setCollidersCallback(() => collidersWithEnemies);
            WeaponFX.shoot(
                scene,
                player.position,
                player.yaw,
                player.aimTarget,
                (enemyId, damage, mesh) => {
                    if (enemyId === 'boss') {
                        enemyManager.damageBoss(damage);
                    } else if (enemyId === 'barrel') {
                        handleBarrelHit(mesh, damage);
                    } else {
                        enemyManager.damageEnemy(enemyId, damage);
                    }
                }
            );

            // Animate crosshair recoil
            const crosshair = document.getElementById('crosshair');
            if (crosshair) {
                crosshair.classList.add('crosshair-shoot');
                setTimeout(() => crosshair.classList.remove('crosshair-shoot'), 80);
            }
        }
    }
});

document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && state === GameState.PLAYING) {
        state = GameState.PAUSED;
        document.getElementById('pause-screen').classList.remove('hidden');
    }
});

// ──────────────────────────────────────────
// Barrel Explosion
// ──────────────────────────────────────────
function handleBarrelHit(barrelMesh, damage) {
    if (!barrelMesh || !barrelMesh.userData) return;
    barrelMesh.userData.health = (barrelMesh.userData.health || 25) - damage;

    if (barrelMesh.userData.health <= 0) {
        const pos = new THREE.Vector3();
        barrelMesh.getWorldPosition(pos);

        // Destroy barrel mesh
        trainLevel.destroyBarrel(barrelMesh);
        AudioFX.playExplosion();

        // Explosion light flash
        const exLight = new THREE.PointLight(0xff5500, 8, 10);
        exLight.position.copy(pos);
        scene.add(exLight);
        setTimeout(() => scene.remove(exLight), 300);

        // Splash damage to nearby enemies
        enemyManager.enemies.forEach(e => {
            const dist = e.meshGroup.position.distanceTo(pos);
            if (dist < 4.5) {
                e.takeDamage(50 * (1 - dist / 4.5));
            }
        });

        // Damage player if too close
        if (player.position.distanceTo(pos) < 3.5) {
            player.takeDamage(30);
        }

        // Create explosion sparks
        WeaponFX.createImpactSparks(scene, pos, 0xff4400);
    }
}

// ──────────────────────────────────────────
// Wave Clear → Car Advancement
// ──────────────────────────────────────────
function onWaveClear(clearedCar) {
    if (state !== GameState.PLAYING) return;

    if (clearedCar >= TOTAL_CARS) {
        // All cars cleared → VICTORY
        triggerVictory();
        return;
    }

    const nextCar = clearedCar + 1;

    // Open the door between cleared car and next
    trainLevel.openDoor(clearedCar - 1); // door index = car index - 1
    AudioFX.playPneumaticDoor();

    showAlert(`CAR ${clearedCar} CLEARED — ADVANCING TO CAR ${nextCar}`, 2800);

    // Move player forward and update car info
    setTimeout(() => {
        currentCar = nextCar;
        updateCarHUD();
        setCarFog(currentCar);
        AudioFX.setMusicTension(currentCar);

        // Spawn next car wave
        enemyManager.spawnWave(currentCar);

        // Update HUD wave text
        const waveEl = document.getElementById('wave-val');
        if (waveEl) waveEl.innerText = `CLEARING WAVE`;

        showAlert(`ENTERING ${getCarName(currentCar)} — PREPARE FOR COMBAT!`, 2500);
    }, 3000);
}

function getCarName(carNum) {
    const names = ['CARGO BAY', 'SECURITY ZONE', 'FIRE REACTOR', 'DARK TUNNEL', 'BOSS CORE'];
    return names[carNum - 1] || `CAR ${carNum}`;
}

// ──────────────────────────────────────────
// Game Start / Restart
// ──────────────────────────────────────────
function initGame() {
    // Clear previous objects if restarting
    while (scene.children.length > 0) {
        const obj = scene.children[0];
        scene.remove(obj);
    }
    scene.add(ambientLight);
    scene.add(dirLight);
    scene.add(fillLight);

    // Reset state
    currentCar = 1;
    timeRemaining = GAME_DURATION;
    state = GameState.PLAYING;
    scene.fog = new THREE.FogExp2(0xdddde8, 0.008);

    // Re-init audio
    AudioFX.init();
    AudioFX.startMusic();

    // Build World
    trainLevel = new TrainLevel(scene);
    enemyManager = new EnemyManager(scene);
    enemyManager.onWaveClear = onWaveClear;

    // Build Player
    player = new Player(scene);
    WeaponFX.updateHUD();

    // Wire weapon collider callback
    WeaponFX.setCollidersCallback(() => [
        ...trainLevel.getObstacles(),
        ...enemyManager.getAllEnemyMeshes()
    ]);

    // Spawn first wave
    enemyManager.spawnWave(1);
    updateCarHUD();
    updateTimerHUD();

    // Hide overlays
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('victory-screen').classList.add('hidden');
    document.getElementById('defeat-screen').classList.add('hidden');
    document.getElementById('pause-screen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');

    showAlert('CAR 1 — CARGO BAY BREACH DETECTED!', 3000);

    requestPointerLock();
}

function triggerVictory() {
    state = GameState.VICTORY;
    AudioFX.playVictory();
    AudioFX.stopMusic();
    document.getElementById('victory-screen').classList.remove('hidden');
    document.getElementById('hud').classList.add('hidden');
    document.exitPointerLock();
}

function triggerDefeat(reason) {
    state = GameState.DEFEAT;
    const dr = document.getElementById('defeat-reason');
    if (dr) dr.innerText = reason || 'VITAL SYSTEMS OFFLINE.';
    document.getElementById('defeat-screen').classList.remove('hidden');
    document.getElementById('hud').classList.add('hidden');
    AudioFX.playDefeat();
    AudioFX.stopMusic();
    document.exitPointerLock();
}

// ──────────────────────────────────────────
// Main Game Loop
// ──────────────────────────────────────────
function gameLoop(now) {
    requestAnimationFrame(gameLoop);

    const deltaTime = Math.min((now - lastTime) / 1000, 0.05); // Cap delta to 50ms
    lastTime = now;

    if (state === GameState.PLAYING) {
        // 1. Countdown timer
        timeRemaining -= deltaTime;
        if (timeRemaining <= 0) {
            timeRemaining = 0;
            updateTimerHUD();
            triggerDefeat('TIME LIMIT EXCEEDED — LOCOMOTIVE REACTOR MELTDOWN CRITICAL!');
            return;
        }
        updateTimerHUD();

        // 2. Update player (movement, camera, collisions)
        player.update(deltaTime, scene, () => trainLevel.getObstacles());
        player.updateCamera(camera, scene);

        // 3. Update enemies (AI, attacks)
        enemyManager.update(deltaTime, player.position, (dmg) => player.takeDamage(dmg));

        // 4. Update weapon visuals (trails, sparks)
        WeaponFX.updateVisuals(scene, deltaTime);

        // 5. Update train level (backdrop scroll, reactor pulse, flickering lights)
        trainLevel.update(deltaTime, player.position.z);

        // 6. Ambient fill light oscillation
        fillLight.position.x = Math.sin(now * 0.0008) * 5;
        fillLight.intensity = 2.5 + Math.sin(now * 0.002) * 0.5; // Bright oscillation for daylight

        // 7. Check player death
        if (player.isDead && state !== GameState.DEFEAT) {
            triggerDefeat('VITAL INTEGRITY REDUCED TO 0% — MISSION FAILED!');
        }
    }

    // Always render scene
    renderer.render(scene, camera);
}

// ──────────────────────────────────────────
// UI Event Listeners
// ──────────────────────────────────────────
document.getElementById('start-btn').addEventListener('click', () => {
    AudioFX.init();
    initGame();
});

document.getElementById('resume-btn').addEventListener('click', () => {
    state = GameState.PLAYING;
    document.getElementById('pause-screen').classList.add('hidden');
    requestPointerLock();
    AudioFX.resume();
});

document.getElementById('restart-vic-btn').addEventListener('click', () => {
    initGame();
});

document.getElementById('restart-def-btn').addEventListener('click', () => {
    initGame();
});

// Pause via Escape key
window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && state === GameState.PLAYING) {
        state = GameState.PAUSED;
        document.getElementById('pause-screen').classList.remove('hidden');
    } else if (e.code === 'Escape' && state === GameState.PAUSED) {
        state = GameState.PLAYING;
        document.getElementById('pause-screen').classList.add('hidden');
        requestPointerLock();
    }
});

// ──────────────────────────────────────────
// Resize Handler
// ──────────────────────────────────────────
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

// ──────────────────────────────────────────
// Kick off the render loop immediately (shows start screen over static scene)
// ──────────────────────────────────────────
requestAnimationFrame(gameLoop);

import * as THREE from '../../vendor/three/three.module.min.js';

/**
 * Realistic First-Person Horror Player Controller (Priority 1):
 * - Smooth damped WASD movement (walk / sprint with stamina / stealth crouch)
 * - Pointer Lock mouse look with subtle strafe tilt & breathing sway
 * - Footstep-synced procedural head-bob & 3D wood/carpet footstep audio
 * - Sliding circle-vs-AABB collision with dynamic colliders & staircase floor height
 * - Spring-damped held vintage flashlight with gobo lens projection & paranormal flicker
 * - Raycast interaction detector + wake-up cinematic sequence
 */
export class PlayerController {
  constructor(camera, scene, audio, textures, domElement) {
    this.camera = camera;
    this.scene = scene;
    this.audio = audio;
    this.domElement = domElement;

    // Spatial state
    this.position = new THREE.Vector3(-1.35, 0, -1.65);
    this.velocity = new THREE.Vector3();
    this.yaw = -0.35;
    this.pitch = 0.0;
    this.roll = 0.0;

    // Physical dimensions
    this.radius = 0.30;
    this.standEyeHeight = 1.66;
    this.crouchEyeHeight = 0.94;
    this.currentEyeHeight = this.standEyeHeight;
    this.floorY = 0;

    // Movement tuning
    this.walkSpeed = 2.65;
    this.sprintSpeed = 4.55;
    this.crouchSpeed = 1.45;
    this.stamina = 100;
    this.exhausted = false;
    this.isCrouching = false;
    this.isSprinting = false;
    this.noiseLevel = 0; // 0..1 heard by paranormal AI
    this.isHidden = false;
    this.activeHideSpot = null; // dedicated interactive locker/wardrobe/alcove hiding spot
    this.survival = null; // attached SurvivalSystems reference
    this.onEmitNoise = null; // (worldPos, radius) callback to alert Ghost AI
    this.onHideStateChange = null;
    this._exhaustionGaspPlayed = false;

    // Head bob & steps
    this.bobPhase = 0;
    this.lastStepSign = 1;

    // Input state
    this.keys = new Set();
    this.isLocked = false;
    this.enabled = false;
    this.mouseSensitivity = 0.0021;

    // World collision & elevation hooks
    this.colliders = []; // { minX, maxX, minZ, maxZ, minY?, maxY?, enabled: true, id? }
    this.heightResolver = () => 0;
    this.carpetCheck = () => false;
    this.hidingZones = []; // { minX, maxX, minZ, maxZ, checkClosed: () => bool }

    // Interaction raycasting (throttled to 20Hz + pre-allocated scratch vectors for zero GC!)
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 2.75;
    this.interactableMeshes = [];
    this.hoveredInteractable = null;
    this._rayCenter = new THREE.Vector2(0, 0);
    this._rayTimer = 0;
    this._tmpHandOffset = new THREE.Vector3();
    this._tmpFlashOrigin = new THREE.Vector3();
    this._tmpForward = new THREE.Vector3();

    // Flashlight rig
    this.hasFlashlight = false;
    this.flashlightOn = false;
    this.flashlightFlicker = 0;
    this._flashQuat = new THREE.Quaternion();
    this._setupFlashlight(textures);

    // Wake-up sequence state
    this.wakeSequence = {
      active: false,
      time: 0,
      duration: 3.6,
      onComplete: null,
    };

    // Jump scare override
    this.lookOverrideTarget = null;

    this._bindEvents();
  }

  _setupFlashlight(textures) {
    // SpotLight with realistic optical cookie texture and shadow casting
    this.flashlight = new THREE.SpotLight('#fff0d4', 0, 20, Math.PI * 0.24, 0.52, 1.45);
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.set(1024, 1024);
    this.flashlight.shadow.camera.near = 0.15;
    this.flashlight.shadow.camera.far = 20;
    this.flashlight.shadow.bias = -0.0005;
    if (textures && textures.materials.flashlightCookie) {
      this.flashlight.map = textures.materials.flashlightCookie;
    }

    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Subtle soft bounce fill near player when flashlight is active
    this.flashBounce = new THREE.PointLight('#ffdca8', 0, 4.2, 1.8);
    this.scene.add(this.flashBounce);

    // Held first-person flashlight model attached to camera
    this.flashHandGroup = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.45, metalness: 0.75 });
    const headMat = new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.35, metalness: 0.85 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#fff4dc',
      emissive: '#ffdca2',
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    this._flashLensMat = lensMat;

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.22, 14), bodyMat);
    handle.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.024, 0.055, 16), headMat);
    head.rotation.x = Math.PI / 2;
    head.position.z = -0.13;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), lensMat);
    lens.position.z = -0.159;
    lens.rotation.y = Math.PI;

    // Subtle volumetric dust-beam cone projecting forward from the held flashlight!
    const coneGeo = new THREE.ConeGeometry(0.68, 3.8, 18, 1, true);
    coneGeo.translate(0, -1.9, 0);
    coneGeo.rotateX(Math.PI / 2);
    this._flashConeMat = new THREE.MeshBasicMaterial({
      color: '#ffefd0',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const volCone = new THREE.Mesh(coneGeo, this._flashConeMat);
    volCone.position.z = -0.16;

    this.flashHandGroup.add(handle, head, lens, volCone);
    this.flashHandGroup.position.set(0.24, -0.22, -0.34);
    this.flashHandGroup.visible = false;
    this.camera.add(this.flashHandGroup);
    this.scene.add(this.camera);
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (this.enabled) e.preventDefault();
      }
      this.keys.add(e.code);

      if (!this.enabled) return;
      if (e.code === 'KeyC' || e.code === 'ControlLeft') {
        if (!e.repeat) this.isCrouching = !this.isCrouching;
      }
      if (e.code === 'KeyF' && !e.repeat) {
        this.toggleFlashlight();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.isLocked || !this.enabled || this.wakeSequence.active || this.lookOverrideTarget) return;
      const dx = Math.max(-140, Math.min(140, e.movementX || 0));
      const dy = Math.max(-140, Math.min(140, e.movementY || 0));
      this.yaw -= dx * this.mouseSensitivity;
      this.pitch -= dy * this.mouseSensitivity;
      const limit = this.activeHideSpot ? Math.PI * 0.24 : Math.PI * 0.455;
      this.pitch = Math.max(-limit, Math.min(limit, this.pitch));

      // Clamp horizontal peek range when peering out from inside a hiding cabinet
      if (this.activeHideSpot) {
        const baseYaw = this.activeHideSpot.lookYaw;
        let diff = this.yaw - baseYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        diff = Math.max(-0.72, Math.min(0.72, diff));
        this.yaw = baseYaw + diff;
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.isLocked = document.pointerLockElement === this.domElement;
      if (this.onLockChange) this.onLockChange(this.isLocked);
    });
  }

  requestPointerLock() {
    if (this.domElement && this.domElement.requestPointerLock) {
      try {
        const res = this.domElement.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch (_) {}
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
  }

  grantFlashlight(autoEnable = true) {
    this.hasFlashlight = true;
    this.flashHandGroup.visible = true;
    if (autoEnable && !this.flashlightOn) {
      this.flashlightOn = true;
      this.audio.playClick(1700, 0.28);
    }
  }

  toggleFlashlight() {
    if (!this.hasFlashlight) {
      if (this.onHint) this.onHint('You have no flashlight yet. Search the bedroom.');
      return;
    }
    if (this.activeHideSpot && !this.flashlightOn) {
      if (this.onHint) this.onHint('Keep your flashlight off while hiding inside!');
      return;
    }
    this.flashlightOn = !this.flashlightOn;
    this.audio.playClick(this.flashlightOn ? 1850 : 1250, 0.25);
    if (this.onFlashlightToggle) this.onFlashlightToggle(this.flashlightOn);
  }

  enterHidingSpot(spot) {
    if (this.activeHideSpot) return;
    this.activeHideSpot = spot;
    this.isHidden = true;
    this.isCrouching = true;
    this.velocity.set(0, 0, 0);
    this.position.set(spot.insidePos.x, spot.floorY, spot.insidePos.z);
    this.floorY = spot.floorY;
    this.yaw = spot.lookYaw;
    this.pitch = 0;
    if (this.flashlightOn) {
      this.flashlightOn = false;
      this.audio.playClick(1200, 0.2);
    }
    this.audio.playCreak(0.22, 190, spot.insidePos);
    if (this.onHideStateChange) this.onHideStateChange(true, spot);
  }

  exitHidingSpot() {
    if (!this.activeHideSpot) return;
    const spot = this.activeHideSpot;
    this.activeHideSpot = null;
    this.isHidden = false;
    this.isCrouching = false;
    this.position.set(spot.exitPos.x, spot.floorY, spot.exitPos.z);
    this.floorY = spot.floorY;
    this.yaw = spot.lookYaw;
    this.audio.playCreak(0.24, 210, spot.exitPos);
    if (this.onHideStateChange) this.onHideStateChange(false, spot);
  }

  /**
   * Fast 2D Segment-vs-AABB Line-of-Sight test against active wall & closed door colliders
   * on the same elevation floor. Ensures Ghost AI cannot see through solid walls or shut doors.
   */
  hasLineOfSight(ax, az, bx, bz, floorY) {
    const checkY = floorY + 0.8;
    const dx = bx - ax;
    const dz = bz - az;

    for (const c of this.colliders) {
      if (!c.enabled) continue;
      if (checkY < c.minY || checkY > c.maxY) continue;
      // Ignore small low objects when standing? All architectural walls/doors/bookcases block sight!
      let tmin = 0.0;
      let tmax = 1.0;

      if (Math.abs(dx) < 1e-6) {
        if (ax < c.minX || ax > c.maxX) continue;
      } else {
        const inv = 1 / dx;
        let t1 = (c.minX - ax) * inv;
        let t2 = (c.maxX - ax) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (Math.abs(dz) < 1e-6) {
        if (az < c.minZ || az > c.maxZ) continue;
      } else {
        const inv = 1 / dz;
        let t1 = (c.minZ - az) * inv;
        let t2 = (c.maxZ - az) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      // Segment intersects solid collider between A and B!
      if (tmin > 0.02 && tmin < 0.98) {
        return false;
      }
    }
    return true;
  }

  startWakeUpSequence(onComplete) {
    this.wakeSequence.active = true;
    this.wakeSequence.time = 0;
    this.wakeSequence.onComplete = onComplete;
    this.position.set(-1.35, 0, -1.65);
    this.yaw = -0.3;
    this.pitch = 0.0;
    this.isCrouching = false;
    this.velocity.set(0, 0, 0);
  }

  teleport(x, z, yaw = 0, floorY = 0) {
    if (this.activeHideSpot) {
      this.activeHideSpot = null;
      if (this.onHideStateChange) this.onHideStateChange(false, null);
    }
    this.position.set(x, floorY, z);
    this.floorY = floorY;
    this.yaw = yaw;
    this.pitch = 0;
    this.velocity.set(0, 0, 0);
    this.lookOverrideTarget = null;
    this.wakeSequence.active = false;
  }

  addCollider(collider) {
    const entry = { enabled: true, minY: -10, maxY: 10, ...collider };
    this.colliders.push(entry);
    return entry;
  }

  setInteractables(interactableObjects) {
    this.interactableMeshes = [];
    for (const obj of interactableObjects) {
      if (obj.mesh) {
        obj.mesh.traverse((child) => {
          if (child.isMesh) {
            child.userData.interactable = obj;
            this.interactableMeshes.push(child);
          }
        });
      }
    }
  }

  update(dt, elapsed) {
    // 1. Wake-up cinematic animation (lying on bed staring at ceiling -> rising to feet)
    if (this.wakeSequence.active) {
      this._updateWakeUp(dt, elapsed);
      this._updateFlashlightRig(dt, elapsed);
      return;
    }

    // 2. Jump scare camera lock override
    if (this.lookOverrideTarget) {
      const targetPos = this.lookOverrideTarget.clone();
      this.camera.lookAt(targetPos);
      this._updateFlashlightRig(dt, elapsed);
      return;
    }

    if (this.enabled) {
      this._updateMovement(dt, elapsed);
      this._rayTimer += dt;
      if (this._rayTimer >= 0.05) {
        this._rayTimer = 0;
        this._updateInteractionRaycast();
      }
    } else {
      this.hoveredInteractable = null;
    }

    this._updateCamera(dt, elapsed);
    this._updateFlashlightRig(dt, elapsed);
    this._updateHidingState();
  }

  _updateWakeUp(dt, elapsed) {
    const seq = this.wakeSequence;
    seq.time += dt;
    const t = Math.min(1, seq.time / seq.duration);

    // Eyelid blink curve (0 -> half open -> blink shut -> open)
    let open = 0;
    if (t < 0.22) open = (t / 0.22) * 0.55;
    else if (t < 0.34) open = 0.55 - ((t - 0.22) / 0.12) * 0.45;
    else if (t < 0.58) open = 0.1 + ((t - 0.34) / 0.24) * 0.9;
    else open = 1;

    const topLid = document.getElementById('eyelid-top');
    const botLid = document.getElementById('eyelid-bottom');
    if (topLid && botLid) {
      const pct = Math.max(0, (1 - open) * 52);
      topLid.style.height = `${pct}vh`;
      botLid.style.height = `${pct}vh`;
    }

    // Smoothly transition from lying on bed (-2.25, 0.92, -2.05 looking up) to standing (-1.35, 1.66, -1.65)
    const rise = Math.max(0, (t - 0.32) / 0.68);
    const ease = rise * rise * (3 - 2 * rise);

    const startPos = new THREE.Vector3(-2.15, 0.94, -2.05);
    const endPos = new THREE.Vector3(-1.35, this.standEyeHeight, -1.65);
    this.camera.position.lerpVectors(startPos, endPos, ease);

    const startPitch = 1.22; // Staring straight up at cracking ceiling
    const endPitch = -0.04;
    const startYaw = -0.9;
    const endYaw = -0.45;

    const curPitch = THREE.MathUtils.lerp(startPitch, endPitch, ease) + Math.sin(elapsed * 2.2) * 0.02 * (1 - ease);
    const curYaw = THREE.MathUtils.lerp(startYaw, endYaw, ease);
    const curRoll = Math.sin(rise * Math.PI) * 0.16;

    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(curPitch, curYaw, curRoll);

    if (t >= 1) {
      seq.active = false;
      this.position.set(endPos.x, 0, endPos.z);
      this.yaw = endYaw;
      this.pitch = endPitch;
      this.roll = 0;
      if (topLid && botLid) {
        topLid.style.height = '0vh';
        botLid.style.height = '0vh';
      }
      if (seq.onComplete) seq.onComplete();
    }
  }

  _updateMovement(dt, elapsed) {
    // Locked inside a hiding cupboard/locker: allow gentle peeking, no walking until [E] Exit
    if (this.activeHideSpot) {
      this.velocity.set(0, 0, 0);
      this.isSprinting = false;
      this.stamina = Math.min(100, this.stamina + dt * 22);
      this.currentEyeHeight = THREE.MathUtils.lerp(this.currentEyeHeight, 1.32, 1 - Math.exp(-10 * dt));
      this.noiseLevel = this.survival && this.survival.isHoldingBreath ? 0.0 : 0.08;
      if (!this.isLocked) {
        if (this.keys.has('ArrowLeft')) this.yaw += 1.4 * dt;
        if (this.keys.has('ArrowRight')) this.yaw -= 1.4 * dt;
        const baseYaw = this.activeHideSpot.lookYaw;
        let diff = this.yaw - baseYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw = baseYaw + Math.max(-0.72, Math.min(0.72, diff));
      }
      return;
    }

    // Allow keyboard turning fallback (Left/Right arrows can turn if not pointer locked)
    let moveForward = 0;
    let moveRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD')) moveRight += 1;
    if (this.keys.has('KeyA')) moveRight -= 1;

    if (!this.isLocked) {
      if (this.keys.has('ArrowLeft')) this.yaw += 1.8 * dt;
      if (this.keys.has('ArrowRight')) this.yaw -= 1.8 * dt;
    } else {
      if (this.keys.has('ArrowRight')) moveRight += 1;
      if (this.keys.has('ArrowLeft')) moveRight -= 1;
    }

    const inputLen = Math.hypot(moveForward, moveRight);
    const isMoving = inputLen > 0.01;
    if (isMoving) {
      moveForward /= inputLen;
      moveRight /= inputLen;
    }

    // Sprint & Stamina
    const wantsSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !this.isCrouching && moveForward > 0.2;
    if (wantsSprint && !this.exhausted && this.stamina > 2) {
      this.isSprinting = true;
      this.stamina = Math.max(0, this.stamina - dt * 22);
      if (this.stamina <= 0.5) {
        this.exhausted = true;
        if (!this._exhaustionGaspPlayed) {
          this._exhaustionGaspPlayed = true;
          this.audio.playBreathGasp();
          if (this.onEmitNoise) this.onEmitNoise(this.position.clone(), 7.5);
        }
      }
    } else {
      this.isSprinting = false;
      this.stamina = Math.min(100, this.stamina + dt * (isMoving ? 14 : 22));
      if (this.exhausted && this.stamina > 30) {
        this.exhausted = false;
        this._exhaustionGaspPlayed = false;
      }
    }

    const targetSpeed = this.isCrouching
      ? this.crouchSpeed
      : this.isSprinting
      ? this.sprintSpeed
      : this.walkSpeed;

    // Convert input to world XZ relative to camera yaw
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const wishX = (-sinY * moveForward + cosY * moveRight) * targetSpeed;
    const wishZ = (-cosY * moveForward - sinY * moveRight) * targetSpeed;

    // Smooth realistic inertia acceleration & damping
    const accel = isMoving ? 11.5 : 13.0;
    const blend = 1 - Math.exp(-accel * dt);
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, wishX, blend);
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, wishZ, blend);

    // Apply movement + iterative sliding collision
    const nextX = this.position.x + this.velocity.x * dt;
    const nextZ = this.position.z + this.velocity.z * dt;
    const resolved = this._resolveCollisions(nextX, nextZ);
    this.position.x = resolved.x;
    this.position.z = resolved.z;

    // Resolve smooth floor height (supports Grand Foyer staircase!)
    const targetFloorY = this.heightResolver(this.position.x, this.position.z);
    this.floorY = THREE.MathUtils.lerp(this.floorY, targetFloorY, 1 - Math.exp(-16 * dt));
    this.position.y = this.floorY;

    // Smooth crouch eye-height interpolation
    const desiredEye = this.isCrouching ? this.crouchEyeHeight : this.standEyeHeight;
    this.currentEyeHeight = THREE.MathUtils.lerp(this.currentEyeHeight, desiredEye, 1 - Math.exp(-10 * dt));

    // Horizontal speed & footstep head-bob sync
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (speed > 0.25) {
      const bobFreq = this.isSprinting ? 11.2 : this.isCrouching ? 5.6 : 7.8;
      this.bobPhase += dt * bobFreq;
      const stepSin = Math.sin(this.bobPhase);
      if (stepSin < -0.7 && this.lastStepSign >= -0.7) {
        const mode = this.isSprinting ? 'sprint' : this.isCrouching ? 'crouch' : 'walk';
        const onCarpet = this.carpetCheck(this.position.x, this.position.z);
        this.audio.playFootstep(mode, onCarpet);
        if (this.onEmitNoise) {
          const noiseRad = this.isSprinting ? 14.0 : this.isCrouching ? 1.8 : (onCarpet ? 3.5 : 5.6);
          this.onEmitNoise(this.position.clone(), noiseRad);
        }
      }
      this.lastStepSign = stepSin;
      this.noiseLevel = this.isSprinting ? 1.0 : this.isCrouching ? 0.14 : 0.48;
    } else {
      this.noiseLevel = Math.max(0, this.noiseLevel - dt * 2.5);
    }

    // Subtle strafe camera roll
    const targetRoll = -moveRight * (this.isSprinting ? 0.022 : 0.012);
    this.roll = THREE.MathUtils.lerp(this.roll, targetRoll, 1 - Math.exp(-8 * dt));
  }

  _resolveCollisions(x, z) {
    let px = x;
    let pz = z;
    const r = this.radius;
    const py = this.floorY + 0.5;

    for (let iter = 0; iter < 3; iter++) {
      for (const c of this.colliders) {
        if (!c.enabled) continue;
        if (py < c.minY || py > c.maxY) continue;

        const closestX = Math.max(c.minX, Math.min(px, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(pz, c.maxZ));
        const dx = px - closestX;
        const dz = pz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < r * r) {
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const push = r - dist;
            px += (dx / dist) * push;
            pz += (dz / dist) * push;
          } else {
            // Inside box fallback: push out along shallowest axis
            const left = Math.abs(px - c.minX);
            const right = Math.abs(c.maxX - px);
            const back = Math.abs(pz - c.minZ);
            const front = Math.abs(c.maxZ - pz);
            const m = Math.min(left, right, back, front);
            if (m === left) px = c.minX - r;
            else if (m === right) px = c.maxX + r;
            else if (m === back) pz = c.minZ - r;
            else pz = c.maxZ + r;
          }
        }
      }
    }
    return { x: px, z: pz };
  }

  _updateCamera(dt, elapsed) {
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const speedNorm = Math.min(1, speed / this.sprintSpeed);

    const bobAmpY = (this.isSprinting ? 0.055 : this.isCrouching ? 0.018 : 0.032) * speedNorm;
    const bobAmpX = (this.isSprinting ? 0.03 : 0.016) * speedNorm;

    const bobY = Math.sin(this.bobPhase) * bobAmpY;
    const bobX = Math.cos(this.bobPhase * 0.5) * bobAmpX;
    const breathAmp = this.exhausted ? 0.024 : 0.008;
    const breathRate = this.exhausted ? 4.4 : 1.65;
    const idleBreath = Math.sin(elapsed * breathRate) * breathAmp;

    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    this.camera.position.set(
      this.position.x + rightX * bobX,
      this.floorY + this.currentEyeHeight + bobY + idleBreath,
      this.position.z + rightZ * bobX
    );

    // Subtle low-sanity FOV breathing distortion
    const targetFov = 68 + (this.survival ? this.survival.fovOffset : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.04) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, dt * 6);
      this.camera.updateProjectionMatrix();
    }

    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.pitch, this.yaw, this.roll);
  }

  _updateFlashlightRig(dt, elapsed) {
    // Spring-damped flashlight lag using pre-allocated scratch vectors (zero per-frame GC)
    this._flashQuat.slerp(this.camera.quaternion, 1 - Math.exp(-14 * dt));

    this._tmpHandOffset.set(0.18, -0.14, -0.22).applyQuaternion(this._flashQuat);
    this._tmpFlashOrigin.copy(this.camera.position).add(this._tmpHandOffset);
    this._tmpForward.set(0, 0, -1).applyQuaternion(this._flashQuat);

    this.flashlight.position.copy(this._tmpFlashOrigin);
    this.flashlightTarget.position.copy(this._tmpFlashOrigin).addScaledVector(this._tmpForward, 6.0);
    this.flashBounce.position.copy(this.camera.position).addScaledVector(this._tmpForward, 0.45);

    // Subtle hand sway on held mesh
    if (this.flashHandGroup.visible) {
      const swayX = Math.cos(this.bobPhase * 0.5) * 0.008;
      const swayY = Math.sin(this.bobPhase) * 0.008 + Math.sin(elapsed * 1.65) * 0.003;
      this.flashHandGroup.position.set(0.23 + swayX, -0.21 + swayY, -0.34);
    }

    if (this.hasFlashlight && this.flashlightOn) {
      let power = this.survival ? this.survival.getBatteryLightFactor(elapsed) : 1.0;
      if (this.flashlightFlicker > 0.05) {
        const dropChance = this.flashlightFlicker * 0.52;
        if (Math.random() < dropChance) {
          power *= 0.06 + Math.random() * 0.25;
        } else {
          power *= 0.72 + Math.random() * 0.28;
        }
      }
      this.flashlight.intensity = 22.0 * power;
      this.flashBounce.intensity = 0.95 * power;
      this._flashLensMat.emissiveIntensity = 2.2 * power;
      if (this._flashConeMat) this._flashConeMat.opacity = 0.028 * power;
    } else {
      this.flashlight.intensity = 0;
      this.flashBounce.intensity = 0;
      this._flashLensMat.emissiveIntensity = 0;
      if (this._flashConeMat) this._flashConeMat.opacity = 0;
    }
  }

  _updateInteractionRaycast() {
    if (this.activeHideSpot) {
      this.hoveredInteractable = null;
      return;
    }
    this.raycaster.setFromCamera(this._rayCenter, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactableMeshes, false);
    let best = null;
    for (const hit of hits) {
      const obj = hit.object.userData.interactable;
      if (!obj || !obj.enabled || !obj.mesh.visible) continue;
      if (hit.distance <= (obj.range || 2.65)) {
        best = obj;
        break;
      }
    }
    this.hoveredInteractable = best;
  }

  _updateHidingState() {
    if (this.activeHideSpot) {
      this.isHidden = true;
      return;
    }
    this.isHidden = false;
    for (const z of this.hidingZones) {
      if (
        this.position.x >= z.minX && this.position.x <= z.maxX &&
        this.position.z >= z.minZ && this.position.z <= z.maxZ
      ) {
        if (!z.checkClosed || z.checkClosed()) {
          this.isHidden = true;
          break;
        }
      }
    }
  }
}

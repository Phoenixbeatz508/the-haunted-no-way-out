import * as THREE from '../../vendor/three/three.module.min.js';

/**
 * Intelligent Paranormal Entity AI supporting multiple distinct horror archetypes:
 * 1. "The Hollow Matron" (Upper Floor, Y = 0) — Veiled pale Victorian spectre
 * 2. "The Cellar Wraith" (Lower Floor & Cellar, Y = -3.6) — Shadow stalker vulnerable to direct flashlight beam
 *
 * Features:
 * - Real 2D wall/door-occluded Vision Cone (cannot see through walls or closed doors)
 * - Dynamic Awareness Meter (0..100%) scaling with flashlight, posture, distance, and sanity
 * - Acoustic Hearing System responding to footsteps, sprinting, crowbar breaks, and gasps
 * - Breath-Hold Hiding Stealth checks (passing right outside lockers/wardrobes)
 * - 6-state FSM: DORMANT | MANIFEST | PATROL | SUSPICIOUS | INVESTIGATE | CHASE | STUNNED | CATCH
 */
export class ParanormalEntityAI {
  constructor(scene, player, audio, lighting, renderer, config = {}) {
    this.scene = scene;
    this.player = player;
    this.audio = audio;
    this.lighting = lighting;
    this.renderer = renderer;

    this.name = config.name || 'The Hollow Matron';
    this.archetype = config.archetype || 'matron'; // 'matron' | 'wraith'
    this.floorY = config.floorY ?? 0;
    this.bounds = config.bounds || { minX: -1.5, maxX: 1.5, minZ: -21.2, maxZ: -3.8 };
    this.waypoints = config.waypoints || [
      new THREE.Vector3(0.0, this.floorY, -19.8),
      new THREE.Vector3(0.1, this.floorY, -13.5),
      new THREE.Vector3(-0.2, this.floorY, -6.2),
      new THREE.Vector3(0.2, this.floorY, -11.2),
      new THREE.Vector3(0.0, this.floorY, -17.5),
    ];
    this.patrolSpeed = config.patrolSpeed || 1.42;
    this.investigateSpeed = config.investigateSpeed || 2.05;
    this.chaseSpeed = config.chaseSpeed || 2.85;
    this.speedMult = 1.0;
    this.awarenessMult = 1.0;
    this._tmpCamFwd = new THREE.Vector3();
    this._tmpToWraith = new THREE.Vector3();

    this.state = 'DORMANT';
    this.stateTimer = 0;
    this.awareness = 0; // 0..100 detection level
    this.stunTimer = 0;
    this.flashExposure = 0; // builds up on Cellar Wraith when flashed directly
    this.position = this.waypoints[0].clone();
    this.yaw = 0;

    this.waypointIdx = 0;
    this.investigatePos = null;
    this.alertMemory = 0;
    this.witnessedHide = false;
    this.onPlayerCaught = null;
    this._apparitionTimer = 0;
    this._detectedSfxCooldown = 0;
    this._wasHiddenPrev = false;

    this._buildEntityMesh();
  }

  _buildEntityMesh() {
    this.root = new THREE.Group();
    this.root.visible = false;
    this.scene.add(this.root);

    const isWraith = this.archetype === 'wraith';

    const shroudMat = new THREE.MeshStandardMaterial({
      color: isWraith ? '#070609' : '#0e1014',
      roughness: 0.94,
      metalness: 0.04,
      transparent: true,
      opacity: isWraith ? 0.88 : 0.94,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: isWraith ? '#2e292b' : '#9aa4ad',
      roughness: 0.72,
      metalness: 0.05,
      emissive: isWraith ? '#290c0c' : '#1e2733',
      emissiveIntensity: 0.4,
    });
    const socketMat = new THREE.MeshBasicMaterial({ color: '#030406' });
    const eyeGlowMat = new THREE.MeshBasicMaterial({
      color: isWraith ? '#ff5938' : '#e3f4ff',
    });

    // Draped spectral body
    const gownH = isWraith ? 1.38 : 1.52;
    const lowerGown = new THREE.Mesh(new THREE.ConeGeometry(isWraith ? 0.42 : 0.48, gownH, 12, 1, true), shroudMat);
    lowerGown.position.y = gownH * 0.56;
    lowerGown.material.side = THREE.DoubleSide;
    this.root.add(lowerGown);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.24, 0.62, 10), shroudMat);
    torso.position.y = isWraith ? 1.46 : 1.62;
    if (isWraith) torso.rotation.x = 0.22; // eerie hunched stalker posture!
    this.root.add(torso);

    const shawl = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.52, 10, 1, true), shroudMat);
    shawl.position.y = isWraith ? 1.58 : 1.72;
    this.root.add(shawl);

    // Articulated Head Pivot
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, isWraith ? 1.84 : 2.04, isWraith ? 0.14 : 0.03);
    this.root.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 14), skinMat);
    head.scale.set(0.84, 1.18, 0.92);
    this.headGroup.add(head);

    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.156, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), shroudMat);
    hair.position.set(0, 0.02, -0.02);
    this.headGroup.add(hair);

    for (const ex of [-0.048, 0.048]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), socketMat);
      socket.position.set(ex, 0.015, 0.118);
      socket.scale.set(1.1, 0.8, 0.5);
      this.headGroup.add(socket);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), eyeGlowMat);
      pupil.position.set(ex, 0.015, 0.133);
      this.headGroup.add(pupil);
    }

    this.mouthMesh = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), socketMat);
    this.mouthMesh.position.set(0, -0.068, 0.115);
    this.mouthMesh.scale.set(0.85, 1.35, 0.5);
    this.headGroup.add(this.mouthMesh);

    // Elongated gaunt floating arms
    const armLen = isWraith ? 0.92 : 0.78;
    const armGeo = new THREE.CylinderGeometry(0.030, 0.020, armLen, 8);
    armGeo.translate(0, -armLen * 0.46, 0);

    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.24, isWraith ? 1.66 : 1.82, isWraith ? 0.08 : 0);
    const lMesh = new THREE.Mesh(armGeo, shroudMat);
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), skinMat);
    lHand.position.y = -armLen * 0.96;
    this.leftArm.add(lMesh, lHand);
    this.root.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.24, isWraith ? 1.66 : 1.82, isWraith ? 0.08 : 0);
    const rMesh = new THREE.Mesh(armGeo, shroudMat);
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), skinMat);
    rHand.position.y = -armLen * 0.96;
    this.rightArm.add(rMesh, rHand);
    this.root.add(this.rightArm);

    // Spectral aura light
    this.auraLight = new THREE.PointLight(isWraith ? '#a83628' : '#6b8fb8', 2.4, 6.2, 1.7);
    this.auraLight.position.set(0, 1.6, 0.25);
    this.root.add(this.auraLight);

    // Swirling shadow wisps
    const pCount = 48;
    const pos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.18 + Math.random() * 0.48;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.2 + Math.random() * 2.0;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pMat = new THREE.PointsMaterial({
      color: isWraith ? '#8f3f35' : '#6e84a3',
      size: 0.055,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    this.auraParticles = new THREE.Points(pGeo, pMat);
    this.root.add(this.auraParticles);
  }

  showBriefApparition(worldPos, lookAtPos, duration = 1.35) {
    this.state = 'BRIEF_APPARITION';
    this._apparitionTimer = duration;
    this.position.copy(worldPos);
    this.root.position.copy(worldPos);
    this.root.visible = true;
    const dx = lookAtPos.x - worldPos.x;
    const dz = lookAtPos.z - worldPos.z;
    this.yaw = Math.atan2(dx, dz);
    this.root.rotation.y = this.yaw;
  }

  manifest(spawnPos = null) {
    this.state = 'MANIFEST';
    this.stateTimer = 2.8;
    this.awareness = 0;
    this.position.copy(spawnPos || this.waypoints[0]);
    this.root.position.copy(this.position);
    this.root.visible = true;
    this.yaw = 0;
    this.root.rotation.y = this.yaw;
    this.audio.playStinger(0.82);
    this.lighting.triggerLightning(0.9);
    this.renderer.triggerGlitch(0.6);
  }

  resetToPatrol(spawnPos = null) {
    this.state = 'PATROL';
    this.awareness = 0;
    this.stunTimer = 0;
    this.flashExposure = 0;
    this.witnessedHide = false;
    this.position.copy(spawnPos || this.waypoints[0]);
    this.root.position.copy(this.position);
    this.root.visible = true;
    this.waypointIdx = 0;
    this.alertMemory = 0;
    this.investigatePos = null;
  }

  setDormant() {
    this.state = 'DORMANT';
    this.awareness = 0;
    this.root.visible = false;
  }

  /**
   * Called whenever the player makes a loud sound (sprint, crowbar, door, exhausted gasp).
   */
  onNoiseHeard(soundPos, radius) {
    if (this.state === 'DORMANT' || this.state === 'BRIEF_APPARITION' || this.state === 'CATCH' || this.state === 'STUNNED') {
      return;
    }
    if (Math.abs(soundPos.y - this.floorY) > 1.8) return;
    if (this.floorY === 0 && soundPos.z > -3.1) return; // stay out of starting bedroom

    const sanityPenalty = this.player.survival && this.player.survival.sanity < 30 ? 1.22 : 1.0;
    const dist = Math.hypot(soundPos.x - this.position.x, soundPos.z - this.position.z);
    if (dist <= radius * sanityPenalty) {
      const gain = dist < 5.0 ? 52 : 34;
      this.awareness = Math.min(100, this.awareness + gain);
      this.investigatePos = soundPos.clone();
      this.alertMemory = Math.max(this.alertMemory, 4.8);
      if (this.state === 'PATROL' || this.state === 'SUSPICIOUS') {
        this.state = 'INVESTIGATE';
        this.stateTimer = 3.2;
        if (this._detectedSfxCooldown <= 0) {
          this._detectedSfxCooldown = 3.5;
          this.audio.playEntityDetected(0.65);
        }
      }
    }
  }

  update(dt, elapsed) {
    this._detectedSfxCooldown = Math.max(0, this._detectedSfxCooldown - dt);
    if (this.state === 'DORMANT') return { dist: 999, awareness: 0, state: 'CALM' };

    // Brief apparition animation
    if (this.state === 'BRIEF_APPARITION') {
      this._apparitionTimer -= dt;
      this.root.position.y = this.position.y + Math.sin(elapsed * 4) * 0.05;
      this.headGroup.rotation.z = Math.sin(elapsed * 22) * 0.14;
      if (this._apparitionTimer <= 0) this.setDormant();
      return { dist: 999, awareness: 0, state: 'CALM' };
    }

    // Hover, head twitch, arm reach, and aura particles
    const hoverY = Math.sin(elapsed * 2.5) * 0.08;
    this.root.position.set(this.position.x, this.position.y + hoverY, this.position.z);

    const twitch = Math.random() < (this.state === 'CHASE' ? 0.22 : 0.05)
      ? (Math.random() - 0.5) * 0.54
      : Math.sin(elapsed * 1.9) * 0.08;
    this.headGroup.rotation.z = THREE.MathUtils.lerp(this.headGroup.rotation.z, twitch, 0.25);

    const reach = this.state === 'STUNNED'
      ? -1.65
      : this.state === 'CHASE' || this.state === 'CATCH'
      ? -1.22
      : -0.36;
    this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, reach + Math.sin(elapsed * 3.2) * 0.12, dt * 5);
    this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, reach - Math.sin(elapsed * 3.2) * 0.12, dt * 5);
    this.auraParticles.rotation.y += dt * (this.state === 'STUNNED' ? 4.5 : 0.9);

    if (this.state === 'CATCH') {
      this.mouthMesh.scale.set(1.2, 2.25, 0.6);
      return { dist: 0.7, awareness: 100, state: 'CHASE' };
    }

    const pPos = this.player.position;
    const dist = Math.hypot(pPos.x - this.position.x, pPos.z - this.position.z);
    const sameLevel = Math.abs(pPos.y - this.floorY) < 1.85;
    const inAllowedArea = this.floorY === 0 ? pPos.z < -3.1 : pPos.y < -1.8;

    // Stunned recoil state (when player blinds Cellar Wraith with direct flashlight beam!)
    if (this.state === 'STUNNED') {
      this.stunTimer -= dt;
      this.root.rotation.y += dt * 4.5;
      this.auraLight.intensity = 4.5 * Math.abs(Math.sin(elapsed * 18));
      if (this.stunTimer <= 0) {
        this.auraLight.intensity = 2.4;
        this.state = 'PATROL';
        this.awareness = 25;
      }
      return { dist: sameLevel ? dist : 999, awareness: this.awareness, state: 'SUSPICIOUS' };
    }

    if (this.state === 'MANIFEST') {
      this.stateTimer -= dt;
      this._facePoint(pPos.x, pPos.z, dt * 3);
      if (this.stateTimer <= 0) {
        this.state = 'PATROL';
        this.waypointIdx = 1 % this.waypoints.length;
      }
      return { dist: sameLevel ? dist : 999, awareness: 25, state: 'SUSPICIOUS' };
    }

    // ---- WALL-OCCLUDED VISION CONE + FLASHLIGHT COUNTERPLAY ----
    let hasLOS = false;
    let inVisionCone = false;
    if (sameLevel && inAllowedArea && dist < 14.5) {
      hasLOS = this.player.hasLineOfSight(this.position.x, this.position.z, pPos.x, pPos.z, this.floorY);
      if (hasLOS) {
        const toPlayerAngle = Math.atan2(pPos.x - this.position.x, pPos.z - this.position.z);
        let angDiff = toPlayerAngle - this.yaw;
        while (angDiff > Math.PI) angDiff -= Math.PI * 2;
        while (angDiff < -Math.PI) angDiff += Math.PI * 2;
        // Wide peripheral sense at very close range (< 2.5m), ±68 deg cone further out
        inVisionCone = Math.abs(angDiff) < 1.18 || dist < 2.6;
      }
    }

    // Track whether the ghost directly watched the player duck into a hiding spot!
    if (this.player.isHidden && !this._wasHiddenPrev) {
      this.witnessedHide = hasLOS && dist < 4.5;
    } else if (!this.player.isHidden) {
      this.witnessedHide = false;
    }
    this._wasHiddenPrev = this.player.isHidden;

    // CELLAR WRAITH SPECIAL COUNTERPLAY: Direct flashlight beam into eyes flinches/stuns it!
    if (
      this.archetype === 'wraith' &&
      hasLOS &&
      dist < 7.5 &&
      this.player.flashlightOn &&
      this.player.survival &&
      this.player.survival.battery > 8
    ) {
      this._tmpCamFwd.set(0, 0, -1).applyQuaternion(this.player.camera.quaternion);
      this._tmpToWraith.set(
        this.position.x - this.player.camera.position.x,
        (this.position.y + 1.65) - this.player.camera.position.y,
        this.position.z - this.player.camera.position.z
      ).normalize();
      if (this._tmpCamFwd.dot(this._tmpToWraith) > 0.91) {
        this.flashExposure += dt;
        if (this.flashExposure >= 0.65) {
          this.flashExposure = 0;
          this.state = 'STUNNED';
          this.stunTimer = 3.4;
          this.audio.playWraithFlinch(this.position);
          this.renderer.triggerGlitch(0.45);
          if (this.player.onHint) {
            this.player.onHint('The Cellar Wraith recoils from your flashlight beam! Move quickly!');
          }
          return { dist, awareness: 30, state: 'SUSPICIOUS' };
        }
      } else {
        this.flashExposure = Math.max(0, this.flashExposure - dt * 0.8);
      }
    }

    // ---- MULTI-SENSORY AWARENESS BUILDUP & DECAY ----
    const survival = this.player.survival;
    const lowSanityBoost = survival && survival.sanity < 30 ? 1.25 : 1.0;

    if (sameLevel && inAllowedArea) {
      if (this.player.isHidden) {
        if (this.witnessedHide) {
          this.awareness = Math.min(100, this.awareness + dt * 65);
        } else if (dist < 3.6 && (!survival || !survival.isHoldingBreath)) {
          // Passing right outside hiding spot! Must hold [SPACE] breath to stay undetected!
          this.awareness = Math.min(100, this.awareness + dt * 26 * lowSanityBoost);
        } else {
          // Holding breath or ghost is far -> awareness drops rapidly!
          this.awareness = Math.max(0, this.awareness - dt * 28);
        }
      } else if (hasLOS && inVisionCone) {
        const visionRange = this.player.flashlightOn
          ? 13.0
          : this.player.isCrouching
          ? 2.8
          : 6.6;

        if (dist < visionRange) {
          const distFactor = 1.25 - (dist / visionRange) * 0.75;
          const lightBoost = this.player.flashlightOn ? 1.55 : this.player.isCrouching ? 0.55 : 1.0;
          const rate = 56 * distFactor * lightBoost * lowSanityBoost * this.awarenessMult;
          this.awareness = Math.min(100, this.awareness + dt * rate);
          this.investigatePos = pPos.clone();

          if (this.awareness > 32 && this.state === 'PATROL') {
            this.state = 'SUSPICIOUS';
            this.stateTimer = 1.6;
            if (this._detectedSfxCooldown <= 0) {
              this._detectedSfxCooldown = 3.2;
              this.audio.playEntityDetected(0.7);
            }
          }
        } else {
          this.awareness = Math.max(0, this.awareness - dt * 14);
        }
      } else {
        this.awareness = Math.max(0, this.awareness - dt * 16);
      }
    } else {
      this.awareness = Math.max(0, this.awareness - dt * 22);
    }

    // Trigger full CHASE at 100% awareness!
    if (this.awareness >= 99 && this.state !== 'CHASE') {
      this.state = 'CHASE';
      this.alertMemory = 4.5;
      this.investigatePos = pPos.clone();
      this.audio.playStinger(0.85);
      this.renderer.triggerGlitch(0.55);
      if (survival) survival.applySanityShock(8);
    }

    // ---- STATE EXECUTION ----
    if (this.state === 'CHASE') {
      this.alertMemory -= dt;
      if (hasLOS && !this.player.isHidden) {
        this.investigatePos = pPos.clone();
        this.alertMemory = 4.2;
      }

      const tx = this._clampX(this.investigatePos.x);
      const tz = this._clampZ(this.investigatePos.z);
      this._moveToward(tx, tz, this.chaseSpeed * this.speedMult, dt);

      // Catch check!
      const canCatch = (!this.player.isHidden || this.witnessedHide) && sameLevel && dist < 1.28;
      if (canCatch) {
        this._triggerJumpScare();
        return { dist, awareness: 100, state: 'CHASE' };
      }

      if (this.alertMemory <= 0 || !sameLevel || (this.player.isHidden && !this.witnessedHide)) {
        this.state = 'INVESTIGATE';
        this.stateTimer = 3.0;
        this.awareness = 65;
      }
    } else if (this.state === 'SUSPICIOUS') {
      this._facePoint(pPos.x, pPos.z, dt * 4);
      this.stateTimer -= dt;
      if (this.awareness < 18) {
        this.state = 'PATROL';
      } else if (this.stateTimer <= 0 && this.investigatePos) {
        this.state = 'INVESTIGATE';
        this.stateTimer = 3.2;
      }
    } else if (this.state === 'INVESTIGATE') {
      if (!this.investigatePos) {
        this.state = 'PATROL';
      } else {
        const tx = this._clampX(this.investigatePos.x);
        const tz = this._clampZ(this.investigatePos.z);
        const arrived = this._moveToward(tx, tz, this.investigateSpeed * this.speedMult, dt);
        if (arrived) {
          this.stateTimer -= dt;
          // Sweep gaze suspiciously left & right looking for player
          this.yaw += Math.sin(elapsed * 2.6) * dt * 1.6;
          this.root.rotation.y = this.yaw;
          if (this.stateTimer <= 0) {
            this.state = 'PATROL';
            this.awareness = Math.min(this.awareness, 20);
          }
        }
      }
    } else if (this.state === 'PATROL') {
      const wp = this.waypoints[this.waypointIdx];
      const arrived = this._moveToward(wp.x, wp.z, this.patrolSpeed * this.speedMult, dt);
      if (arrived) {
        this.stateTimer += dt;
        // Brief pause & eerie head scan at each waypoint
        this.yaw += Math.sin(elapsed * 1.4) * dt * 0.8;
        this.root.rotation.y = this.yaw;
        if (this.stateTimer > 1.9) {
          this.stateTimer = 0;
          this.waypointIdx = (this.waypointIdx + 1) % this.waypoints.length;
          if (Math.random() < 0.42 && sameLevel && dist < 14) {
            this.audio.playWhisper(this.position);
          }
        }
      }
    }

    return {
      dist: sameLevel ? dist : 999,
      awareness: sameLevel ? this.awareness : 0,
      state: sameLevel ? this.state : 'CALM',
    };
  }

  _clampX(x) {
    return Math.max(this.bounds.minX, Math.min(this.bounds.maxX, x));
  }

  _clampZ(z) {
    return Math.max(this.bounds.minZ, Math.min(this.bounds.maxZ, z));
  }

  _facePoint(tx, tz, rate) {
    const desired = Math.atan2(tx - this.position.x, tz - this.position.z);
    let diff = desired - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, rate);
    this.root.rotation.y = this.yaw;
  }

  _moveToward(tx, tz, speed, dt) {
    const dx = tx - this.position.x;
    const dz = tz - this.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.28) return true;
    this._facePoint(tx, tz, dt * 6);
    const step = Math.min(d, speed * dt);
    this.position.x += (dx / d) * step;
    this.position.z += (dz / d) * step;
    return false;
  }

  _triggerJumpScare() {
    this.state = 'CATCH';
    if (this.player.activeHideSpot) {
      this.player.exitHidingSpot();
    }
    this.audio.playJumpScare();
    this.renderer.triggerScreenShake(1.65);
    this.renderer.triggerGlitch(1.0);

    const camPos = this.player.camera.position.clone();
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.player.camera.quaternion);
    fwd.y = 0;
    fwd.normalize();

    const scarePos = camPos.clone().addScaledVector(fwd, 0.72);
    const headHeight = this.archetype === 'wraith' ? 1.80 : 1.98;
    scarePos.y = this.player.floorY + (this.player.currentEyeHeight - headHeight);
    this.position.copy(scarePos);
    this.root.position.copy(scarePos);
    this._facePoint(camPos.x, camPos.z, 100);

    const faceTarget = new THREE.Vector3(scarePos.x, scarePos.y + headHeight + 0.04, scarePos.z);
    this.player.lookOverrideTarget = faceTarget;
    this.player.enabled = false;

    setTimeout(() => {
      if (this.onPlayerCaught) this.onPlayerCaught(this.name);
    }, 1050);
  }
}

/**
 * Coordinates all active paranormal entities across floors and aggregates
 * proximity horror, detection meter, and acoustic noise dispatch.
 */
export class GhostManager {
  constructor(scene, player, audio, lighting, renderer, survival) {
    this.player = player;
    this.audio = audio;
    this.lighting = lighting;
    this.renderer = renderer;
    this.survival = survival;

    // Entity 1: The Hollow Matron (Upper Floor — Upper Gallery & wing thresholds)
    this.matron = new ParanormalEntityAI(scene, player, audio, lighting, renderer, {
      name: 'The Hollow Matron',
      archetype: 'matron',
      floorY: 0,
      bounds: { minX: -1.5, maxX: 1.5, minZ: -21.2, maxZ: -3.8 },
      waypoints: [
        new THREE.Vector3(0.0, 0, -20.2),
        new THREE.Vector3(-0.6, 0, -17.6),
        new THREE.Vector3(0.2, 0, -11.0),
        new THREE.Vector3(-0.3, 0, -5.8),
        new THREE.Vector3(0.4, 0, -13.8),
      ],
      patrolSpeed: 1.44,
      investigateSpeed: 2.08,
      chaseSpeed: 2.82,
    });

    // Entity 2: The Cellar Wraith (Ground Floor & Cellar Tunnels — Y = -3.6)
    this.wraith = new ParanormalEntityAI(scene, player, audio, lighting, renderer, {
      name: 'The Cellar Wraith',
      archetype: 'wraith',
      floorY: -3.6,
      bounds: { minX: 6.4, maxX: 11.8, minZ: -24.8, maxZ: -8.2 },
      waypoints: [
        new THREE.Vector3(7.2, -3.6, -18.0),
        new THREE.Vector3(6.6, -3.6, -23.6),
        new THREE.Vector3(11.0, -3.6, -23.6),
        new THREE.Vector3(11.0, -3.6, -18.2),
        new THREE.Vector3(8.6, -3.6, -11.4),
      ],
      patrolSpeed: 1.52,
      investigateSpeed: 2.15,
      chaseSpeed: 2.95,
    });

    this.entities = [this.matron, this.wraith];
    this.onPlayerCaught = null;

    for (const e of this.entities) {
      e.onPlayerCaught = (killerName) => {
        if (this.onPlayerCaught) this.onPlayerCaught(killerName);
      };
    }

    // Wire player noise emissions directly into all ghost hearing detectors!
    this.player.onEmitNoise = (worldPos, radius) => this.broadcastNoise(worldPos, radius);
  }

  broadcastNoise(worldPos, radius) {
    for (const e of this.entities) {
      e.onNoiseHeard(worldPos, radius);
    }
  }

  applyDifficulty(preset) {
    for (const e of this.entities) {
      e.speedMult = preset.ghostSpeedMult ?? 1.0;
      e.awarenessMult = preset.awarenessMult ?? 1.0;
    }
  }

  setAllDormant() {
    for (const e of this.entities) e.setDormant();
    this.audio.setFearIntensity(0);
    this.lighting.setParanormalSurge(0);
    this.player.flashlightFlicker = 0;
    this.renderer.fearLevel = 0;
    if (this.survival) {
      this.survival.maxAwareness = 0;
      this.survival.threatState = 'CALM';
      this.survival.closestEntityDist = 999;
    }
  }

  isAnyCatching() {
    return this.entities.some((e) => e.state === 'CATCH');
  }

  update(dt, elapsed) {
    let minDist = 999;
    let maxAwareness = 0;
    let worstState = 'CALM';
    const rank = { CALM: 0, PATROL: 0, SUSPICIOUS: 1, INVESTIGATE: 2, CHASE: 3 };

    for (const e of this.entities) {
      const res = e.update(dt, elapsed);
      if (res.dist < minDist) minDist = res.dist;
      if (res.awareness > maxAwareness) maxAwareness = res.awareness;
      if ((rank[res.state] || 0) > (rank[worstState] || 0)) {
        worstState = res.state;
      }
    }

    // Drive unified heartbeat, flashlight flicker, wall sconce surge, and fear vignette!
    const proximity = minDist < 13.5 ? Math.max(0, Math.min(1, 1 - (minDist - 1.8) / 11.7)) : 0;
    const chaseBoost = worstState === 'CHASE' ? 0.35 : worstState === 'INVESTIGATE' ? 0.14 : 0;
    const terror = Math.min(1, proximity + chaseBoost);

    this.audio.setFearIntensity(terror);
    this.lighting.setParanormalSurge(terror * 0.85);
    this.player.flashlightFlicker = terror * 0.92;
    this.renderer.fearLevel = terror * 0.85;

    if (this.survival) {
      this.survival.closestEntityDist = minDist;
      this.survival.maxAwareness = maxAwareness;
      this.survival.threatState = worstState;
    }
  }
}

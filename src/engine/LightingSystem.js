import * as THREE from '../../vendor/three/three.module.min.js';

/**
 * Reactive Atmospheric Lighting System for Blackwood Manor:
 * - Stormy moonlight & periodic lightning flashes synced with thunder + storm power sag
 * - Dim antique sconces, ceiling pendants, chandeliers, oil lamps, and interactive room switches
 * - Localized per-light reactions to:
 *   1. Paranormal entity proximity (trailing flicker, eerie color shift, brief snuff-out as ghost passes!)
 *   2. Acoustic & physical triggers (sprinting, slamming doors, crowbar wood breaks, knocks, thunder)
 *   3. Paranormal events & Cold Spots (icy frost dimming, violent surges, phantom light-switch flips)
 *   4. Low-Sanity psychological dimming & rolling electrical blackouts
 */
export class LightingSystem {
  constructor(scene, audio) {
    this.scene = scene;
    this.audio = audio;

    this.flickerLights = [];
    this.roomSwitches = new Map(); // roomId -> { enabled, entries[], toggleMesh }
    this.localDisturbances = []; // { pos: Vector3, radius, strength, age, duration, tintColor? }

    this.blackoutTimer = 0;
    this.paranormalSurge = 0;
    this.stormSagTimer = 0;
    this.coldSpotPos = null;
    this.coldSpotRadius = 0;

    this._tmpLightPos = new THREE.Vector3();
    this._tmpColor = new THREE.Color();
    this._ghostColdTint = new THREE.Color('#86add6');
    this._wraithCrimsonTint = new THREE.Color('#d9573b');
    this._frostTint = new THREE.Color('#7db8e6');
    this._buzzCooldown = 0;

    // Rolling corridor blackout sequence state
    this.rollingBlackout = null;
    this.lightningTimer = 9 + Math.random() * 10;
    this.lightningFlash = 0;

    this._createStormMoonlight();
  }

  _createStormMoonlight() {
    this.moonSpot = new THREE.SpotLight('#5a7db8', 4.6, 14, Math.PI * 0.34, 0.72, 1.4);
    this.moonSpot.position.set(-4.3, 2.75, 0.1);
    this.moonSpot.target.position.set(1.2, 0.0, 0.1);
    this.moonSpot.castShadow = true;
    this.moonSpot.shadow.mapSize.set(1024, 1024);
    this.moonSpot.shadow.bias = -0.0005;
    this.moonSpot.shadow.radius = 2.5;
    this.scene.add(this.moonSpot);
    this.scene.add(this.moonSpot.target);

    const beamGeo = new THREE.ConeGeometry(1.65, 5.2, 24, 1, true);
    beamGeo.translate(0, -2.6, 0);
    beamGeo.rotateZ(Math.PI * 0.36);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#7da5e6',
      transparent: true,
      opacity: 0.042,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.moonBeam = new THREE.Mesh(beamGeo, beamMat);
    this.moonBeam.position.set(-3.45, 2.55, 0.1);
    this.scene.add(this.moonBeam);

    this.lightningLight = new THREE.PointLight('#b4d2ff', 0, 22, 1.4);
    this.lightningLight.position.set(-3.1, 2.3, 0.1);
    this.scene.add(this.lightningLight);
  }

  registerFlickerLight(light, baseIntensity, {
    flickerSpeed = 6.5,
    flickerDepth = 0.22,
    bulbMesh = null,
    enabled = true,
    roomId = 'mansion',
    kind = 'electric', // 'electric' | 'flame' | 'arcane'
  } = {}) {
    const entry = {
      light,
      baseIntensity,
      baseColor: light.color ? light.color.clone() : new THREE.Color('#ff9d4a'),
      flickerSpeed,
      flickerDepth,
      bulbMesh,
      enabled,
      roomId,
      kind,
      phase: Math.random() * 100,
      snuffTimer: 0, // brief complete blackout when ghost glides right past!
    };
    this.flickerLights.push(entry);
    return entry;
  }

  /**
   * Registers an interactive wall switch controlling a room's dim electrical lamps.
   */
  registerRoomSwitch(roomId, entries, toggleMesh = null) {
    this.roomSwitches.set(roomId, {
      enabled: true,
      entries,
      toggleMesh,
    });
  }

  toggleRoomLights(roomId, forcedState = null, worldPos = null) {
    const sw = this.roomSwitches.get(roomId);
    if (!sw) return false;
    sw.enabled = forcedState !== null ? Boolean(forcedState) : !sw.enabled;
    for (const e of sw.entries) {
      e.enabled = sw.enabled;
    }
    if (sw.toggleMesh) {
      sw.toggleMesh.rotation.x = sw.enabled ? -0.35 : 0.35;
    }
    if (this.audio) {
      this.audio.playClick(sw.enabled ? 1450 : 980, 0.24);
    }
    if (worldPos) {
      this.triggerLocalDisturbance(worldPos, 5.5, 0.35, 0.65);
    }
    return sw.enabled;
  }

  /**
   * Triggers a localized flicker/shimmer ripple on lights near ANY sound, impact,
   * door slam, crowbar strike, whisper, or paranormal manifestation.
   */
  triggerLocalDisturbance(worldPos, radius = 8.0, strength = 0.75, duration = 2.0, tintHex = null) {
    if (!worldPos) return;
    this.localDisturbances.push({
      pos: worldPos.clone(),
      radius,
      strength: Math.max(0.1, Math.min(1.5, strength)),
      age: 0,
      duration,
      tint: tintHex ? new THREE.Color(tintHex) : null,
    });
    if (this.localDisturbances.length > 14) {
      this.localDisturbances.shift();
    }
  }

  setColdSpot(worldPos, radius = 8.5) {
    this.coldSpotPos = worldPos ? worldPos.clone() : null;
    this.coldSpotRadius = radius;
  }

  triggerLightning(forceIntensity = 1.0) {
    this.lightningFlash = forceIntensity;
    // Thunderstorms subtly sag the manor's antique wiring!
    this.stormSagTimer = Math.max(this.stormSagTimer, 0.65 + forceIntensity * 0.55);
    if (this.audio) {
      setTimeout(() => this.audio.playThunder(0.55 + forceIntensity * 0.35), 240 + Math.random() * 420);
    }
  }

  triggerBlackout(seconds = 3.2) {
    this.blackoutTimer = Math.max(this.blackoutTimer, seconds);
  }

  triggerRollingBlackout(duration = 4.6) {
    this.rollingBlackout = { elapsed: 0, duration };
    if (this.audio) this.audio.playElectricArc();
  }

  setParanormalSurge(amount) {
    this.paranormalSurge = Math.max(0, Math.min(1, amount));
  }

  /**
   * Updates all storm & reactive interior manor lights.
   * @param {number} dt
   * @param {number} elapsed
   * @param {THREE.Vector3|null} playerPos
   * @param {Array<{position:THREE.Vector3, state:string, archetype:string}>} entities
   * @param {number} sanity (0..100)
   */
  update(dt, elapsed, playerPos = null, entities = [], sanity = 100) {
    this._buzzCooldown = Math.max(0, this._buzzCooldown - dt);

    // Dynamic shadow culling: bedroom window shadows only while near bedroom
    if (playerPos) {
      const nearBedroom = playerPos.z > -5.4 && playerPos.y > -1.5;
      this.moonSpot.castShadow = nearBedroom;
      this.moonSpot.visible = playerPos.z > -11.0 && playerPos.y > -2.0;
    }

    // 1. Storm lightning & power sag cadence
    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = 16 + Math.random() * 22;
      this.triggerLightning(0.75 + Math.random() * 0.35);
    }

    if (this.stormSagTimer > 0) {
      this.stormSagTimer = Math.max(0, this.stormSagTimer - dt);
    }

    if (this.lightningFlash > 0.005) {
      const jitter = Math.random() > 0.35 ? 1.0 : 0.35;
      this.lightningLight.intensity = this.lightningFlash * 26 * jitter;
      this.moonSpot.intensity = 4.6 + this.lightningFlash * 22 * jitter;
      this.moonBeam.material.opacity = 0.042 + this.lightningFlash * 0.14 * jitter;
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.4);
    } else {
      this.lightningLight.intensity = 0;
      this.moonSpot.intensity = 4.4 + Math.sin(elapsed * 0.5) * 0.35;
      this.moonBeam.material.opacity = 0.04;
    }

    // 2. Age & prune localized disturbances
    for (let i = this.localDisturbances.length - 1; i >= 0; i--) {
      this.localDisturbances[i].age += dt;
      if (this.localDisturbances[i].age >= this.localDisturbances[i].duration) {
        this.localDisturbances.splice(i, 1);
      }
    }

    // 3. Global blackout & rolling wave decay
    if (this.blackoutTimer > 0) {
      this.blackoutTimer = Math.max(0, this.blackoutTimer - dt);
    }
    if (this.rollingBlackout) {
      this.rollingBlackout.elapsed += dt;
      if (this.rollingBlackout.elapsed >= this.rollingBlackout.duration) {
        this.rollingBlackout = null;
      }
    }

    const lowSanityDim = sanity < 38 ? (38 - sanity) / 38 : 0;

    // 4. Update each dim interior light fixture with localized reactions
    for (let idx = 0; idx < this.flickerLights.length; idx++) {
      const item = this.flickerLights[idx];
      if (!item.enabled) {
        item.light.intensity = 0;
        if (item.bulbMesh && item.bulbMesh.material) {
          item.bulbMesh.material.emissiveIntensity = 0.03;
        }
        continue;
      }

      item.light.getWorldPosition(this._tmpLightPos);

      if (playerPos) {
        const distSq = this._tmpLightPos.distanceToSquared(playerPos);
        const far = distSq > 460;
        item.light.visible = !far;
        if (item.light.castShadow) {
          item.light.castShadow = distSq < 42;
        }
        if (far) continue;
      }

      // Rolling wave blackout
      if (this.rollingBlackout) {
        const delay = (idx % 7) * 0.19;
        const localT = this.rollingBlackout.elapsed - delay;
        if (localT > 0 && localT < 0.20) {
          item.light.intensity = item.baseIntensity * 2.3;
          if (item.bulbMesh && item.bulbMesh.material) item.bulbMesh.material.emissiveIntensity = 2.8;
          continue;
        } else if (localT >= 0.20 && localT < this.rollingBlackout.duration - 0.8) {
          item.light.intensity = 0;
          if (item.bulbMesh && item.bulbMesh.material) item.bulbMesh.material.emissiveIntensity = 0.03;
          continue;
        }
      }

      // Global blackout
      if (this.blackoutTimer > 0) {
        const sputter = this.blackoutTimer < 0.65 && Math.random() > 0.62 ? 0.35 : 0;
        item.light.intensity = item.baseIntensity * sputter;
        if (item.bulbMesh && item.bulbMesh.material) {
          item.bulbMesh.material.emissiveIntensity = sputter * 1.4;
        }
        continue;
      }

      // ---- LOCALIZED PARANORMAL ENTITY PROXIMITY REACTION ----
      let localDisturb = 0;
      let tintWeight = 0;
      let targetTint = this._ghostColdTint;

      for (const ent of entities) {
        if (!ent || ent.state === 'DORMANT') continue;
        const dy = Math.abs(this._tmpLightPos.y - (ent.position.y + 1.5));
        if (dy > 3.6) continue;
        const d = Math.hypot(
          this._tmpLightPos.x - ent.position.x,
          this._tmpLightPos.z - ent.position.z
        );
        if (d < 8.5) {
          const prox = 1 - d / 8.5; // 0..1 as entity glides right underneath the lamp!
          const chaseMult = ent.state === 'CHASE' ? 1.45 : ent.state === 'INVESTIGATE' ? 1.2 : 1.0;
          const force = Math.min(1.3, prox * chaseMult);
          if (force > localDisturb) {
            localDisturb = force;
            tintWeight = Math.min(0.75, prox * 0.85);
            targetTint = ent.archetype === 'wraith' ? this._wraithCrimsonTint : this._ghostColdTint;
          }
          // If entity passes directly under this light (< 2.5m), chance to briefly snuff it out!
          if (d < 2.5 && item.snuffTimer <= 0 && Math.random() < dt * 2.2) {
            item.snuffTimer = 0.35 + Math.random() * 0.65;
            if (this.audio && this._buzzCooldown <= 0 && playerPos && this._tmpLightPos.distanceTo(playerPos) < 12) {
              this._buzzCooldown = 1.4;
              this.audio.playElectricArc(this._tmpLightPos);
            }
          }
        }
      }

      // ---- LOCALIZED SOUND / EVENT / IMPACT DISTURBANCES ----
      for (const distObj of this.localDisturbances) {
        const d = this._tmpLightPos.distanceTo(distObj.pos);
        if (d < distObj.radius) {
          const falloff = (1 - d / distObj.radius) * (1 - distObj.age / distObj.duration);
          const f = falloff * distObj.strength;
          if (f > localDisturb) {
            localDisturb = f;
            if (distObj.tint) {
              targetTint = distObj.tint;
              tintWeight = Math.max(tintWeight, Math.min(0.6, f));
            }
          }
        }
      }

      // ---- COLD SPOT FROST DIMMING ----
      let coldFactor = 1.0;
      if (this.coldSpotPos) {
        const cd = this._tmpLightPos.distanceTo(this.coldSpotPos);
        if (cd < this.coldSpotRadius) {
          const cProx = 1 - cd / this.coldSpotRadius;
          coldFactor = 1.0 - cProx * 0.42;
          targetTint = this._frostTint;
          tintWeight = Math.max(tintWeight, cProx * 0.65);
          localDisturb = Math.max(localDisturb, cProx * 0.35);
        }
      }

      // Brief localized snuff-out right as a ghost glides past this exact lamp
      if (item.snuffTimer > 0) {
        item.snuffTimer = Math.max(0, item.snuffTimer - dt);
        const ember = Math.random() < 0.2 ? 0.14 : 0.02;
        item.light.intensity = item.baseIntensity * ember;
        if (item.bulbMesh && item.bulbMesh.material) {
          item.bulbMesh.material.emissiveIntensity = ember * 1.6;
        }
        continue;
      }

      // Natural dim Victorian filament / candle flicker
      const speed = item.flickerSpeed * (1 + localDisturb * 2.4);
      const t = elapsed * speed + item.phase;
      const wave =
        Math.sin(t) * 0.5 +
        Math.sin(t * 2.37) * 0.3 +
        Math.sin(t * 5.13) * 0.2;

      // Combine global surge + localized disturbance + storm sag + low sanity dimming
      const combinedDisturb = Math.min(1.2, Math.max(localDisturb, this.paranormalSurge * 0.65));
      let reactiveFactor = 1.0;

      if (combinedDisturb > 0.06) {
        if (Math.random() < combinedDisturb * 0.48) {
          // Sharp electric dip or brief flare
          reactiveFactor = Math.random() < 0.22
            ? 1.25 + combinedDisturb * 0.35
            : 0.06 + Math.random() * 0.28;
        } else {
          reactiveFactor = 1.0 - combinedDisturb * 0.26;
        }
      }

      // Storm thunder electrical sag on electric lamps
      if (this.stormSagTimer > 0 && item.kind === 'electric') {
        reactiveFactor *= 0.58 + Math.random() * 0.24;
      }

      // Low-Sanity creeping darkness dim
      const sanityFactor = 1.0 - lowSanityDim * 0.28 * (0.6 + 0.4 * Math.sin(elapsed * 2.2 + item.phase));

      const intensity = Math.max(
        0.03,
        item.baseIntensity * (1 + wave * (item.flickerDepth + combinedDisturb * 0.2)) * reactiveFactor * coldFactor * sanityFactor
      );
      item.light.intensity = intensity;

      // Subtle eerie color shift when paranormal entity or cold spot touches this lamp
      if (tintWeight > 0.03) {
        this._tmpColor.copy(item.baseColor).lerp(targetTint, tintWeight);
        item.light.color.copy(this._tmpColor);
      } else {
        item.light.color.copy(item.baseColor);
      }

      if (item.bulbMesh && item.bulbMesh.material) {
        const ratio = intensity / Math.max(0.1, item.baseIntensity);
        item.bulbMesh.material.emissiveIntensity = Math.min(2.6, ratio * 1.55);
      }
    }
  }
}

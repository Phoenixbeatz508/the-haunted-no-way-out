import * as THREE from '../../vendor/three/three.module.min.js';

/**
 * Manages atmospheric lighting across Blackwood Manor:
 * - Stormy moonlight & periodic lightning flashes synced with thunder audio
 * - Flickering bedside oil lamp & mansion wall sconces
 * - Paranormal surge dimming / temporary blackout effects
 */
export class LightingSystem {
  constructor(scene, audio) {
    this.scene = scene;
    this.audio = audio;

    this.flickerLights = [];
    this.blackoutTimer = 0;
    this.paranormalSurge = 0;
    this._tmpLightPos = new THREE.Vector3();

    // Rolling corridor blackout sequence state
    this.rollingBlackout = null; // { timer, duration }
    this.lightningTimer = 9 + Math.random() * 10;
    this.lightningFlash = 0;

    this._createStormMoonlight();
  }

  _createStormMoonlight() {
    // Cool silver-blue moonlight streaming through the West arched bedroom window (x = -3.6)
    this.moonSpot = new THREE.SpotLight('#5a7db8', 5.5, 14, Math.PI * 0.34, 0.72, 1.4);
    this.moonSpot.position.set(-4.3, 2.75, 0.1);
    this.moonSpot.target.position.set(1.2, 0.0, 0.1);
    this.moonSpot.castShadow = true;
    this.moonSpot.shadow.mapSize.set(1024, 1024);
    this.moonSpot.shadow.bias = -0.0005;
    this.moonSpot.shadow.radius = 2.5;
    this.scene.add(this.moonSpot);
    this.scene.add(this.moonSpot.target);

    // Subtle volumetric moonlight shaft cone inside the bedroom
    const beamGeo = new THREE.ConeGeometry(1.65, 5.2, 24, 1, true);
    beamGeo.translate(0, -2.6, 0);
    beamGeo.rotateZ(Math.PI * 0.36);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#7da5e6',
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.moonBeam = new THREE.Mesh(beamGeo, beamMat);
    this.moonBeam.position.set(-3.45, 2.55, 0.1);
    this.scene.add(this.moonBeam);

    // Extra flash fill during lightning strikes
    this.lightningLight = new THREE.PointLight('#b4d2ff', 0, 22, 1.4);
    this.lightningLight.position.set(-3.1, 2.3, 0.1);
    this.scene.add(this.lightningLight);
  }

  registerFlickerLight(light, baseIntensity, {
    flickerSpeed = 7.0,
    flickerDepth = 0.22,
    bulbMesh = null,
    enabled = true,
  } = {}) {
    const entry = {
      light,
      baseIntensity,
      flickerSpeed,
      flickerDepth,
      bulbMesh,
      enabled,
      phase: Math.random() * 100,
    };
    this.flickerLights.push(entry);
    return entry;
  }

  triggerLightning(forceIntensity = 1.0) {
    this.lightningFlash = forceIntensity;
    if (this.audio) {
      setTimeout(() => this.audio.playThunder(0.55 + forceIntensity * 0.35), 240 + Math.random() * 420);
    }
  }

  triggerBlackout(seconds = 3.2) {
    this.blackoutTimer = Math.max(this.blackoutTimer, seconds);
  }

  /**
   * Triggers a rolling wave of lights flaring bright with an electrical spark then snuffing out sequentially.
   */
  triggerRollingBlackout(duration = 4.6) {
    this.rollingBlackout = { elapsed: 0, duration };
    if (this.audio) this.audio.playElectricArc();
  }

  setParanormalSurge(amount) {
    this.paranormalSurge = Math.max(0, Math.min(1, amount));
  }

  update(dt, elapsed, playerPos = null) {
    // Dynamic shadow culling: only cast bedroom window shadows while player is near the bedroom!
    if (playerPos) {
      const nearBedroom = playerPos.z > -5.4 && playerPos.y > -1.5;
      this.moonSpot.castShadow = nearBedroom;
      this.moonSpot.visible = playerPos.z > -11.0 && playerPos.y > -2.0;
    }

    // 1. Storm lightning cadence
    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = 16 + Math.random() * 22;
      this.triggerLightning(0.75 + Math.random() * 0.35);
    }

    if (this.lightningFlash > 0.005) {
      // Realistic double-flicker lightning decay
      const jitter = Math.random() > 0.35 ? 1.0 : 0.35;
      this.lightningLight.intensity = this.lightningFlash * 28 * jitter;
      this.moonSpot.intensity = 5.5 + this.lightningFlash * 24 * jitter;
      this.moonBeam.material.opacity = 0.045 + this.lightningFlash * 0.14 * jitter;
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.4);
    } else {
      this.lightningLight.intensity = 0;
      this.moonSpot.intensity = 5.2 + Math.sin(elapsed * 0.5) * 0.4;
      this.moonBeam.material.opacity = 0.042;
    }

    // 2. Blackout & rolling wave decay
    if (this.blackoutTimer > 0) {
      this.blackoutTimer = Math.max(0, this.blackoutTimer - dt);
    }
    if (this.rollingBlackout) {
      this.rollingBlackout.elapsed += dt;
      if (this.rollingBlackout.elapsed >= this.rollingBlackout.duration) {
        this.rollingBlackout = null;
      }
    }

    // 3. Flickering lamps & mansion sconces (with distance light culling for smooth 60fps!)
    for (let idx = 0; idx < this.flickerLights.length; idx++) {
      const item = this.flickerLights[idx];
      if (!item.enabled) {
        item.light.intensity = 0;
        if (item.bulbMesh && item.bulbMesh.material) {
          item.bulbMesh.material.emissiveIntensity = 0.05;
        }
        continue;
      }

      if (playerPos) {
        item.light.getWorldPosition(this._tmpLightPos);
        const distSq = this._tmpLightPos.distanceToSquared(playerPos);
        const far = distSq > 440; // ~21m cutoff (keeps Grand Foyer chandelier visible from balcony!)
        item.light.visible = !far;
        if (item.light.castShadow) {
          item.light.castShadow = distSq < 42;
        }
        if (far) continue;
      }

      if (this.rollingBlackout) {
        const delay = (idx % 6) * 0.22;
        const localT = this.rollingBlackout.elapsed - delay;
        if (localT > 0 && localT < 0.22) {
          // Violent blinding electrical surge right before bulb dies!
          item.light.intensity = item.baseIntensity * 2.4;
          if (item.bulbMesh && item.bulbMesh.material) item.bulbMesh.material.emissiveIntensity = 3.0;
          continue;
        } else if (localT >= 0.22 && localT < this.rollingBlackout.duration - 0.8) {
          item.light.intensity = 0;
          if (item.bulbMesh && item.bulbMesh.material) item.bulbMesh.material.emissiveIntensity = 0.04;
          continue;
        }
      }

      if (this.blackoutTimer > 0) {
        // Dying electrical sputtering right before/during blackout
        const sputter = this.blackoutTimer < 0.6 && Math.random() > 0.6 ? 0.35 : 0;
        item.light.intensity = item.baseIntensity * sputter;
        if (item.bulbMesh && item.bulbMesh.material) {
          item.bulbMesh.material.emissiveIntensity = sputter * 1.4;
        }
        continue;
      }

      const t = elapsed * item.flickerSpeed + item.phase;
      let wave =
        Math.sin(t) * 0.5 +
        Math.sin(t * 2.37) * 0.3 +
        Math.sin(t * 5.13) * 0.2;

      // Surge makes all lamps violently stutter
      let surgeFactor = 1.0;
      if (this.paranormalSurge > 0.05) {
        surgeFactor = Math.random() < this.paranormalSurge * 0.45
          ? 0.08 + Math.random() * 0.25
          : 1.0 - this.paranormalSurge * 0.3;
      }

      const intensity = Math.max(
        0.04,
        item.baseIntensity * (1 + wave * item.flickerDepth) * surgeFactor
      );
      item.light.intensity = intensity;

      if (item.bulbMesh && item.bulbMesh.material) {
        item.bulbMesh.material.emissiveIntensity = (intensity / Math.max(0.1, item.baseIntensity)) * 1.65;
      }
    }
  }
}

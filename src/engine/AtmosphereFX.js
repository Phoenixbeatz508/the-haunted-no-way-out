import * as THREE from '../../vendor/three/three.module.min.js';

/**
 * Priority 8: Cinematic Lighting & Atmospheric Visual Effects
 * - Volumetric radial glow halo sprites synced to lamps, sconces, and candles
 * - Moonlit Sanctum stained-glass god-ray shaft
 * - 3D falling storm rain streaks outside the bedroom window (flash with lightning!)
 * - Low-lying drifting ground mist sprites in Gallery, Grand Foyer, Chapel, and Cellar
 * - 3D visible cold-breath vapor puffs in front of camera during Cold Spots & in Cellar
 */
export class AtmosphereFX {
  constructor(scene, camera, lighting) {
    this.scene = scene;
    this.camera = camera;
    this.lighting = lighting;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.glowTex = this._createRadialTexture(128, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
    this.mistTex = this._createMistTexture(128);

    this.lightHalos = []; // { sprite, entry, baseScale }
    this.mistSprites = []; // { sprite, baseX, baseZ, speed, phase }
    this.breathPuffs = []; // { sprite, vel, age, life }
    this.rainPoints = null;
    this.rainBaseOpacity = 0.28;
    this.sanctumGodRay = null;

    this._coldSpotBreathTimer = 0;
    this.coldSpotActive = false;
    this._tmpHaloPos = new THREE.Vector3();

    this._buildSanctumGodRay();
    this._buildWindowStormRain();
    this._buildLowLyingMist();
  }

  _createRadialTexture(size, inner, outer) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const half = size / 2;
    const g = ctx.createRadialGradient(half, half, 1, half, half, half);
    g.addColorStop(0.0, inner);
    g.addColorStop(0.28, 'rgba(255,255,255,0.45)');
    g.addColorStop(0.65, 'rgba(255,255,255,0.10)');
    g.addColorStop(1.0, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createMistTexture(size) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    for (let i = 0; i < 6; i++) {
      const cx = size * (0.3 + Math.random() * 0.4);
      const cy = size * (0.3 + Math.random() * 0.4);
      const r = size * (0.26 + Math.random() * 0.22);
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      g.addColorStop(0, 'rgba(170,188,210,0.22)');
      g.addColorStop(1, 'rgba(170,188,210,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /**
   * Automatically creates soft cinematic glow halos around every registered light in LightingSystem.
   */
  attachHalosToRegisteredLights() {
    for (const entry of this.lighting.flickerLights) {
      if (this.lightHalos.some((h) => h.entry === entry)) continue;
      const col = entry.light.color ? entry.light.color.clone() : new THREE.Color('#ffaa55');
      const mat = new THREE.SpriteMaterial({
        map: this.glowTex,
        color: col,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      const baseScale = entry.baseIntensity > 8 ? 2.4 : entry.baseIntensity > 4.5 ? 1.15 : 0.85;
      sprite.scale.set(baseScale, baseScale, 1);

      const worldPos = new THREE.Vector3();
      entry.light.getWorldPosition(worldPos);
      sprite.position.copy(worldPos);
      this.group.add(sprite);

      this.lightHalos.push({ sprite, entry, baseScale });
    }
  }

  _buildSanctumGodRay() {
    // Ethereal silver-indigo moonlight shaft pouring diagonally down from the Sanctum stained-glass rose window
    const geo = new THREE.ConeGeometry(2.35, 6.2, 24, 1, true);
    geo.translate(0, -3.1, 0);
    geo.rotateX(-Math.PI * 0.26);
    const mat = new THREE.MeshBasicMaterial({
      color: '#6b94e6',
      transparent: true,
      opacity: 0.055,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ray = new THREE.Mesh(geo, mat);
    ray.position.set(0, 3.6, -28.4);
    this.group.add(ray);
    this.sanctumGodRay = ray;
  }

  _buildWindowStormRain() {
    // 3D falling rain particles right outside the West bedroom window (X = -3.85)
    const count = 180;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = -3.95 - Math.random() * 0.45;
      pos[i * 3 + 1] = 0.7 + Math.random() * 2.5;
      pos[i * 3 + 2] = -0.85 + Math.random() * 1.9;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: '#9ec2f0',
      size: 0.036,
      transparent: true,
      opacity: this.rainBaseOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.group.add(this.rainPoints);
  }

  _buildLowLyingMist() {
    // Drifting floor-hugging ground mist puffs across corridors, Grand Foyer, Chapel, and Cellar Tunnels
    const mistZones = [
      // Upper Gallery
      { x: 0, y: 0.35, z: -7.5, spread: 1.4, count: 4, color: '#6b7e96', scale: 2.6 },
      { x: 0, y: 0.35, z: -15.5, spread: 1.4, count: 4, color: '#6b7e96', scale: 2.8 },
      // Grand Foyer Floor
      { x: 8.2, y: -3.22, z: -11.5, spread: 2.6, count: 6, color: '#7a889e', scale: 3.4 },
      // Moonlit Sanctum Chapel
      { x: 0, y: 0.38, z: -26.2, spread: 2.2, count: 5, color: '#6d94cc', scale: 3.2 },
      // Underground Cellar Tunnels (thick damp green-gray cellar mist!)
      { x: 9.0, y: -3.25, z: -20.8, spread: 3.0, count: 9, color: '#587866', scale: 3.1 },
    ];

    for (const z of mistZones) {
      for (let i = 0; i < z.count; i++) {
        const mat = new THREE.SpriteMaterial({
          map: this.mistTex,
          color: z.color,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(mat);
        const bx = z.x + (Math.random() - 0.5) * z.spread * 2;
        const bz = z.z + (Math.random() - 0.5) * z.spread * 2;
        sprite.position.set(bx, z.y + Math.random() * 0.22, bz);
        const sc = z.scale * (0.75 + Math.random() * 0.5);
        sprite.scale.set(sc, sc * 0.45, 1);
        this.group.add(sprite);
        this.mistSprites.push({
          sprite,
          baseX: bx,
          baseZ: bz,
          speed: 0.22 + Math.random() * 0.25,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  /**
   * Spawns a visible frosty breath vapor cloud drifting outward from the player's mouth.
   */
  spawnBreathPuff() {
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const origin = this.camera.position.clone()
      .addScaledVector(fwd, 0.34)
      .add(new THREE.Vector3(0, -0.09, 0));

    const mat = new THREE.SpriteMaterial({
      map: this.mistTex,
      color: '#d2e9ff',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(origin);
    sprite.scale.set(0.14, 0.12, 1);
    this.group.add(sprite);

    const vel = fwd.multiplyScalar(0.36).add(new THREE.Vector3((Math.random() - 0.5) * 0.06, 0.08, (Math.random() - 0.5) * 0.06));
    this.breathPuffs.push({ sprite, vel, age: 0, life: 1.55 });
  }

  update(dt, elapsed, roomName = '') {
    // 1. Sync glow halos (position, intensity, and live paranormal color shift!) to flickering lights
    const tmpPos = this._tmpHaloPos;
    for (const h of this.lightHalos) {
      h.entry.light.getWorldPosition(tmpPos);
      h.sprite.position.copy(tmpPos);
      h.sprite.material.color.copy(h.entry.light.color);
      const ratio = Math.max(0, h.entry.light.intensity / Math.max(0.1, h.entry.baseIntensity));
      h.sprite.material.opacity = Math.min(0.42, ratio * 0.30);
      const s = h.baseScale * (0.85 + ratio * 0.22);
      h.sprite.scale.set(s, s, 1);
      h.sprite.visible = h.entry.light.visible && ratio > 0.02;
    }

    // 2. Sanctum moonbeam shimmer
    if (this.sanctumGodRay) {
      const flashBoost = this.lighting.lightningFlash * 0.09;
      this.sanctumGodRay.material.opacity = 0.05 + Math.sin(elapsed * 0.9) * 0.01 + flashBoost;
    }

    // 3. Falling window storm rain streaks
    if (this.rainPoints) {
      const pos = this.rainPoints.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * 5.8;
        let z = pos.getZ(i) - dt * 0.7;
        if (y < 0.7) {
          y = 3.2;
          z = -0.85 + Math.random() * 1.9;
        }
        pos.setY(i, y);
        pos.setZ(i, z);
      }
      pos.needsUpdate = true;
      this.rainPoints.material.opacity = this.rainBaseOpacity + this.lighting.lightningFlash * 0.65;
    }

    // 4. Gently drift floor mist
    for (const m of this.mistSprites) {
      m.sprite.position.x = m.baseX + Math.sin(elapsed * m.speed + m.phase) * 0.45;
      m.sprite.position.z = m.baseZ + Math.cos(elapsed * m.speed * 0.8 + m.phase) * 0.45;
    }

    // 5. Cold breath vapor puffs (during Paranormal Cold Spots OR inside freezing Cellar Tunnels!)
    const freezing = this.coldSpotActive || roomName.includes('Cellar');
    if (freezing) {
      this._coldSpotBreathTimer -= dt;
      if (this._coldSpotBreathTimer <= 0) {
        this._coldSpotBreathTimer = this.coldSpotActive ? 2.1 : 4.2;
        this.spawnBreathPuff();
      }
    }

    for (let i = this.breathPuffs.length - 1; i >= 0; i--) {
      const p = this.breathPuffs[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.group.remove(p.sprite);
        p.sprite.material.dispose();
        this.breathPuffs.splice(i, 1);
        continue;
      }
      const t = p.age / p.life;
      p.sprite.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(0.97);
      const sc = 0.14 + t * 0.44;
      p.sprite.scale.set(sc, sc * 0.85, 1);
      p.sprite.material.opacity = (1 - t) * (t < 0.15 ? t / 0.15 : 1) * 0.36;
    }
  }
}
